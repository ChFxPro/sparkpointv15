// The parking prize, as a 3D model: the two-sided mirror hang tag designed for the
// winner (Dec 2, 2026; 3.5" x 7", design files in the project's
// gala-2026/parking-prize folder). The tag is cut to its real shape (rounded
// corners and the mirror hole) and given a little thickness, like the laminated
// card it will be. The "P" side faces out; the boarding-pass side faces the
// driver. It turns as the page scrolls past (GalaParkingTag.tsx feeds `progress`),
// so a guest sees both sides. Loaded only when the band nears the screen, so the
// Gala page carries no three.js for it until then.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// Inches. The hole matches the print file: 118px across, centered 105px from the
// top of a 336 x 672 layout (96px to the inch).
const W = 3.5;
const H = 7;
const R = 22 / 96;
const HOLE_R = 59 / 96;
const HOLE_Y = H / 2 - 105 / 96;
const DEPTH = 0.035;

export interface TagHandle {
  /** 0 as the tag enters from below, 1 as it leaves above. */
  setProgress: (progress: number) => void;
  setActive: (active: boolean) => void;
  dispose: () => void;
}

function tagShape() {
  const s = new THREE.Shape();
  const x0 = -W / 2;
  const y0 = -H / 2;
  s.moveTo(x0 + R, y0);
  s.lineTo(x0 + W - R, y0);
  s.absarc(x0 + W - R, y0 + R, R, -Math.PI / 2, 0, false);
  s.lineTo(x0 + W, y0 + H - R);
  s.absarc(x0 + W - R, y0 + H - R, R, 0, Math.PI / 2, false);
  s.lineTo(x0 + R, y0 + H);
  s.absarc(x0 + R, y0 + H - R, R, Math.PI / 2, Math.PI, false);
  s.lineTo(x0, y0 + R);
  s.absarc(x0 + R, y0 + R, R, Math.PI, Math.PI * 1.5, false);
  const hole = new THREE.Path();
  hole.absarc(0, HOLE_Y, HOLE_R, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return s;
}

/** A flat face of the tag, with the artwork mapped across the full 3.5 x 7. */
function face(shape: THREE.Shape, z: number, back: boolean) {
  const g = new THREE.ShapeGeometry(shape, 24);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) + W / 2) / W, (pos.getY(i) + H / 2) / H);
  }
  if (back) g.rotateY(Math.PI);
  g.translate(0, 0, z);
  return g;
}

export function createTagScene(
  canvas: HTMLCanvasElement,
  textures: { front: string; back: string },
  options: { reduceMotion: boolean; onReady: () => void },
): TagHandle {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;

  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
  camera.position.set(0, 0, 18);

  const key = new THREE.DirectionalLight(0xfff1d6, 1.1);
  key.position.set(4, 6, 8);
  // A matching light behind, so the boarding-pass side reads as well as the front.
  const rim = new THREE.DirectionalLight(0xfff1d6, 1.1);
  rim.position.set(-4, 6, -8);
  scene.add(key, rim, new THREE.AmbientLight(0xffffff, 0.15));

  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const load = (url: string) =>
    new Promise<THREE.Texture>((resolve, reject) =>
      loader.load(
        url,
        (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          t.anisotropy = maxAniso;
          resolve(t);
        },
        undefined,
        reject,
      ),
    );

  // Laminated card: a soft gloss over the print, and a clear-ish navy edge.
  const shape = tagShape();
  const laminate = { roughness: 0.5, metalness: 0, envMapIntensity: 0.08 };
  const frontMat = new THREE.MeshStandardMaterial(laminate);
  const backMat = new THREE.MeshStandardMaterial(laminate);
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0x1b2a4d, roughness: 0.25, metalness: 0.1 });

  const edgeGeo = new THREE.ExtrudeGeometry(shape, { depth: DEPTH, bevelEnabled: false, curveSegments: 24 });
  edgeGeo.translate(0, 0, -DEPTH / 2);
  const frontGeo = face(shape, DEPTH / 2 + 0.0005, false);
  const backGeo = face(shape, -DEPTH / 2 - 0.0005, true);

  const tag = new THREE.Group();
  // Only the side walls of the extrusion are drawn; the faces carry the artwork.
  tag.add(new THREE.Mesh(edgeGeo, [new THREE.MeshBasicMaterial({ visible: false }), edgeMat]));
  tag.add(new THREE.Mesh(frontGeo, frontMat), new THREE.Mesh(backGeo, backMat));
  // Turn about the hole, the way it would hang from a mirror.
  const pivot = new THREE.Group();
  tag.position.y = -HOLE_Y;
  pivot.add(tag);
  pivot.position.y = HOLE_Y - 0.15;
  scene.add(pivot);

  let target = options.reduceMotion ? -0.42 : 0;
  let current = target;
  let active = false;
  let frame = 0;
  let disposed = false;
  let ready = false;

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Fit the tag's height, with room for it to swing.
    const fitH = 8.2;
    const fitW = 4.4;
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const distH = fitH / 2 / Math.tan(vFov / 2);
    const distW = fitW / 2 / (Math.tan(vFov / 2) * camera.aspect);
    camera.position.z = Math.max(distH, distW);
    camera.updateProjectionMatrix();
  };

  const draw = () => {
    pivot.rotation.y = current;
    // A slight lean toward the viewer and a hint of sway as it turns.
    pivot.rotation.x = -0.06;
    pivot.rotation.z = Math.sin(current * 0.9) * 0.035;
    renderer.render(scene, camera);
  };

  const tick = () => {
    frame = 0;
    if (disposed || !ready) return;
    const delta = target - current;
    current += delta * 0.12;
    if (Math.abs(delta) < 0.0005) current = target;
    draw();
    if (active && current !== target) frame = requestAnimationFrame(tick);
  };

  const kick = () => {
    if (!frame && active && ready) frame = requestAnimationFrame(tick);
  };

  const ro = new ResizeObserver(() => {
    resize();
    if (ready) draw();
  });
  ro.observe(canvas);
  resize();

  Promise.all([load(textures.front), load(textures.back)])
    .then(([front, back]) => {
      if (disposed) {
        front.dispose();
        back.dispose();
        return;
      }
      frontMat.map = front;
      backMat.map = back;
      frontMat.needsUpdate = true;
      backMat.needsUpdate = true;
      ready = true;
      current = target;
      draw();
      options.onReady();
    })
    .catch(() => {
      /* The poster image stays up. */
    });

  return {
    setProgress(progress) {
      if (options.reduceMotion) return;
      // One full turn across the band: the boarding-pass side as it enters and
      // leaves, the "P" side (turned a little, so it reads as an object) when the
      // band is centered on screen.
      const p = Math.min(1, Math.max(0, progress));
      target = (p - 0.5) * Math.PI * 2 - 0.32;
      kick();
    },
    setActive(next) {
      active = next;
      kick();
    },
    dispose() {
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      ro.disconnect();
      frontMat.map?.dispose();
      backMat.map?.dispose();
      [frontMat, backMat, edgeMat].forEach((m) => m.dispose());
      [edgeGeo, frontGeo, backGeo].forEach((g) => g.dispose());
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
