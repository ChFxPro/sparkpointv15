"""Splits each trip's voiceover take into its script lines.

The take is one recording with a short pause between lines, but the pauses are
too short (and too uneven) for silence detection alone, so the words are
recognised with timestamps (faster-whisper, local model) and matched in order
to the script rows in VOICEOVER-SCRIPTS.md. Each cut goes at the quietest point
between the end of one line's words and the start of the next. Recognition is
used only for timing: captions come from the script text.

A line whose words don't match well enough is flagged, not guessed: the trip
gets "ok": false and the build refuses to use it.

  python vo_align.py <trips_dir> <out_dir> [trip ...]
Writes <out_dir>/<trip>.json and <out_dir>/<trip>/NN.wav (48 kHz mono).
"""
import difflib, json, re, subprocess, sys, os
import numpy as np

SECTION = re.compile(r'^## (\d\d) ')
ORDER = ['greece', 'iceland', 'cortona', 'scotland', 'south-africa', 'portugal', 'costa-rica', 'alaska']
SR = 48000


def parse_scripts(path):
    text = open(path, encoding='utf8').read()
    close = re.search(r'★ "([^"]+)"', text.split('## The shared close')[1]).group(1)
    trips, cur = {}, None
    for line in text.splitlines():
        m = SECTION.match(line)
        if m:
            cur = ORDER[int(m.group(1)) - 1]
            trips[cur] = []
            continue
        if cur and line.startswith('|') and not line.startswith('| Time') and not line.startswith('| ---'):
            cells = [c.strip() for c in line.strip().strip('|').split('|')]
            if len(cells) < 3:
                continue
            when, shot, said = cells[0], cells[1], cells[2]
            star = said.startswith('★')
            said = said.lstrip('★').strip()
            if said == '(shared close)':
                said = close
            said = said.replace('*', '')
            trips[cur].append({'shot': shot, 'when': when, 'star': star, 'text': said})
        elif cur and line.startswith('---'):
            cur = None
    return trips


def norm(w):
    w = w.lower().replace('’', "'")
    w = re.sub(r"[^a-z0-9þðáéíóúýæö']", '', w)
    return {'bry': 'braai', 'bri': 'braai', 'brai': 'braai'}.get(w, w)


def load_audio(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)


def quietest(audio, a, b):
    """Time of the lowest 20 ms RMS between a and b (seconds)."""
    if b - a < 0.04:
        return (a + b) / 2
    i0, i1 = int(a * SR), int(b * SR)
    seg = audio[i0:i1]
    win = int(0.02 * SR)
    hop = int(0.005 * SR)
    best, at = 1e9, (a + b) / 2
    for k in range(0, max(1, len(seg) - win), hop):
        r = float(np.sqrt(np.mean(seg[k:k + win] ** 2)))
        if r < best:
            best, at = r, a + (k + win / 2) / SR
    return at


def align(model, audio_path, lines):
    # Decoded here (16 kHz mono) rather than by faster-whisper, whose loader needs a newer PyAV.
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', audio_path, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    segs, _ = model.transcribe(np.frombuffer(raw, np.float32), language='en', word_timestamps=True, beam_size=5, vad_filter=False)
    words = [(norm(w.word), w.start, w.end) for s in segs for w in s.words if norm(w.word)]
    rec = [w for w, _, _ in words]
    script = []  # (line index, word)
    for i, l in enumerate(lines):
        for w in l['text'].split():
            n = norm(w)
            if n:
                script.append((i, n))
    sm = difflib.SequenceMatcher(a=[w for _, w in script], b=rec, autojunk=False)
    hit = {}  # script word index -> rec index
    for blk in sm.get_matching_blocks():
        for k in range(blk.size):
            hit[blk.a + k] = blk.b + k
    out = []
    for i, l in enumerate(lines):
        idx = [k for k, (li, _) in enumerate(script) if li == i]
        got = [hit[k] for k in idx if k in hit]
        ratio = len(got) / max(1, len(idx))
        out.append({**l, 'words': len(idx), 'matched': round(ratio, 2),
                    'w0': words[min(got)][1] if got else None, 'w1': words[max(got)][2] if got else None,
                    'first_ok': idx[0] in hit, 'last_ok': idx[-1] in hit})
    return out, words


