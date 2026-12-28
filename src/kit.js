// Small toolkit of low-poly builders shared by all scenes. Everything is generated in code,
// so the world has no third-party art and no asset downloads.
import * as THREE from 'three';

// one seeded generator; each scene reseeds before it builds, so a scene looks the same however you arrive at it
let seedState = 20261220;
export function reseed(s) { seedState = s; }
export const seedNow = () => seedState;
export const rand = mulberry32();
function mulberry32() {
  return function () {
    let a = seedState; a |= 0; a = (a + 0x6d2b79f5) | 0; seedState = a;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rr = (a, b) => a + (b - a) * rand();

const matCache = new Map();
export function mat(color, { rough = 0.85, metal = 0, flat = true } = {}) {
  const key = `${color}|${rough}|${metal}|${flat}`;
  if (!matCache.has(key)) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, flatShading: flat }); m.userData.shared = true; // reused across scenes: never disposed
    matCache.set(key, m);
  }
  return matCache.get(key);
}

// Emissive material: bright enough to trigger bloom.
// Emissive ceiling (eye comfort): calm scenes cap glow; a loud scene (the den) raises it while it builds.
let glowCap = 1.6;
export function setGlowCap(v) { const prev = glowCap; glowCap = v; return prev; }
export function glow(color, intensity = 2.5) {
  return new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: Math.min(intensity, glowCap), roughness: 1 });
}

export function mesh(geo, material, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, material);
  m.castShadow = cast; m.receiveShadow = receive;
  return m;
}

export function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y + h / 2, z);
  return m;
}

export function cyl(rt, rb, h, material, seg = 8, x = 0, y = 0, z = 0) {
  const m = mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material);
  m.position.set(x, y + h / 2, z);
  return m;
}

// ---------- Canvas textures ----------
export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// A glowing sign: text on a plane, unaffected by scene lighting.
export function sign(text, { w = 4, h = 1, bg = 'rgba(0,0,0,0)', fg = '#ffffff', font = '800 110px "Inter Variable", Inter, system-ui, sans-serif', glowColor = null, border = null, px = 512 } = {}) {
  const ph = Math.round(px * (h / w));
  const tex = canvasTexture(px * 2, ph * 2, (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    if (border) { g.strokeStyle = border; g.lineWidth = H * 0.06; g.strokeRect(H * 0.05, H * 0.05, W - H * 0.1, H - H * 0.1); }
    g.font = font.replace(/(\d+)px/, (_, n) => `${Math.round(Math.min(+n * 2, H * 0.62))}px`);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (glowColor) { g.shadowColor = glowColor; g.shadowBlur = H * 0.18; }
    g.fillStyle = fg;
    let size = parseInt(g.font.match(/(\d+)px/)[1], 10);
    while (g.measureText(text).width > W * 0.9 && size > 10) { size -= 4; g.font = g.font.replace(/\d+px/, `${size}px`); }
    g.fillText(text, W / 2, H / 2 + H * 0.03);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }));
  return m;
}

// Window grid used as both colour map and emissive map, so lit windows bloom at night.
export function windowTexture({ cols = 6, rows = 12, lit = 0.45, frame = '#20232c', warm = ['#ffd58a', '#ffe7b8', '#bfe3ff'] } = {}) {
  return canvasTexture(cols * 16, rows * 16, (g, W, H) => {
    g.fillStyle = frame; g.fillRect(0, 0, W, H);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      if (rand() < lit) { g.fillStyle = warm[Math.floor(rand() * warm.length)]; }
      else { g.fillStyle = '#0d0f15'; }
      g.fillRect(x * 16 + 3, y * 16 + 3, 10, 10);
    }
  });
}

export function litTower(w, h, d, { lit = 0.45, cols, rows, base = '#2a2e3a', warm, intensity = 1.6 } = {}) {
  const tex = windowTexture({ cols: cols ?? Math.max(2, Math.round(w * 2)), rows: rows ?? Math.max(3, Math.round(h * 1.6)), lit, warm });
  const side = new THREE.MeshStandardMaterial({ color: base, map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: intensity, roughness: 0.6, metalness: 0.2 });
  const top = mat('#1b1e27');
  const m = mesh(new THREE.BoxGeometry(w, h, d), [side, side, top, top, side, side]);
  m.position.y = h / 2;
  return m;
}

