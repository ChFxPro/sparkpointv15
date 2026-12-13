#!/usr/bin/env python3
"""Build an offline copy of an event's Claude Slides show deck (the event kit's deck mirror).

Adopted from the Gala's gala-show/slides-offline/build.py (branch
claude/gala-show-update-1f4b7d, the script that made the copy that played on
Dec 11, 2026). The Slides deck is the one primary deck; this folder is
generated from it, kept current as the live fallback, and never edited by hand.
It plays from disk in Chrome, with no internet.

Run it through the kit: npm run event -- deck mirror <id> --project <dir> --assets <dir>.
With no event options it reproduces the Gala's build byte for byte.

Inputs
  --project  the deck's project/ folder (deck.json, deck.css, slides/*.html)
  --assets   a folder of the deck's assets, each named <blob id>.<ext>
  --media    optional full-quality replacements: a JSON map of
             blob id -> path of a local file to use instead (the Slides copies
             of the long films are squeezed under 20 MB; the show plays these).

  --font     the display face, inlined so the folder needs no internet:
             "Family=normal.woff2[,italic.woff2]" (default: Josefin Sans)
  --title    the page title (default: the deck's own title)
  --help-title, --accent, --locked   the key list's heading and colour, and the
             slide that ignores the mouse (the pre-show loop) (Gala defaults)

Output: <out>/index.html plus <out>/assets/ (media files copied or
hard-linked in; they stay out of git).
"""
import argparse, base64, html, json, os, re, shutil, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
FONT = ROOT / 'node_modules/@fontsource-variable/josefin-sans/files/josefin-sans-latin-wght-normal.woff2'
FONT_I = ROOT / 'node_modules/@fontsource-variable/josefin-sans/files/josefin-sans-latin-wght-italic.woff2'

PLAYER_CSS = r"""
html,body{margin:0;height:100%;background:#000;overflow:hidden;cursor:none}
body.cursor{cursor:default}
#stage{position:absolute;left:0;top:0;width:1920px;height:1080px;transform-origin:0 0;background:#000;overflow:hidden}
#stage>section{position:absolute;left:0;top:0;width:1920px;height:1080px;box-sizing:border-box;overflow:hidden}
#stage>section:not(.on){display:none !important}
#stage>section.fading-in{animation:deck-fade .6s ease both}
@keyframes deck-fade{from{opacity:0}to{opacity:1}}
#stage>section aside{display:none !important}
:where(#stage section *){position:relative}
:where(#stage section) :where(h1,h2,h3,p,ul,ol){margin:0}
:where(#stage section) img{display:block}
:where(#stage .fragment){opacity:0;visibility:hidden}
:where(#stage .fragment.visible){opacity:1;visibility:inherit}
#black{position:fixed;inset:0;background:#000;display:none;z-index:9}
#black.on{display:block}
#hud{position:fixed;right:16px;bottom:12px;font:14px/1.3 -apple-system,sans-serif;color:#9aa;background:rgba(0,0,0,.6);padding:6px 10px;border-radius:6px;z-index:10;display:none}
#hud.on{display:block}
#help{position:fixed;inset:0;display:none;z-index:11;background:rgba(5,8,15,.92);color:#eee;font:20px/1.6 -apple-system,sans-serif;padding:60px 90px;cursor:default}
#help.on{display:block}
#help b{color:__ACCENT__;display:inline-block;min-width:220px}
#notes{position:fixed;left:0;right:0;bottom:0;max-height:38%;overflow:auto;z-index:10;display:none;background:rgba(5,8,15,.94);color:#eee;font:22px/1.45 -apple-system,sans-serif;padding:18px 28px;cursor:default}
#notes.on{display:block}
"""

