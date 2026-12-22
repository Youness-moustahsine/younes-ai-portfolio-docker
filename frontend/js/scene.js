// ==========================================================
// Scène 3D : le « noyau » d'un agent IA relié aux systèmes de l'entreprise.
// Les étapes de la section « Fonctionnement » pilotent la caméra et les flux.
// Three.js est inclus dans /vendor (aucune dépendance externe).
// ==========================================================
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const canvas = document.getElementById('scene');
const veil = document.getElementById('sceneVeil');
const labelsBox = document.getElementById('nodeLabels');
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;

function fallback() {
  canvas.remove();
  labelsBox.remove();
  const d = document.createElement('div');
  d.className = 'scene-fallback';
  document.body.prepend(d);
}

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch {
  fallback();
}

if (renderer) init();

function init() {
  const COLORS = { bg: 0x06080f, accent: 0x7b6cff, cyan: 0x3fd0ff, amber: 0xf5b547, steel: 0xb9c1d9, idle: 0x2d3654 };
  let W = innerWidth, H = innerHeight;
  let mobile = W < 820;

  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
  renderer.setSize(W, H, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COLORS.bg);
  scene.fog = new THREE.FogExp2(COLORS.bg, 0.038);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(36, W / H, 0.1, 120);

  // ---------- Lumières ----------
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(5, 7, 5);
  scene.add(key);
  const rim = new THREE.PointLight(COLORS.cyan, 40, 18, 2);
  rim.position.set(-5, 2.5, -4);
  scene.add(rim);

  const rig = new THREE.Group();
  scene.add(rig);

  // ---------- Noyau ----------
  const coreLight = new THREE.PointLight(COLORS.accent, 18, 9, 2);
  rig.add(coreLight);

  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(1, 96, 96),
    new THREE.MeshPhysicalMaterial({
      color: 0x2a2458, metalness: 0.05, roughness: 0.1, transmission: 0.9, thickness: 1.4, ior: 1.42,
      clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 0.5, iridescenceIOR: 1.3, envMapIntensity: 0.75,
      attenuationColor: new THREE.Color(0x3a2f8f), attenuationDistance: 2.2,
    })
  );
  rig.add(glass);

  const heart = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.4, 5),
    new THREE.MeshStandardMaterial({ color: 0x8a7dff, emissive: 0x6a5cff, emissiveIntensity: 2.4, roughness: 0.4 })
  );
  rig.add(heart);

  const lattice = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.7, 1)),
    new THREE.LineBasicMaterial({ color: 0xa9a0ff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  rig.add(lattice);

  // Anneaux métalliques
  const metal = new THREE.MeshStandardMaterial({ color: COLORS.steel, metalness: 1, roughness: 0.22 });
  const rings = [
    { r: 1.42, tube: 0.014, rot: [Math.PI / 2.2, 0, 0.2], speed: 0.18 },
    { r: 1.72, tube: 0.01, rot: [Math.PI / 1.7, 0.6, 0], speed: -0.12 },
    { r: 2.05, tube: 0.018, rot: [Math.PI / 2, -0.35, 0.5], speed: 0.07 },
  ].map((c) => {
    const g = new THREE.Group();
    g.rotation.set(...c.rot);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(c.r, c.tube, 16, 256), metal);
    g.add(ring);
    // perles lumineuses qui tournent avec l'anneau
    for (let i = 0; i < 3; i++) {
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 16), new THREE.MeshBasicMaterial({ color: COLORS.cyan }));
      const a = (i / 3) * Math.PI * 2 + c.r;
      bead.position.set(Math.cos(a) * c.r, Math.sin(a) * c.r, 0);
      g.add(bead);
    }
    rig.add(g);
    return { g, speed: c.speed };
  });

  // Socle et sol
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(2.3, 2.45, 0.12, 128),
    new THREE.MeshStandardMaterial({ color: 0x0c101c, metalness: 0.9, roughness: 0.45, envMapIntensity: 0.4 })
  );
  base.position.y = -2.55;
  rig.add(base);
  const baseGlow = new THREE.Mesh(new THREE.TorusGeometry(2.31, 0.01, 8, 256), new THREE.MeshBasicMaterial({ color: COLORS.accent }));
  baseGlow.rotation.x = Math.PI / 2;
  baseGlow.position.y = -2.48;
  rig.add(baseGlow);
  const grid = new THREE.GridHelper(80, 80, 0x26304d, 0x141a2c);
  grid.position.y = -2.62;
  grid.material.transparent = true;
  grid.material.opacity = 0.55;
  rig.add(grid);

  // ---------- Systèmes connectés ----------
  const NODES = [
    { key: 'mail', deg: -72, y: 0.55 },
    { key: 'whatsapp', deg: -128, y: -0.35 },
    { key: 'data', deg: -170, y: 0.75 },
    { key: 'docs', deg: 160, y: -0.5 },
    { key: 'crm', deg: 112, y: 0.65 },
    { key: 'erp', deg: 62, y: -0.25 },
    { key: 'human', deg: 18, y: -1.15, human: true },
  ];
  const R = 2.85;
  const boxGeo = new RoundedBoxGeometry(0.44, 0.44, 0.44, 4, 0.09);
  const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.47, 0.47, 0.47));
  const tubeIdle = new THREE.Color(COLORS.idle);

  const nodes = NODES.map((n) => {
    const a = THREE.MathUtils.degToRad(n.deg);
    const pos = new THREE.Vector3(Math.sin(a) * R, n.y, Math.cos(a) * R);
    const group = new THREE.Group();
    group.position.copy(pos);
    const body = new THREE.Mesh(boxGeo, new THREE.MeshPhysicalMaterial({ color: 0x1b2135, metalness: 0.9, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.2 }));
    const edgeMat = new THREE.LineBasicMaterial({ color: n.human ? COLORS.amber : COLORS.cyan, transparent: true, opacity: 0.25 });
    const edges = new THREE.LineSegments(edgeGeo, edgeMat);
    const ledMat = new THREE.MeshBasicMaterial({ color: n.human ? COLORS.amber : COLORS.cyan, transparent: true, opacity: 0.35 });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 16), ledMat);
    led.position.y = 0.33;
    group.add(body, edges, led);
    rig.add(group);

    // liaison courbe noyau → système
    const start = pos.clone().normalize().multiplyScalar(1.05);
    const mid = pos.clone().multiplyScalar(0.55).add(new THREE.Vector3(0, 0.9, 0));
    const curve = new THREE.QuadraticBezierCurve3(start, mid, pos.clone().add(new THREE.Vector3(0, 0.0, 0)).multiplyScalar(0.92));
    const tubeMat = new THREE.MeshBasicMaterial({ color: tubeIdle.clone(), transparent: true, opacity: 0.55 });
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.007, 6, false), tubeMat);
    rig.add(tube);

    const label = labelsBox.querySelector(`[data-node="${n.key}"]`);
    return { ...n, group, body, edgeMat, ledMat, tubeMat, curve, label, level: 0, spin: Math.random() * 6 };
  });
  const nodeByKey = Object.fromEntries(nodes.map((n) => [n.key, n]));

  // ---------- Impulsions de données ----------
  const pulseGeo = new THREE.SphereGeometry(0.038, 12, 12);
  const pulses = Array.from({ length: 36 }, () => {
    const m = new THREE.Mesh(pulseGeo, new THREE.MeshBasicMaterial({ color: COLORS.cyan, transparent: true }));
    m.visible = false;
    rig.add(m);
    return { m, node: null, t: 0, speed: 0, dir: 1 };
  });
  function spawn(node, dir) {
    const p = pulses.find((x) => !x.node);
    if (!p) return;
    p.node = node;
    p.dir = dir;
    p.t = 0;
    p.speed = 0.55 + Math.random() * 0.35;
    p.m.material.color.set(node.human ? COLORS.amber : COLORS.cyan);
    p.m.visible = true;
  }

  // ---------- Poussière ----------
  const N = mobile ? 400 : 900;
  const dust = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const r = 5 + Math.random() * 14, th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    dust.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.6, r * Math.sin(ph) * Math.sin(th)], i * 3);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dust, 3));
  const points = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0x8fa0c8, size: 0.025, transparent: true, opacity: 0.55, depthWrite: false }));
  scene.add(points);

  // ---------- Post-traitement ----------
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.85, 0.55, 0.8);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ---------- États pilotés par le défilement ----------
  const STATES = {
    idle: { nodes: ['mail', 'crm', 'erp', 'docs', 'data', 'whatsapp'], dir: 0, rate: 1.4, core: 1, cam: { az: 0.15, el: 0.12, d: 13.2 }, random: true },
    0: { nodes: ['mail', 'whatsapp'], dir: -1, rate: 3.2, core: 1.1, cam: { az: -0.5, el: 0.14, d: 9.6 } },
    1: { nodes: [], dir: 0, rate: 0, core: 1.9, cam: { az: -0.1, el: 0.34, d: 7.6 } },
    2: { nodes: ['erp', 'crm', 'docs', 'data'], dir: 0, rate: 6.5, core: 1.3, cam: { az: 0.55, el: 0.2, d: 10.2 } },
    3: { nodes: ['human'], dir: 1, rate: 2.4, core: 1.1, cam: { az: 0.3, el: 0.05, d: 8.4 } },
    4: { nodes: ['mail', 'crm'], dir: 1, rate: 4, core: 1.2, cam: { az: -0.25, el: 0.22, d: 10.4 } },
  };
  let state = STATES.idle;
  const steps = [...document.querySelectorAll('.how-step')];
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        steps.forEach((s) => s.classList.toggle('active', s === e.target));
        state = STATES[e.target.dataset.step];
        spawnClock = 0;
      });
    },
    { rootMargin: '-45% 0px -45% 0px' }
  );
  steps.forEach((s) => io.observe(s));

  const how = document.getElementById('fonctionnement');
  const hero = document.getElementById('hero');
  let veilTarget = 0;
  function onScroll() {
    const y = scrollY;
    if (y < hero.offsetHeight * 0.55) {
      state = STATES.idle;
      steps.forEach((s) => s.classList.remove('active'));
    }
    const howEnd = how.offsetTop + how.offsetHeight - innerHeight * 0.6;
    const k = THREE.MathUtils.clamp((y - howEnd) / (innerHeight * 0.5), 0, 1);
    veilTarget = k * 0.93;
  }
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ---------- Caméra ----------
  const cam = { az: 0.15, el: 0.12, d: 13.2 };
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', (e) => {
    mouse.tx = (e.clientX / innerWidth - 0.5) * 2;
    mouse.ty = (e.clientY / innerHeight - 0.5) * 2;
  });

  function applyViewOffset() {
    if (mobile) camera.setViewOffset(W, H, 0, H * 0.3, W, H);
    else camera.setViewOffset(W, H, -W * 0.25, 0, W, H);
  }
  applyViewOffset();

  addEventListener('resize', () => {
    W = innerWidth;
    H = innerHeight;
    mobile = W < 820;
    camera.aspect = W / H;
    renderer.setSize(W, H, false);
    composer.setSize(W, H);
    applyViewOffset();
    camera.updateProjectionMatrix();
  });

  // ---------- Boucle ----------
  const clock = new THREE.Timer();
  const tmp = new THREE.Vector3();
  let spawnClock = 0;
  let veilNow = 0;
  let lastRender = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    clock.update(now);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.getElapsed();
    const motion = REDUCE ? 0 : 1;

    // fond assombri après la section Fonctionnement : moins d'images par seconde
    veilNow += (veilTarget - veilNow) * 0.12;
    veil.style.opacity = veilNow.toFixed(3);
    labelsBox.style.opacity = Math.max(0, 1 - veilNow * 2.2).toFixed(3);
    if (veilNow > 0.8 && now - lastRender < 45) return;
    lastRender = now;

    // caméra
    const damp = REDUCE ? 1 : 1 - Math.pow(0.03, dt);
    cam.az += (state.cam.az - cam.az) * damp;
    cam.el += (state.cam.el - cam.el) * damp;
    cam.d += (state.cam.d * (mobile ? 1.6 : 1) - cam.d) * damp;
    mouse.x += (mouse.tx - mouse.x) * 0.05;
    mouse.y += (mouse.ty - mouse.y) * 0.05;
    const az = cam.az + mouse.x * 0.08 * motion + Math.sin(t * 0.1) * 0.04 * motion;
    const el = cam.el + mouse.y * 0.04 * motion;
    camera.position.set(Math.sin(az) * Math.cos(el) * cam.d, Math.sin(el) * cam.d + 0.2, Math.cos(az) * Math.cos(el) * cam.d);
    camera.lookAt(0, -0.1, 0);

    // noyau
    const pulse = 1 + Math.sin(t * 2.2) * 0.04 * motion;
    heart.scale.setScalar(pulse * (0.9 + state.core * 0.1));
    heart.material.emissiveIntensity += (2.2 * state.core - heart.material.emissiveIntensity) * 0.08;
    coreLight.intensity += (16 * state.core - coreLight.intensity) * 0.08;
    lattice.rotation.y += dt * (0.25 + (state.core - 1) * 1.4) * motion;
    lattice.rotation.x += dt * 0.1 * motion;
    glass.rotation.y += dt * 0.05 * motion;
    rings.forEach((r) => (r.g.rotation.z += dt * r.speed * motion * (1 + (state.core - 1))));
    points.rotation.y += dt * 0.008 * motion;

    // systèmes : activation progressive
    nodes.forEach((n) => {
      const on = state.random ? 0.25 : state.nodes.includes(n.key) ? 1 : 0;
      n.level += (on - n.level) * 0.08;
      n.edgeMat.opacity = 0.2 + n.level * 0.8;
      n.ledMat.opacity = 0.3 + n.level * 0.7;
      n.tubeMat.color.copy(tubeIdle).lerp(new THREE.Color(n.human ? COLORS.amber : COLORS.cyan), n.level);
      n.tubeMat.opacity = 0.45 + n.level * 0.5;
      n.group.position.y = NODES.find((x) => x.key === n.key).y + Math.sin(t * 0.8 + n.spin) * 0.06 * motion;
      n.group.rotation.y += dt * 0.2 * motion;
      if (n.label) n.label.classList.toggle('on', n.level > 0.6);
    });

    // impulsions
    if (state.rate > 0 && motion) {
      spawnClock += dt * state.rate;
      while (spawnClock > 1) {
        spawnClock -= 1;
        const pool = state.nodes;
        const node = nodeByKey[pool[Math.floor(Math.random() * pool.length)]];
        if (node) spawn(node, state.dir === 0 ? (Math.random() < 0.5 ? 1 : -1) : state.dir);
      }
    }
    pulses.forEach((p) => {
      if (!p.node) return;
      p.t += dt * p.speed;
      if (p.t >= 1) {
        p.node = null;
        p.m.visible = false;
        return;
      }
      p.node.curve.getPoint(p.dir > 0 ? p.t : 1 - p.t, tmp);
      p.m.position.copy(tmp);
      p.m.material.opacity = Math.sin(p.t * Math.PI);
    });

    composer.render();

    // étiquettes HTML positionnées sur les systèmes
    if (veilNow < 0.45) {
      nodes.forEach((n) => {
        if (!n.label) return;
        n.group.getWorldPosition(tmp);
        tmp.y += 0.42;
        tmp.project(camera);
        const x = (tmp.x * 0.5 + 0.5) * W;
        const y = (-tmp.y * 0.5 + 0.5) * H;
        n.label.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        n.label.style.visibility = tmp.z < 1 ? 'visible' : 'hidden';
      });
    }
  }
  requestAnimationFrame(frame);
}