// ---------- Nature ----------
export function palm(height = 5, lean = 0.25) {
  const g = new THREE.Group();
  const trunkMat = mat('#8a6a48');
  const segs = 6;
  let x = 0, y = 0;
  for (let i = 0; i < segs; i++) {
    const h = height / segs;
    const s = cyl(0.16 - i * 0.012, 0.2 - i * 0.012, h * 1.02, trunkMat, 6, x, y, 0);
    g.add(s);
    x += lean * (i / segs) * 0.5; y += h;
  }
  const frondMat = mat('#2f7d46');
  const crown = new THREE.Group();
  crown.position.set(x, y, 0);
  for (let i = 0; i < 8; i++) {
    const f = mesh(new THREE.ConeGeometry(0.35, 2.6, 4), frondMat);
    f.scale.set(1, 1, 0.25);
    f.position.set(0, 0, 0);
    f.geometry.translate(0, 1.3, 0);
    f.rotation.set(0, (i / 8) * Math.PI * 2, 0);
    f.rotateX(1.95 + rr(-0.15, 0.15));
    crown.add(f);
  }
  g.add(crown);
  g.userData.crown = crown;
  return g;
}

export function roundTree(r = 1.4, trunkH = 1.2, color = '#3d7a3a') {
  const g = new THREE.Group();
  g.add(cyl(0.15, 0.22, trunkH, mat('#6b4a2e'), 6));
  const c = mesh(new THREE.IcosahedronGeometry(r, 0), mat(color));
  c.position.y = trunkH + r * 0.7;
  c.scale.y = 0.85;
  g.add(c);
  g.userData.canopy = c;
  return g;
}

// ---------- People ----------
let maskTex;
export function guyFawkesTexture() {
  if (maskTex) return maskTex;
  maskTex = canvasTexture(256, 256, (g, W, H) => {
    g.fillStyle = '#f2ead8'; g.fillRect(0, 0, W, H);
    // rosy cheeks
    for (const cx of [0.3, 0.7]) {
      const grd = g.createRadialGradient(W * cx, H * 0.6, 2, W * cx, H * 0.6, W * 0.12);
      grd.addColorStop(0, 'rgba(225,120,120,.75)'); grd.addColorStop(1, 'rgba(225,120,120,0)');
      g.fillStyle = grd; g.fillRect(0, 0, W, H);
    }
    g.strokeStyle = '#1a1414'; g.lineCap = 'round';
    // arched brows
    g.lineWidth = 9;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(W * (0.5 + s * 0.08), H * 0.36); g.quadraticCurveTo(W * (0.5 + s * 0.2), H * 0.24, W * (0.5 + s * 0.3), H * 0.36); g.stroke(); }
    // eye slits
    g.lineWidth = 7;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(W * (0.5 + s * 0.11), H * 0.45); g.quadraticCurveTo(W * (0.5 + s * 0.19), H * 0.41, W * (0.5 + s * 0.27), H * 0.45); g.stroke(); }
    // curled moustache
    g.lineWidth = 8;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(W * 0.5, H * 0.66); g.bezierCurveTo(W * (0.5 + s * 0.12), H * 0.62, W * (0.5 + s * 0.22), H * 0.7, W * (0.5 + s * 0.3), H * 0.58); g.stroke(); }
    // smile + goatee
    g.lineWidth = 5;
    g.beginPath(); g.moveTo(W * 0.4, H * 0.73); g.quadraticCurveTo(W * 0.5, H * 0.79, W * 0.6, H * 0.73); g.stroke();
    g.lineWidth = 10;
    g.beginPath(); g.moveTo(W * 0.5, H * 0.82); g.lineTo(W * 0.5, H * 0.95); g.stroke();
  });
  return maskTex;
}