PLAYER_JS = r"""
(function(){
  const stage=document.getElementById('stage');
  const all=[...stage.children];
  const slides=all.filter(s=>!s.hasAttribute('hidden'));
  all.forEach(s=>{ if(s.hasAttribute('hidden')) s.remove(); });
  let i=0, typed='', hudT, mouseT;
  // Turn every picture that names a clip into a real <video>.
  slides.forEach(s=>s.querySelectorAll('img[data-video]').forEach(img=>{
    const v=document.createElement('video');
    v.className=img.className; v.setAttribute('style',img.getAttribute('style')||'');
    v.poster=img.getAttribute('src')||''; v.src=img.dataset.video; v.preload='auto';
    v.playsInline=true; v.muted=img.dataset.videoSound!=='on';
    v.loop=img.dataset.videoLoop!=='off';
    v.dataset.start=img.dataset.videoStart||'auto';
    v.dataset.delay=img.dataset.videoDelay||'0';
    if(!v.style.objectFit) v.style.objectFit=getComputedStyle(img).objectFit||'cover';
    v.setAttribute('aria-label',img.alt||'');
    img.replaceWith(v);
  }));
  function fit(){
    const k=Math.min(innerWidth/1920,innerHeight/1080);
    stage.style.transform=`translate(${(innerWidth-1920*k)/2}px,${(innerHeight-1080*k)/2}px) scale(${k})`;
  }
  addEventListener('resize',fit); fit();
  const frags=s=>[...s.querySelectorAll('.fragment')].map((f,n)=>({f,n,k:+(f.dataset.fragmentIndex??n)})).sort((a,b)=>a.k-b.k||a.n-b.n).map(x=>x.f);
  function videos(s){return [...s.querySelectorAll('video')];}
  function startVideos(s){
    videos(s).forEach(v=>{
      v.currentTime=0;
      if(v.dataset.start==='click'){v.dataset.waiting='1';return;}
      const d=parseFloat(v.dataset.delay)||0;
      setTimeout(()=>{ if(s.classList.contains('on')) v.play().catch(()=>{v.muted=true;v.play();}); },d*1000);
    });
  }
  function stopVideos(s){videos(s).forEach(v=>{v.pause();});}
  function show(n,dir){
    n=Math.max(0,Math.min(slides.length-1,n));
    const prev=slides[i], next=slides[n];
    if(prev && prev!==next){prev.classList.remove('on','fading-in');stopVideos(prev);}
    // Going back lands on a slide fully revealed; going forward, unrevealed.
    frags(next).forEach(f=>{f.classList.toggle('visible',dir<0);f.classList.remove('current-fragment');});
    next.classList.remove('fading-in'); void next.offsetWidth;
    const fade=(prev&&prev.dataset.transition)||'fade';
    next.classList.add('on'); if(fade) next.classList.add('fading-in');
    i=n; startVideos(next); hud(); notes();
    try{history.replaceState(null,'','#'+(i+1));}catch(e){}
  }
  let lastFwd=0;
  function forward(){
    const now=Date.now(); if(now-lastFwd<500) return; lastFwd=now;
    const s=slides[i];
    const waiting=videos(s).find(v=>v.dataset.waiting==='1');
    if(waiting){waiting.dataset.waiting='';waiting.play();return;}
    const hiddenF=frags(s).find(f=>!f.classList.contains('visible'));
    if(hiddenF){s.querySelectorAll('.current-fragment').forEach(f=>f.classList.remove('current-fragment'));
      const k=hiddenF.dataset.fragmentIndex; frags(s).filter(f=>f===hiddenF||(k!=null&&f.dataset.fragmentIndex===k)).forEach(f=>f.classList.add('visible','current-fragment'));return;}
    if(i<slides.length-1) show(i+1,1);
  }
  function back(){
    const s=slides[i]; const shown=frags(s).filter(f=>f.classList.contains('visible'));
    if(shown.length){const last=shown[shown.length-1]; last.classList.remove('visible','current-fragment');
      const still=frags(s).filter(f=>f.classList.contains('visible')); if(still.length) still[still.length-1].classList.add('current-fragment'); return;}
    if(i>0) show(i-1,-1);
  }
  const hudEl=document.getElementById('hud'), black=document.getElementById('black'), help=document.getElementById('help'), notesEl=document.getElementById('notes');
  function hud(force){ hudEl.textContent=(typed?('Go to '+typed+' … '):'')+(i+1)+' / '+slides.length+'  ·  '+slides[i].id; if(force||typed){hudEl.classList.add('on');clearTimeout(hudT);hudT=setTimeout(()=>hudEl.classList.remove('on'),2500);} }
  function notes(){ const a=slides[i].querySelector('aside'); notesEl.textContent=a?a.textContent:''; }
  addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey) return;
    if(e.repeat){e.preventDefault();return;}
    const k=e.key;
    if(help.classList.contains('on')&&k!=='h'&&k!=='H'){help.classList.remove('on');}
    if(black.classList.contains('on')&&!['b','B','.'].includes(k)){black.classList.remove('on');e.preventDefault();return;}
    if(/^[0-9]$/.test(k)){typed+=k;hud(true);return;}
    if(k==='Enter'&&typed){const n=parseInt(typed,10)-1;typed='';show(n,1);hud(true);return;}
    if(k==='Escape'){typed='';hud(true);return;}
    if(['ArrowRight','ArrowDown',' ','PageDown','Enter','n','N'].includes(k)){e.preventDefault(); if(locked()&&!['ArrowRight',' ','PageDown'].includes(k)) return; forward();}
    else if(['ArrowLeft','ArrowUp','PageUp','Backspace','p','P'].includes(k)){e.preventDefault();back();}
    else if(k==='Home'){show(0,1);} else if(k==='End'){show(slides.length-1,1);}
    else if(k==='b'||k==='B'||k==='.'){black.classList.toggle('on');}
    else if(k==='f'||k==='F'){ if(document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); }
    else if(k==='s'||k==='S'){notesEl.classList.toggle('on');}
    else if(k==='g'||k==='G'){hud(true);}
    else if(k==='h'||k==='H'||k==='?'){help.classList.toggle('on');}
  });
  // The pre-show loop ignores the mouse: only the clicker or →, Space, PgDn start the show.
  const locked=()=>slides[i].id==='__LOCKED__';
  stage.addEventListener('click',e=>{ if(e.detail>1||locked()) return; forward(); });
  addEventListener('mousemove',()=>{document.body.classList.add('cursor');clearTimeout(mouseT);mouseT=setTimeout(()=>document.body.classList.remove('cursor'),2000);});
  const start=parseInt((location.hash||'#1').slice(1),10)||1;
  show(start-1,1);
})();
"""