def main():
    trips_dir, out_dir = sys.argv[1], sys.argv[2]
    want = sys.argv[3:] or ORDER
    scripts = parse_scripts(os.path.join(trips_dir, 'VOICEOVER-SCRIPTS.md'))
    from faster_whisper import WhisperModel
    model = WhisperModel('small.en', device='cpu', compute_type='int8')
    os.makedirs(out_dir, exist_ok=True)
    for trip in want:
        n = ORDER.index(trip) + 1
        src = os.path.join(trips_dir, '_voiceover', f'{n:02d}-{trip}.mp3')
        lines = scripts[trip]
        audio = load_audio(src)
        total = len(audio) / SR
        res, words = align(model, src, lines)
        problems = []
        for i, r in enumerate(res):
            if r['w0'] is None or r['matched'] < 0.6:
                problems.append(f'line {i + 1} ("{r["text"][:40]}…"): only {r["matched"]:.0%} of its words recognised')
            elif not (r['first_ok'] and r['last_ok']) and r['matched'] < 0.85:
                problems.append(f'line {i + 1}: its first or last word wasn\'t recognised ({r["matched"]:.0%} matched), so its edges are uncertain')
        # Cuts at the quietest point between lines.
        cuts = [0.0]
        for i in range(len(res) - 1):
            a, b = res[i]['w1'], res[i + 1]['w0']
            if a is None or b is None:
                cuts.append(None)
                continue
            if b < a:
                problems.append(f'lines {i + 1} and {i + 2} overlap in the recognised timing')
                b = a
            gap = b - a
            # The recogniser often runs one line's last word into the next line's first,
            # so a tight boundary is searched wider for the real pause.
            pad = 0.3 if gap < 0.2 else 0.05
            at = quietest(audio, a - pad, b + pad)
            cuts.append(at)
            res[i]['gap_after'] = round(gap, 3)
            w = audio[int((at - 0.01) * SR):int((at + 0.01) * SR)]
            db = 20 * np.log10(float(np.sqrt(np.mean(w ** 2))) + 1e-9)
            res[i]['cut_db'] = round(db, 1)
            if db > -38:
                problems.append(f'the cut between lines {i + 1} and {i + 2} (at {at:.2f} s) is not in a pause ({db:.0f} dBFS)')
        cuts.append(total)
        seg_dir = os.path.join(out_dir, trip)
        os.makedirs(seg_dir, exist_ok=True)
        segs = []
        for i, r in enumerate(res):
            a, b = cuts[i], cuts[i + 1]
            if a is None or b is None:
                segs.append(None)
                continue
            # Trim leading/trailing silence inside the segment but keep 60 ms of air.
            s, e = int(a * SR), int(b * SR)
            seg = audio[s:e]
            env = np.convolve(np.abs(seg), np.ones(480) / 480, mode='same')
            loud = np.where(env > 10 ** (-42 / 20))[0]
            if len(loud):
                s2 = max(0, loud[0] - int(0.06 * SR)); e2 = min(len(seg), loud[-1] + int(0.12 * SR))
            else:
                s2, e2 = 0, len(seg)
            wav = os.path.join(seg_dir, f'{i + 1:02d}.wav')
            clip = seg[s2:e2]
            # 8 ms fades so a cut never clicks.
            f = min(len(clip) // 2, int(0.008 * SR))
            if f:
                clip = clip.copy(); clip[:f] *= np.linspace(0, 1, f); clip[-f:] *= np.linspace(1, 0, f)
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'pcm_s24le', wav], input=clip.tobytes(), check=True)
            segs.append({'file': wav, 'start': round((s + s2) / SR, 3), 'dur': round(len(clip) / SR, 3)})
        lines_out = []
        for i, r in enumerate(res):
            lines_out.append({'n': i + 1, 'shot': r['shot'], 'star': r['star'], 'text': r['text'],
                              'matched': r['matched'], 'gap_after': r.get('gap_after'), 'cut_db': r.get('cut_db'), 'seg': segs[i]})
        info = {'trip': trip, 'source': os.path.basename(src), 'duration': round(total, 3), 'lines': lines_out,
                'recognised': ' '.join(w for w, _, _ in words), 'ok': not problems and all(segs), 'problems': problems}
        json.dump(info, open(os.path.join(out_dir, f'{trip}.json'), 'w'), indent=1, ensure_ascii=False)
        flag = 'OK' if info['ok'] else 'CHECK'
        print(f'{trip}: {len(lines)} script rows, {sum(1 for s in segs if s)} segments, {flag}', flush=True)
        for p in problems:
            print('   ', p, flush=True)
        for l in lines_out:
            d = l['seg']['dur'] if l['seg'] else None
            print(f"    {l['n']:2d} {'★' if l['star'] else ' '} {d!s:>6}s match {l['matched']:.2f} gap {l['gap_after']!s:>6} cut {l['cut_db']!s:>6} dB  {l['text'][:50]}", flush=True)


if __name__ == '__main__':
    main()