// Stylised people: chibi proportions (big head, chunky torso), simple readable faces.
// Privacy: family members are only ever shown from behind; faces here are generic cartoon features.
export function person({ skin = '#c68b59', shirt = '#3b5bdb', pants = '#2b2f3a', hair = '#1d1410', hairStyle = 'short', scale = 1, mask = false, dress = false, beard = false, glasses = false, slim = false } = {}) {
  const g = new THREE.Group();
  const legMat = mat(pants), shirtMat = mat(shirt), skinMat = mat(skin, { flat: false, rough: 0.7 }), hairMat = mat(hair, { flat: false });
  const legs = new THREE.Group();
  if (dress) {
    const skirt = mesh(new THREE.ConeGeometry(0.44, 0.95, 10), shirtMat);
    skirt.position.y = 0.55; legs.add(skirt);
  } else {
    for (const s of [-1, 1]) { legs.add(box(0.2, 0.9, 0.22, legMat, s * 0.13, 0, 0)); legs.add(box(0.22, 0.1, 0.3, mat('#22201f'), s * 0.13, 0, 0.04)); }
  }
  g.add(legs);
  const torso = mesh(new THREE.CapsuleGeometry(0.27, 0.32, 4, 10), shirtMat); // hips at ~0.84, shoulders at ~1.6
  torso.position.y = 1.27; torso.scale.set(slim ? 0.9 : 1.05, 1, 0.85); g.add(torso);
  g.add(cyl(0.1, 0.11, 0.16, skinMat, 10, 0, 1.66, 0)); // neck
  const shoulderX = slim ? 0.32 : 0.37;
  const arms = [];
  for (const s of [-1, 1]) {
    const a = new THREE.Group();
    a.position.set(s * shoulderX, 1.52, 0);
    const sh = mesh(new THREE.SphereGeometry(slim ? 0.08 : 0.092, 10, 8), shirtMat); sh.position.y = -0.03; a.add(sh); // rounded shoulder
    const arm = mesh(new THREE.CapsuleGeometry(slim ? 0.075 : 0.085, 0.44, 2, 8), shirtMat);
    arm.position.y = -0.28; a.add(arm);
    const hand = mesh(new THREE.SphereGeometry(0.085, 8, 6), skinMat); hand.position.y = -0.58; a.add(hand);
    g.add(a); arms.push(a);
  }
  const R = 0.36;
  const head = new THREE.Group();
  head.position.y = 1.78 + R;
  const skull = mesh(new THREE.SphereGeometry(R, 16, 12), skinMat); skull.scale.set(1, 0.95, 0.95);
  head.add(skull);
  const cap = (theta, r = R + 0.02) => new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, theta);
  if (hairStyle === 'short' || hairStyle === 'swept') {
    const top = mesh(cap(Math.PI * 0.4, R + 0.014), hairMat); top.scale.set(1.01, 0.96, 0.97); top.rotation.x = -0.32; head.add(top); // hairline above the forehead
    const back = mesh(cap(Math.PI * 0.45, R + 0.01), hairMat); back.scale.set(1.01, 0.95, 0.96); back.rotation.x = -1.05; head.add(back); // back of the head to the nape
    for (const sx of [-1, 1]) head.add(box(0.025, 0.08, 0.05, hairMat, sx * R * 0.9, 0.02, 0.06)); // sideburns
    if (hairStyle === 'swept') { // short tufts brushed up and back from the hairline
      for (let i = -2; i <= 2; i++) { const t = box(0.11, 0.07, 0.2, hairMat, i * 0.075, R * 0.86 - Math.abs(i) * 0.03, R * 0.42 - Math.abs(i) * 0.03); t.rotation.set(-0.5, 0, i * -0.12); head.add(t); }
    }
  } else if (hairStyle === 'long' || hairStyle === 'ponytail') {
    const HR = R + 0.03, open = 1.25; // one smooth lathe profile: crown closed all round, the rest open only at the face
    const hairD = new THREE.MeshStandardMaterial({ color: hair, roughness: 0.8, side: THREE.DoubleSide });
    const prof = []; for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI * 0.5; prof.push(new THREE.Vector2(Math.sin(a) * HR, Math.cos(a) * HR)); }
    const crownPts = prof.slice(0, 5);
    head.add(mesh(new THREE.LatheGeometry(crownPts, 24), hairD)); // crown (down to about the brow)
    if (hairStyle === 'long') {
      const lower = prof.slice(4);
      for (const [r, y] of [[1.03, -0.12], [1.04, -0.25], [0.97, -0.36], [0.88, -0.42]]) lower.push(new THREE.Vector2(HR * r, y)); // falls past the ears, tucking in at the shoulders
      const fall = mesh(new THREE.LatheGeometry(lower, 24, open / 2, Math.PI * 2 - open), hairD); head.add(fall); // gap centred on the face (+z)
      const fringe = mesh(new THREE.SphereGeometry(0.15, 14, 10), hairMat); fringe.scale.set(1.5, 0.42, 0.75); fringe.position.set(-0.07, R * 0.76, R * 0.52); fringe.rotation.set(-0.5, 0, 0.35); head.add(fringe);
    } else { const pt = mesh(new THREE.CapsuleGeometry(0.08, 0.3, 2, 6), hairMat); pt.position.set(0, -0.12, -R - 0.06); pt.rotation.x = 0.35; head.add(pt); }
  } else if (hairStyle === 'kid') {
    // short and a bit messy: a cap, a soft fringe of tufts along the hairline, one cowlick on top
    const top = mesh(cap(Math.PI * 0.44, R + 0.018), hairMat); top.rotation.x = -0.12; head.add(top);
    const back = mesh(cap(Math.PI * 0.42, R + 0.012), hairMat); back.rotation.x = -1.1; head.add(back);
    for (let i = -3; i <= 3; i++) { const a = i * 0.28, tuft = mesh(new THREE.SphereGeometry(0.075, 8, 6), hairMat); tuft.scale.set(1, 0.6, 0.8); tuft.position.set(Math.sin(a) * R * 0.92, R * 0.55 - Math.abs(i) * 0.04, Math.cos(a) * R * 0.78); head.add(tuft); }
    const lick = mesh(new THREE.ConeGeometry(0.05, 0.14, 6), hairMat); lick.position.set(0.04, R + 0.06, -0.04); lick.rotation.set(-0.5, 0, -0.3); head.add(lick);
  } else if (hairStyle === 'bun') {
    head.add(mesh(cap(Math.PI * 0.45), hairMat));
    const bun = mesh(new THREE.SphereGeometry(0.14, 8, 6), hairMat); bun.position.set(0, R + 0.02, -0.1); head.add(bun);
  }
  const faceVisible = mask !== true;
  if (faceVisible) {
    const ink = mat('#141010');
    for (const sx of [-1, 1]) {
      const e = mesh(new THREE.SphereGeometry(0.042, 8, 6), ink); e.scale.set(0.9, 1.15, 0.6); e.position.set(sx * 0.12, 0.03, R * 0.9); head.add(e);
      const brow = box(0.11, 0.025, 0.03, hairMat, sx * 0.125, 0.1, R * 0.86); brow.rotation.z = sx * -0.12; head.add(brow);
    }
    const nose = mesh(new THREE.SphereGeometry(0.045, 8, 6), mat(skin, { rough: 0.7 })); nose.scale.set(1, 0.9, 0.8); nose.position.set(0, -0.04, R * 0.96); head.add(nose);
    const mouth = mesh(new THREE.TorusGeometry(0.065, 0.013, 4, 10, Math.PI), mat('#4a2018')); mouth.position.set(0, -0.13, R * 0.86); mouth.rotation.z = Math.PI; head.add(mouth);
    if (glasses) {
      // subtle regular black frames: two rectangles, a bridge and temples
      const fm = mat('#0b0b0d', { rough: 0.4 }), fz = R * 0.99, fw = 0.17, fh = 0.11, t = 0.018;
      for (const sx of [-1, 1]) {
        const cx = sx * 0.125, cy = 0.03;
        head.add(box(fw, t, t, fm, cx, cy + fh / 2 - t / 2, fz)); head.add(box(fw, t, t, fm, cx, cy - fh / 2 - t / 2, fz));
        head.add(box(t, fh, t, fm, cx - fw / 2, cy - fh / 2, fz)); head.add(box(t, fh, t, fm, cx + fw / 2, cy - fh / 2, fz));
        const temple = box(t, t, R * 0.6, fm, sx * (0.125 + fw / 2), cy + fh / 2 - t, fz - R * 0.3); head.add(temple);
      }
      head.add(box(0.07, t, t, fm, 0, 0.05, fz));
    }
    if (beard) {
      const b = mesh(new THREE.SphereGeometry(R + 0.012, 16, 10, Math.PI / 2 - Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.55, Math.PI * 0.4), hairMat);
      head.add(b);
      const mo = box(0.16, 0.035, 0.04, hairMat, 0, -0.105, R * 0.9); head.add(mo);
    }
  }
  const maskMat = new THREE.MeshStandardMaterial({ map: guyFawkesTexture(), roughness: 0.5, side: THREE.DoubleSide });
  if (mask === 'up') {
    // the old avatar, pushed up onto the crown like sunglasses, sitting just clear of the hair
    const plate = new THREE.Mesh(new THREE.SphereGeometry(R + 0.075, 16, 12, Math.PI / 2 - Math.PI * 0.2, Math.PI * 0.4, Math.PI * 0.14, Math.PI * 0.42), maskMat);
    const pivot = new THREE.Group(); pivot.add(plate);
    pivot.rotation.set(-0.95, 0, 0); pivot.position.set(0, 0.03, -0.02);
    head.add(pivot);
  } else if (mask === 'waist') {
    // the old avatar, hanging from the belt on a cord
    const hang = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10, Math.PI / 2 - Math.PI * 0.3, Math.PI * 0.6, Math.PI * 0.15, Math.PI * 0.7), maskMat); hang.add(plate);
    const cord = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.14, 4), mat('#222')); cord.position.y = 0.17; hang.add(cord);
    hang.position.set(0.2, 0.86, 0.12); hang.rotation.set(0.05, 0.45, 0.1); g.add(hang);
  } else if (mask) {
    head.add(new THREE.Mesh(new THREE.SphereGeometry(R + 0.02, 16, 12, Math.PI / 2 - Math.PI * 0.32, Math.PI * 0.64, Math.PI * 0.18, Math.PI * 0.72), maskMat));
  }
  g.add(head);
  g.scale.setScalar(scale);
  g.userData = { head, arms, legs, phase: rand() * 10 };
  return g;
}