HELP = """<div id="help"><h2 style="color:__ACCENT__;margin-top:0">__HELP_TITLE__</h2>
<p><b>→ Space PgDn click</b> next (also the clicker)<br><b>← PgUp</b> back<br><b>F</b> full screen<br>
<b>B or .</b> black screen, any key brings it back<br><b>12 then Enter</b> go to slide 12<br><b>G</b> show the slide number<br>
<b>S</b> speaker notes on/off<br><b>Home / End</b> first / last slide<br><b>H</b> this help</p>
<p style="color:#9aa">Hidden slides in the Slides deck are left out. Videos with sound play their sound; the rest play muted.</p></div>"""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--project', required=True)
    ap.add_argument('--assets', required=True)
    ap.add_argument('--media', default=None)
    ap.add_argument('--out', required=True)
    ap.add_argument('--font', default=None)
    ap.add_argument('--title', default=None)
    ap.add_argument('--help-title', default='A World of Connections: offline show')
    ap.add_argument('--accent', default='#D9B56A')
    ap.add_argument('--locked', default='preshow')
    a = ap.parse_args()
    proj, assets, out = Path(a.project), Path(a.assets), Path(a.out)
    deck = json.loads((proj / 'deck.json').read_text())
    css = (proj / 'deck.css').read_text()
    media = json.loads(Path(a.media).read_text()) if a.media else {}

    files = {p.stem: p for p in assets.iterdir() if p.is_file()}
    (out / 'assets').mkdir(parents=True, exist_ok=True)
    used, missing = {}, set()

    def place(blob):
        if blob in used:
            return used[blob]
        src = Path(media[blob]) if blob in media else files.get(blob)
        if not src or not src.exists():
            missing.add(blob)
            used[blob] = f'assets/{blob}'
            return used[blob]
        name = f'{blob}{src.suffix.lower()}'
        dest = out / 'assets' / name
        if not dest.exists() or dest.stat().st_size != src.stat().st_size:
            if dest.exists():
                dest.unlink()
            try:
                os.link(src, dest)
            except OSError:
                shutil.copy2(src, dest)
        used[blob] = f'assets/{name}'
        return used[blob]

    blob_re = re.compile(r'/?_blob/([0-9a-f]{32})')
    rewrite = lambda text: blob_re.sub(lambda m: place(m.group(1)), text)

    sections = []
    for sid in deck['order']:
        f = proj / 'slides' / f'{sid}.html'
        if not f.exists():
            print('missing slide file', sid, file=sys.stderr)
            continue
        sections.append(rewrite(f.read_text()))
    css = rewrite(css)

    family, normal, italic = 'Josefin Sans', FONT, FONT_I
    if a.font:
        family, files = a.font.split('=', 1)
        parts = files.split(',')
        normal = Path(parts[0])
        italic = Path(parts[1]) if len(parts) > 1 else None
    font = base64.b64encode(normal.read_bytes()).decode()
    fonts = f"@font-face{{font-family:'{family}';src:url(data:font/woff2;base64,{font}) format('woff2');font-weight:100 700;font-style:normal;font-display:block}}"
    if italic:
        font_i = base64.b64encode(italic.read_bytes()).decode()
        fonts += f"@font-face{{font-family:'{family}';src:url(data:font/woff2;base64,{font_i}) format('woff2');font-weight:100 700;font-style:italic;font-display:block}}"
    player_css = PLAYER_CSS.replace('__ACCENT__', a.accent)
    player_js = PLAYER_JS.replace('__LOCKED__', a.locked)
    help_html = HELP.replace('__ACCENT__', a.accent).replace('__HELP_TITLE__', html.escape(a.help_title))

    page = ('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
            f'<title>{html.escape(a.title or deck.get("title", "Gala show"))}</title>'
            f'<style>{fonts}\n{player_css}\n/* deck.css from the Slides deck */\n{css}</style></head><body>'
            '<div id="stage">\n' + '\n'.join(sections) + '\n</div>'
            '<div id="black"></div><div id="hud"></div><div id="notes"></div>' + help_html +
            f'<script>{player_js}</script></body></html>')
    (out / 'index.html').write_text(page)
    print(f'{len(sections)} slides, {len(used)} assets, {len(missing)} missing')
    for m in sorted(missing):
        print('  missing', m)


if __name__ == '__main__':
    main()