export function animatePerson(p, t, { walk = false, wave = false } = {}) {
  const { head, arms, phase } = p.userData;
  const k = t * 2 + phase;
  head.rotation.y = Math.sin(k * 0.4) * 0.25;
  p.position.y = (p.userData.baseY ?? 0) + (walk ? Math.abs(Math.sin(k * 3)) * 0.06 : Math.sin(k) * 0.012);
  if (walk) { arms[0].rotation.x = Math.sin(k * 3) * 0.6; arms[1].rotation.x = -Math.sin(k * 3) * 0.6; }
  else { arms[0].rotation.x = Math.sin(k) * 0.05; arms[1].rotation.x = -Math.sin(k) * 0.05; }
  if (wave) { arms[1].rotation.z = 2.6 + Math.sin(t * 8) * 0.35; }
}

// ---------- Vehicles ----------
export function car(color = '#d9d9d9', { lights = true } = {}) {
  const g = new THREE.Group();
  const body = mat(color, { rough: 0.35, metal: 0.4 });
  g.add(box(1.9, 0.5, 4, body, 0, 0.3, 0));
  const cabin = box(1.6, 0.5, 2.1, mat('#1d2330', { rough: 0.2, metal: 0.6 }), 0, 0.8, -0.2);
  g.add(cabin);
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  const wm = mat('#15161a');
  for (const [x, z] of [[-0.9, 1.3], [0.9, 1.3], [-0.9, -1.3], [0.9, -1.3]]) {
    const w = mesh(wheelGeo, wm); w.position.set(x, 0.36, z); g.add(w);
  }
  if (lights) {
    for (const s of [-1, 1]) {
      const hl = box(0.4, 0.14, 0.05, glow('#fff3d6', 4), s * 0.62, 0.55, 2.0); g.add(hl);
      const tl = box(0.4, 0.12, 0.05, glow('#ff2a3a', 3), s * 0.62, 0.58, -2.0); g.add(tl);
    }
  }
  return g;
}

// ---------- Sky, stars, particles ----------
export function skyDome() {
  const uniforms = {
    top: { value: new THREE.Color('#05060d') },
    mid: { value: new THREE.Color('#1a1f3a') },
    bottom: { value: new THREE.Color('#3a2a3a') },
  };
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(400, 32, 16),
    new THREE.ShaderMaterial({
      uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; varying vec3 vP;
        void main(){ float h = vP.y; vec3 c = h > 0.08 ? mix(mid, top, smoothstep(0.08, 0.6, h)) : mix(bottom, mid, smoothstep(-0.05, 0.08, h));
        gl_FragColor = vec4(c, 1.0); }`,
    })
  );
  m.renderOrder = -1;
  return m;
}

export function stars(count = 1500, radius = 300) {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const u = rand(), v = rand() * 0.9 + 0.1;
    const th = u * Math.PI * 2, ph = Math.acos(v);
    pos.set([radius * Math.sin(ph) * Math.cos(th), radius * Math.cos(ph), radius * Math.sin(ph) * Math.sin(th)], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.3, sizeAttenuation: false, transparent: true, opacity: 0.85, fog: false }));
}

let dotTex;
function softDot() {
  if (dotTex) return dotTex;
  dotTex = canvasTexture(64, 64, (g) => {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.35, 'rgba(255,255,255,.5)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  });
  return dotTex;
}

// Floating particles. kind: 'fireflies' | 'dust' | 'rain' | 'sand' | 'bubbles'
export function particles(kind, { count = 200, area = [40, 10, 40], center = [0, 0, 0], color = '#ffd27a', size = 0.25 } = {}) {
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = center[0] + rr(-0.5, 0.5) * area[0];
    pos[i * 3 + 1] = center[1] + rr(0, 1) * area[1];
    pos[i * 3 + 2] = center[2] + rr(-0.5, 0.5) * area[2];
    seed[i] = rand() * 100;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const material = new THREE.PointsMaterial({
    color, size, map: softDot(), transparent: true, depthWrite: false,
    blending: kind === 'rain' ? THREE.NormalBlending : THREE.AdditiveBlending, opacity: kind === 'rain' ? 0.5 : 0.95,
  });
  const pts = new THREE.Points(geo, material);
  const base = pos.slice();
  pts.userData.update = (t, dt) => {
    const a = geo.attributes.position.array;
    for (let i = 0; i < count; i++) {
      const s = seed[i], j = i * 3;
      if (kind === 'fireflies') {
        a[j] = base[j] + Math.sin(t * 0.5 + s) * 0.8;
        a[j + 1] = base[j + 1] + Math.sin(t * 0.8 + s * 2) * 0.5;
        a[j + 2] = base[j + 2] + Math.cos(t * 0.4 + s) * 0.8;
      } else if (kind === 'dust' || kind === 'sand') {
        a[j] += dt * (kind === 'sand' ? 1.2 : 0.25);
        a[j + 1] = base[j + 1] + Math.sin(t * 0.6 + s) * 0.3;
        if (a[j] > center[0] + area[0] / 2) a[j] -= area[0];
      } else if (kind === 'rain') {
        a[j + 1] -= dt * 14; a[j] -= dt * 2;
        if (a[j + 1] < center[1]) { a[j + 1] += area[1]; a[j] = base[j]; }
      } else if (kind === 'bubbles') {
        a[j + 1] += dt * (0.6 + (s % 1));
        if (a[j + 1] > center[1] + area[1]) a[j + 1] = center[1];
      }
    }
    geo.attributes.position.needsUpdate = true;
    if (kind === 'fireflies') material.opacity = 0.75 + Math.sin(t * 3) * 0.2;
  };
  return pts;
}

export function ground(size, color, { seg = 40, bump = 0.25, y = 0 } = {}) {
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const r = Math.hypot(x, z);
    p.setY(i, (r > size * 0.18 ? bump : bump * 0.15) * (Math.sin(x * 0.35) * Math.cos(z * 0.3) + rr(-0.3, 0.3)));
  }
  geo.computeVertexNormals();
  const m = mesh(geo, mat(color), { cast: false, receive: true });
  m.position.y = y;
  return m;
}

export function lamp(height = 3.2, color = '#ffcf87') {
  const g = new THREE.Group();
  g.add(cyl(0.06, 0.08, height, mat('#2b2e36', { metal: 0.6, rough: 0.4 }), 6));
  const arm = box(0.6, 0.06, 0.06, mat('#2b2e36'), 0.25, height - 0.05, 0); g.add(arm);
  const bulb = mesh(new THREE.SphereGeometry(0.14, 8, 6), glow(color, 5)); bulb.position.set(0.5, height - 0.12, 0); g.add(bulb);
  // fake light pool on the ground: cheap and pretty
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1.8, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending }));
  pool.rotation.x = -Math.PI / 2; pool.position.set(0.5, 0.03, 0); g.add(pool);
  return g;
}
