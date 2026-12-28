// One builder per scene. Each returns { group, atmos, camera, update } and is built lazily on first visit.
import * as THREE from 'three';
import {
  rand, rr, mat, glow, mesh, box, cyl, sign, litTower, windowTexture, palm, roundTree, person, animatePerson,
  car, particles, ground, lamp, canvasTexture, guyFawkesTexture, setGlowCap,
} from './kit.js';

const MAGENTA = '#EC008C';

// ---------- shared pieces ----------
function dubaiSkyline({ z = -120, spread = 260, count = 46, burj = true, sail = true } = {}) {
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const x = rr(-spread / 2, spread / 2);
    if (Math.abs(x - 8) < 7) continue; // keep the Burj clear
    const h = rr(8, 30) * (1 - Math.abs(x) / spread * 0.9);
    const w = rr(3, 7), d = rr(3, 7);
    const t = litTower(w, h, d, { lit: rr(0.25, 0.55), intensity: 1.2 });
    t.position.set(x, h / 2, z + rr(-20, 15));
    g.add(t);
    if (rand() < 0.3) { const tip = mesh(new THREE.SphereGeometry(0.25, 6, 4), glow('#ff3b3b', 4)); tip.position.set(x, h + 0.3, t.position.z); g.add(tip); }
  }
  if (burj) {
    // stepped, tapering tower with a spire: an homage, not a replica
    const b = new THREE.Group();
    const tex = windowTexture({ cols: 18, rows: 60, lit: 0.5, warm: ['#cfe6ff', '#ffe7b8'] });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    const m = new THREE.MeshStandardMaterial({ color: '#3a4152', map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1.3, metalness: 0.5, roughness: 0.4 });
    let y = 0, r = 4.2;
    for (let i = 0; i < 7; i++) {
      const h = 7 - i * 0.4;
      const c = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.86, r, h, 6), m);
      c.position.y = y + h / 2; b.add(c);
      y += h; r *= 0.78;
    }
    const spire = mesh(new THREE.ConeGeometry(0.35, 12, 6), mat('#9aa3b5', { metal: 0.8, rough: 0.3 }));
    spire.position.y = y + 6; b.add(spire);
    const beacon = mesh(new THREE.SphereGeometry(0.35, 8, 6), glow('#ff4040', 6)); beacon.position.y = y + 12.2; b.add(beacon);
    b.position.set(8, 0, z - 10);
    g.add(b);
  }
  if (sail) {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.lineTo(0, 30); s.quadraticCurveTo(9, 22, 12, 0); s.lineTo(0, 0);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false });
    const sailM = new THREE.MeshStandardMaterial({ color: '#d7dbe6', emissive: '#6aa7ff', emissiveIntensity: 0.45, roughness: 0.5 });
    const sm = new THREE.Mesh(geo, sailM);
    sm.position.set(-70, 0, z + 5); sm.rotation.y = 0.5;
    g.add(sm);
    const mast = cyl(0.25, 0.25, 34, mat('#c9cdd8'), 6, -70, 0, z + 6.5); mast.rotation.y = 0.5; g.add(mast);
  }
  return g;
}

function water(z0 = -40, z1 = -110, color = '#0c1830') {
  const w = new THREE.Mesh(new THREE.PlaneGeometry(400, Math.abs(z1 - z0)), new THREE.MeshStandardMaterial({ color, metalness: 0.7, roughness: 0.18 }));
  w.rotation.x = -Math.PI / 2; w.position.set(0, 0.05, (z0 + z1) / 2);
  w.receiveShadow = true;
  return w;
}

function postSign(text, { x = 0, z = 0, ry = 0, color = '#ffffff', bg = 'rgba(20,16,12,.85)', w = 3.2, h = 0.8, post = 1.6 } = {}) {
  const g = new THREE.Group();
  g.add(cyl(0.06, 0.06, post, mat('#5b4632'), 5));
  const s = sign(text, { w, h, bg, fg: color, font: '700 80px "Inter Variable", Inter, system-ui, sans-serif' });
  s.position.y = post + h / 2; g.add(s);
  g.position.set(x, 0, z); g.rotation.y = ry;
  return g;
}

function chatBubble(text) {
  return sign(text, { w: 3.6, h: 0.9, bg: 'rgba(37,211,102,.92)', fg: '#06210f', font: '700 72px "Inter Variable", Inter, system-ui, sans-serif', px: 640 });
}

// ---------- LIFE: our apartment at dusk ----------
// A cut-away living room: family on the sofa (seen from behind, no faces), work on the desk,
// curiosity on the shelf, chess on the table, Dubai only as a soft glow through the window.
function seated(p, seatTop, { thigh = 0.6, out = false, pants = '#2b2f3a' } = {}) {
  // sit the torso on the cushion and swap standing legs for bent ones
  const s = p.scale.x, hipY = 0.86;
  p.userData.legs.visible = false;
  p.userData.baseY = seatTop - (hipY - 0.06) * s; p.position.y = p.userData.baseY;
  const lm = mat(pants), shoe = mat('#22201f'), legs = new THREE.Group();
  for (const sx of [-0.13, 0.13]) {
    legs.add(box(0.21, 0.2, thigh, lm, sx, hipY - 0.1, thigh / 2 - 0.05));
    if (out) { legs.add(box(0.2, 0.18, 0.42, lm, sx, hipY - 0.09, thigh + 0.16)); legs.add(box(0.2, 0.26, 0.12, shoe, sx, hipY - 0.12, thigh + 0.42)); }
    else {
      const shin = hipY + p.userData.baseY / s;
      legs.add(box(0.2, shin - 0.1, 0.2, lm, sx, hipY - shin, thigh - 0.15)); legs.add(box(0.22, 0.1, 0.3, shoe, sx, hipY - shin, thigh - 0.05));
    }
  }
  p.add(legs);
  return p;
}

function kneeling(p, { pants = '#2b2f3a' } = {}) {
  // on both knees, sitting back on the heels: shins flat on the floor, thighs resting on them, so the head drops near the kid's level
  const s = p.scale.x, hipWorld = 0.3, floor = 0.86 - hipWorld; // floor height in the person's local frame
  p.userData.legs.visible = false; p.userData.baseY = -floor * s; p.position.y = p.userData.baseY;
  const lm = mat(pants), shoe = mat('#22201f'), legs = new THREE.Group();
  for (const sx of [-0.13, 0.13]) {
    legs.add(box(0.2, 0.15, 0.46, lm, sx, floor, 0.12)); // shin, knee at the front
    legs.add(box(0.2, 0.07, 0.15, shoe, sx, floor, -0.18)); // foot, soles up behind
    legs.add(box(0.21, 0.2, 0.46, lm, sx, floor + 0.14, 0.13)); // thigh on top of the shin
  }
  p.add(legs);
  return p;
}

function drawingTexture() {
  return canvasTexture(256, 192, (x, W, H) => {
    x.fillStyle = '#fbf6ea'; x.fillRect(0, 0, W, H);
    x.lineWidth = 5; x.lineCap = 'round'; x.lineJoin = 'round';
    x.strokeStyle = '#f2b134'; x.beginPath(); x.arc(205, 42, 20, 0, 7); x.stroke();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; x.beginPath(); x.moveTo(205 + Math.cos(a) * 28, 42 + Math.sin(a) * 28); x.lineTo(205 + Math.cos(a) * 38, 42 + Math.sin(a) * 38); x.stroke(); }
    x.strokeStyle = '#3f8f4a'; x.beginPath(); x.moveTo(8, 170); x.quadraticCurveTo(128, 160, 248, 172); x.stroke();
    // three stick figures holding hands: big, medium, small
    [[70, 1, '#3b6fd8'], [120, 0.9, '#d8457a'], [160, 0.6, '#f08a24']].forEach(([cx, sc, c]) => {
      x.strokeStyle = c; const top = 170 - 110 * sc;
      x.beginPath(); x.arc(cx, top + 14 * sc, 13 * sc, 0, 7); x.stroke();
      x.beginPath(); x.moveTo(cx, top + 27 * sc); x.lineTo(cx, top + 75 * sc); x.moveTo(cx, top + 75 * sc); x.lineTo(cx - 14 * sc, 168); x.moveTo(cx, top + 75 * sc); x.lineTo(cx + 14 * sc, 168);
      x.moveTo(cx - 24 * sc, top + 45 * sc); x.lineTo(cx + 24 * sc, top + 45 * sc); x.stroke();
    });
  });
}
// ---------- floor puzzles (original artwork) ----------
const PZ = { cols: 8, rows: 6 };
function puzzleArt(kind) {
  return (x, W, H) => {
    if (kind === 'dino') {
      const sky = x.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#8fd3ff'); sky.addColorStop(1, '#ffe7a8'); x.fillStyle = sky; x.fillRect(0, 0, W, H);
      x.fillStyle = '#f7b32b'; x.beginPath(); x.arc(W * 0.82, H * 0.2, 34, 0, 7); x.fill();
      x.fillStyle = '#5aa05a'; x.fillRect(0, H * 0.78, W, H * 0.22);
      for (const [px, s] of [[60, 1], [440, 0.8]]) { x.fillStyle = '#3c7d3c'; x.beginPath(); x.arc(px, H * 0.62, 46 * s, 0, 7); x.fill(); x.fillStyle = '#6b4a2e'; x.fillRect(px - 6, H * 0.62, 12, 90 * s); }
      // a brachiosaurus: long neck up, small head, tall front legs
      x.fillStyle = '#7a9bb5';
      x.beginPath(); x.ellipse(W * 0.48, H * 0.66, 110, 50, -0.1, 0, 7); x.fill();
      x.beginPath(); x.moveTo(W * 0.56, H * 0.6); x.quadraticCurveTo(W * 0.66, H * 0.3, W * 0.68, H * 0.12); x.lineTo(W * 0.74, H * 0.14); x.quadraticCurveTo(W * 0.72, H * 0.36, W * 0.64, H * 0.68); x.fill();
      x.beginPath(); x.ellipse(W * 0.72, H * 0.11, 26, 14, 0.2, 0, 7); x.fill();
      x.beginPath(); x.moveTo(W * 0.36, H * 0.66); x.quadraticCurveTo(W * 0.22, H * 0.72, W * 0.12, H * 0.62); x.lineTo(W * 0.14, H * 0.66); x.quadraticCurveTo(W * 0.24, H * 0.78, W * 0.38, H * 0.72); x.fill();
      for (const lx of [0.36, 0.43, 0.54, 0.6]) x.fillRect(W * lx, H * 0.68, 22, H * 0.2);
      x.fillStyle = '#1d2a33'; x.beginPath(); x.arc(W * 0.735, H * 0.1, 3.5, 0, 7); x.fill();
    }
  };
}
function puzzleTexture(kind, missing = new Set()) {
  return canvasTexture(512, 384, (x, W, H) => {
    puzzleArt(kind)(x, W, H);
    const cw = W / PZ.cols, ch = H / PZ.rows;
    x.strokeStyle = 'rgba(0,0,0,.28)'; x.lineWidth = 2;
    for (let c = 1; c < PZ.cols; c++) for (let r = 0; r < PZ.rows; r++) { const X = c * cw, Y = r * ch; x.beginPath(); x.moveTo(X, Y); x.lineTo(X, Y + ch * 0.38); x.arc(X + ((c + r) % 2 ? 6 : -6), Y + ch / 2, 8, -Math.PI / 2, Math.PI / 2, (c + r) % 2 === 0); x.lineTo(X, Y + ch); x.stroke(); }
    for (let r = 1; r < PZ.rows; r++) for (let c = 0; c < PZ.cols; c++) { const X = c * cw, Y = r * ch; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + cw * 0.38, Y); x.arc(X + cw / 2, Y + ((c + r) % 2 ? 6 : -6), 8, Math.PI, 0, (c + r) % 2 === 0); x.lineTo(X + cw, Y); x.stroke(); }
    for (const k of missing) { const c = k % PZ.cols, r = Math.floor(k / PZ.cols); x.clearRect(c * cw, r * ch, cw, ch); }
  });
}
function floorPuzzle(kind, { w = 1.0, missing = [], scatter = 0 } = {}) {
  const g = new THREE.Group(), h = (w * 3) / 4, miss = new Set(missing);
  const tex = puzzleTexture(kind, miss);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.5, roughness: 0.75 }));
  top.rotation.x = -Math.PI / 2; top.position.y = 0.012; top.receiveShadow = true; g.add(top);
  if (scatter) {
    // loose pieces nearby, each showing its own slice of the picture
    const full = puzzleTexture(kind);
    [...miss].slice(0, scatter).forEach((k, i) => {
      const c = k % PZ.cols, r = Math.floor(k / PZ.cols), pw = w / PZ.cols, ph = h / PZ.rows;
      const geo = new THREE.PlaneGeometry(pw * 1.05, ph * 1.05), uv = geo.attributes.uv;
      for (let j = 0; j < uv.count; j++) uv.setXY(j, (c + uv.getX(j)) / PZ.cols, 1 - (r + 1 - uv.getY(j)) / PZ.rows);
      const pc = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: full, roughness: 0.75 }));
      pc.rotation.set(-Math.PI / 2, 0, rr(-1.2, 1.2)); // near the top-right corner, where they came from
      pc.position.set(w / 2 + 0.06 + rr(0, 0.32), 0.013 + i * 0.0004, -h / 2 + rr(-0.12, 0.42)); g.add(pc);
    });
  }
  return g;
}

function photoPuzzle(url, { w = 1.3, aspect = 12 / 7, loose = [] } = {}) {
  // the kid's own foam world map (from a photo, metadata stripped); a few country pieces still lying around
  const g = new THREE.Group(), h = w / aspect;
  const tex = new THREE.TextureLoader().load(url); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const side = mat('#6c4fa3');
  const mapMesh = mesh(new THREE.BoxGeometry(w, 0.012, h), [side, side, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }), side, side, side]);
  mapMesh.position.y = 0.006; g.add(mapMesh);
  loose.forEach(([x, z, r, c, s]) => {
    const shp = new THREE.Shape(), n = 7;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, rad = s * (0.6 + rand() * 0.5); i ? shp.lineTo(Math.cos(a) * rad, Math.sin(a) * rad) : shp.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); }
    const pc = mesh(new THREE.ExtrudeGeometry(shp, { depth: 0.012, bevelEnabled: false }), mat(c, { rough: 0.9 }));
    pc.rotation.set(-Math.PI / 2, 0, r); pc.position.set(x, 0, z); g.add(pc);
  });
  return g;
}
function codeTexture() {
  return canvasTexture(256, 160, (x, W, H) => {
    x.fillStyle = '#10131c'; x.fillRect(0, 0, W, H);
    const cols = ['#7aa2f7', '#9ece6a', '#e0af68', '#bb9af7', '#7dcfff'];
    for (let i = 0; i < 11; i++) { x.fillStyle = cols[i % 5]; x.globalAlpha = 0.85; x.fillRect(14 + (i % 3) * 14, 12 + i * 13, 40 + ((i * 37) % 140), 6); }
  });
}

function home() {
  const g = new THREE.Group();
  const W = 12, D = 9, H = 4.6;
  const wallM = mat('#d8ccb9', { rough: 0.9 }), trimM = mat('#b9a98f'), woodM = mat('#6b4a33', { rough: 0.7 }), darkWood = mat('#3e2c20');
  // floor slab: a low-rise block, one floor up. Back wall holds the TV unit; the balcony is off the left wall
  const FL = -3.4; // street level outside
  g.add(box(W, 0.4, D, mat('#7a5638', { rough: 0.75 }), 0, -0.4, 0));
  g.add(box(W, -FL - 0.4, D, mat('#c9b9a0', { rough: 0.95 }), 0, FL, 0)); // the floor below, flush with the floor edge (no ledge)
  const wz = -D / 2;
  g.add(box(W, H, 0.3, wallM, 0, 0, wz));
  const dz0 = -3.8, dz1 = -0.5, dH = 3.3, wxL = -W / 2; // sliding door in the left wall
  g.add(box(0.3, H, dz0 - wz, wallM, wxL, 0, (wz + dz0) / 2));
  g.add(box(0.3, H, D / 2 - dz1, wallM, wxL, 0, (dz1 + D / 2) / 2));
  g.add(box(0.3, H - dH, dz1 - dz0, wallM, wxL, dH, (dz0 + dz1) / 2));
  g.add(box(0.12, dH, 0.08, trimM, wxL, 0, (dz0 + dz1) / 2)); // meeting stile
  g.add(box(0.4, 0.04, dz1 - dz0 + 0.3, trimM, wxL, 0, (dz0 + dz1) / 2)); // track
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(dz1 - dz0, dH), new THREE.MeshStandardMaterial({ color: '#9fb6e0', transparent: true, opacity: 0.06, roughness: 0.5, metalness: 0 }));
  glass.position.set(wxL, dH / 2, (dz0 + dz1) / 2); glass.rotation.y = Math.PI / 2; g.add(glass);
  g.add(box(W, 0.12, 0.34, trimM, 0, H - 0.12, wz)); g.add(box(0.34, 0.12, D, trimM, -W / 2, H - 0.12, 0));
  // the balcony: slab, glass railing, a small table with two chairs, plants
  const bd = 2.0, bxc = wxL - bd / 2 - 0.15, bzc = (dz0 + dz1) / 2, bl = dz1 - dz0 + 1.0;
  g.add(box(bd, 0.2, bl, mat('#9b8f80', { rough: 0.9 }), bxc, -0.2, bzc));
  const railM = mat('#cfd3d8', { metal: 0.7, rough: 0.3 }), railGlass = new THREE.MeshStandardMaterial({ color: '#9fb6e0', transparent: true, opacity: 0.12, roughness: 0.3, side: THREE.DoubleSide });
  const rx = wxL - bd - 0.1;
  g.add(box(0.08, 0.06, bl, railM, rx, 1.05, bzc)); for (const sz of [-1, 1]) g.add(box(bd, 0.06, 0.08, railM, wxL - bd / 2 - 0.1, 1.05, bzc + sz * bl / 2));
  for (let i = 0; i <= 5; i++) g.add(box(0.05, 1.05, 0.05, railM, rx, 0, bzc - bl / 2 + (i * bl) / 5));
  const rg = new THREE.Mesh(new THREE.PlaneGeometry(bl, 0.95), railGlass); rg.position.set(rx, 0.55, bzc); rg.rotation.y = Math.PI / 2; g.add(rg);
  const bal = new THREE.Group();
  bal.add(cyl(0.32, 0.32, 0.04, mat('#2b2b30', { metal: 0.5 }), 14, 0, 0.7, 0)); bal.add(cyl(0.03, 0.03, 0.7, mat('#2b2b30'), 6));
  for (const sx of [-0.65, 0.65]) { bal.add(box(0.42, 0.05, 0.42, mat('#2b2b30'), sx, 0.45, 0)); bal.add(box(0.05, 0.45, 0.42, mat('#2b2b30'), sx > 0 ? sx + 0.2 : sx - 0.2, 0.45, 0)); for (const lz of [-0.18, 0.18]) bal.add(box(0.03, 0.45, 0.03, mat('#2b2b30'), sx, 0, lz)); }
  bal.position.set(bxc, 0, bzc); bal.rotation.y = Math.PI / 2; g.add(bal);

  // outside: a low-rise neighbourhood at dusk; below the balcony, a busy avenue with a planted median
  const far = new THREE.Group();
  const AV0 = -31, AV1 = -11.5, traffic = []; // the avenue's x-extent, beyond the balcony
  far.add(box(400, 0.2, 400, mat('#2a2a30', { rough: 1 }), 0, FL - 0.2, -60));
  const bldM = ['#b8a58c', '#a8988a', '#c2b29a', '#9d9488'].map((c) => mat(c, { rough: 1 }));
  const spots = [];
  for (let i = 0; i < 30; i++) { const a = rr(Math.PI * 0.55, Math.PI * 1.6), r = rr(34, 90); spots.push([Math.cos(a) * r, Math.sin(a) * r * 0.9 - 14]); }
  spots.forEach(([x, z], i) => {
    const bw = rr(7, 14), bdp = rr(7, 12), floors = 1 + Math.floor(rr(0, 3)), bh = floors * 3.1;
    if (x + bw / 2 > AV0 - 1 && x - bw / 2 < AV1 + 1) return; // not on the avenue
    far.add(box(bw, bh, bdp, bldM[i % 4], x, FL, z));
    far.add(box(bw + 0.3, 0.3, bdp + 0.3, mat('#7d7266'), x, FL + bh, z));
    for (let f = 0; f < floors; f++) for (let k = 0; k < 3; k++) if (rand() < 0.55) far.add(box(0.9, 0.9, 0.1, glow(rand() < 0.8 ? '#ffcf8a' : '#cfe2ff', rr(0.4, 0.7)), x - bw / 3 + k * bw / 3, FL + 1 + f * 3.1, z + bdp / 2 + 0.06));
  });
  for (let i = 0; i < 26; i++) { const tr = roundTree(rr(1.4, 2.4), rr(1.4, 2.4), ['#2f5a34', '#3b6b3c', '#2a4f30'][i % 3]); const a = rr(Math.PI * 0.5, Math.PI * 1.7), r = rr(9, 30), tx = Math.cos(a) * r, tz = Math.sin(a) * r * 0.85 - 4; if (tx > AV0 - 1.5 && tx < AV1 + 1.5) continue; if (tx > -W / 2 - 4 && tx < W / 2 + 2 && Math.abs(tz) < D / 2 + 2) continue; /* not through the flat or the balcony */ tr.position.set(tx, FL, tz); far.add(tr); }
  for (const [x, z] of [[10, -14]]) { const lp = lamp(4.5); lp.position.set(x, FL, z); far.add(lp); }
  // the avenue: two three-lane carriageways, a raised median with palms and flower beds, pavements, lamps, steady traffic
  {
    const L = 240, zc = -30, mid = (AV0 + AV1) / 2, med = 2.6, cw = (AV1 - AV0 - med) / 2;
    const asphalt = mat('#2b2c31', { rough: 0.95 }), kerb = mat('#c8c2b4'), pave = mat('#8f877a', { rough: 1 });
    far.add(box(AV1 - AV0, 0.06, L, asphalt, mid, FL, zc));
    for (const [x0, x1] of [[AV0 - 2.2, AV0], [AV1, AV1 + 2.2]]) far.add(box(x1 - x0, 0.18, L, pave, (x0 + x1) / 2, FL, zc));
    far.add(box(med, 0.22, L, kerb, mid, FL, zc)); far.add(box(med - 0.3, 0.05, L, mat('#4a6b35', { rough: 1 }), mid, FL + 0.22, zc));
    const dash = mat('#e8e4d8', { rough: 0.6 });
    for (const sx of [-1, 1]) for (const k of [1, 2]) { const lx = mid + sx * (med / 2 + k * cw / 3); for (let z = zc - L / 2; z < zc + L / 2; z += 6) far.add(box(0.14, 0.02, 2.4, dash, lx, FL + 0.06, z)); }
    // median trees: a short trunk that forks into a few branches, each carrying a dense leafy clump
    const barkM = mat('#5e4632', { rough: 1 }), leafM = ['#3f6b35', '#4b7a3b', '#365f30'].map((c) => mat(c, { rough: 0.9 }));
    const avenueTree = (s) => {
      const tr = new THREE.Group(); tr.add(cyl(0.16, 0.22, 1.6, barkM, 7));
      const n = 4;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rr(-0.3, 0.3), tilt = rr(0.45, 0.7), len = rr(1.4, 1.9);
        const br = new THREE.Group(); br.position.y = 1.5; br.rotation.set(0, a, 0); tr.add(br);
        const limb = cyl(0.07, 0.12, len, barkM, 6); const pivot = new THREE.Group(); pivot.rotation.x = tilt; pivot.add(limb); br.add(pivot);
        const tipY = Math.cos(tilt) * len, tipZ = Math.sin(tilt) * len;
        for (let k = 0; k < 4; k++) { const lf = mesh(new THREE.IcosahedronGeometry(rr(0.65, 0.95), 1), leafM[(i + k) % 3]); lf.position.set(rr(-0.45, 0.45), 1.5 + tipY + rr(-0.2, 0.45), tipZ + rr(-0.3, 0.3)); const holder = new THREE.Group(); holder.rotation.y = a; holder.add(lf); tr.add(holder); }
      }
      const crown = mesh(new THREE.IcosahedronGeometry(1.1, 1), leafM[1]); crown.position.y = 3.6; crown.scale.set(1.2, 0.8, 1.2); tr.add(crown);
      tr.scale.setScalar(s); return tr;
    };
    const flowerCols = ['#e8457a', '#f2b632', '#f07a2a', '#d84fd0', '#ffffff'];
    for (let z = zc - L / 2 + 3; z < zc + L / 2; z += 9) {
      const p = avenueTree(rr(0.9, 1.15)); p.position.set(mid, FL + 0.22, z); p.rotation.y = rr(0, 6); far.add(p);
      for (let j = 0; j < 14; j++) { const fl = mesh(new THREE.IcosahedronGeometry(rr(0.14, 0.22), 0), mat(flowerCols[(((j + Math.floor(z)) % 5) + 5) % 5], { rough: 0.8 })); fl.position.set(mid + rr(-1, 1), FL + 0.32, z + 1.2 + j * 0.5); far.add(fl); }
    }
    for (let z = zc - L / 2 + 6; z < zc + L / 2; z += 18) for (const x of [AV0 - 1.4, AV1 + 1.4]) { const lp = lamp(6); lp.position.set(x, FL + 0.18, z); far.add(lp); }
    const carCols = ['#f4f4f2', '#1c1d22', '#9aa3ad', '#c0392b', '#2c5d8a', '#e9e2d2', '#4a4f57', '#f4f4f2'];
    for (let i = 0; i < 22; i++) {
      const dir = i % 2 ? 1 : -1, lane = Math.floor(rr(0, 3));
      const c = car(carCols[i % carCols.length]); c.scale.setScalar(rr(0.95, 1.1));
      c.position.set(mid - dir * (med / 2 + cw / 6 + lane * cw / 3), FL + 0.06, 0); c.rotation.y = dir > 0 ? 0 : Math.PI;
      c.userData.drive = { dir, speed: rr(9, 15), off: rr(0, L), L, zc };
      far.add(c); traffic.push(c);
    }
  }
  g.add(far);

  // rug, sofa (facing the TV), coffee table with chess
  const rug = box(4.8, 0.03, 3.2, mat('#7d4b5a', { rough: 1 }), -0.7, 0, -0.9); g.add(rug);
  const sofaM = mat('#4f6477', { rough: 0.95 });
  const sofa = new THREE.Group();
  sofa.add(box(3.6, 0.3, 1.1, sofaM, 0, 0.15, 0)); sofa.add(box(3.6, 0.15, 1.1, darkWood, 0, 0, 0));
  sofa.add(box(3.6, 0.95, 0.32, sofaM, 0, 0.15, 0.55)); for (const sx of [-1.9, 1.9]) sofa.add(box(0.3, 0.6, 1.3, sofaM, sx, 0.15, 0.1));
  sofa.position.set(-0.7, 0, 0.9); g.add(sofa);
  const seatTop = 0.45;
  for (const cx of [-0.895, 0.895]) sofa.add(box(1.78, 0.08, 1.0, mat('#566c80', { rough: 0.95 }), cx, 0.45, -0.05)); // cushions
  const wife = person({ shirt: '#b4416b', pants: '#3b3346', hairStyle: 'long', skin: '#c08a5f', hair: '#2a1a12', slim: true });
  wife.position.set(-1.45, 0, 0.98); wife.rotation.y = Math.PI; seated(wife, seatTop + 0.08, { thigh: 0.78, pants: '#3b3346' }); g.add(wife);
  const kid = person({ shirt: '#ffb454', pants: '#2c6fbb', hairStyle: 'kid', scale: 0.56, skin: '#c48d62', hair: '#1a120c' });
  kid.position.set(1.55, 0, -0.45); kid.rotation.y = -0.9; seated(kid, 0.03, { thigh: 0.5, out: true, pants: '#2c6fbb' }); g.add(kid); // on the floor
  // she's reading: an open book held up in both hands
  const book = new THREE.Group();
  for (const sx of [-1, 1]) { const pg = box(0.2, 0.26, 0.015, mat('#f6efe0'), sx * 0.1, 0, 0); pg.rotation.y = sx * -0.25; book.add(pg); }
  book.add(box(0.03, 0.27, 0.025, mat('#2e5a8a'), 0, -0.005, -0.012)); // spine
  book.position.set(0, 1.28, 0.46); book.rotation.set(0.55, Math.PI, 0); wife.add(book); // pages turned towards her

  const table = new THREE.Group();
  table.add(box(1.8, 0.08, 1.0, woodM, 0, 0.4, 0)); for (const [tx, tz] of [[-0.8, -0.4], [0.8, -0.4], [-0.8, 0.4], [0.8, 0.4]]) table.add(box(0.07, 0.4, 0.07, darkWood, tx, 0, tz));
  // chess: a real position, the Italian Game after 1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d4 exd4 (White sits on the sofa side)
  const sq = 0.085, bcx = -0.35, bh = 0.48; // table top
  table.add(box(sq * 8 + 0.05, 0.025, sq * 8 + 0.05, darkWood, bcx, bh, 0));
  const lightSq = mat('#e8dcc0', { rough: 0.6 }), darkSq = mat('#7a5a3a', { rough: 0.6 });
  for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) table.add(box(sq, 0.006, sq, (f + r) % 2 ? lightSq : darkSq, bcx + (f - 3.5) * sq, bh + 0.025, (3.5 - r) * sq));
  const ivory = mat('#f1e8d6', { rough: 0.45, flat: false }), ebony = mat('#1d1a1a', { rough: 0.4, flat: false });
  const piece = (kind, m) => {
    const p = new THREE.Group();
    const ball = (r, y) => { const s = mesh(new THREE.SphereGeometry(r, 10, 8), m); s.position.y = y; p.add(s); };
    if (kind === 'p') { p.add(cyl(0.016, 0.025, 0.045, m, 12)); ball(0.017, 0.058); }
    else if (kind === 'r') { p.add(cyl(0.022, 0.027, 0.075, m, 12)); p.add(cyl(0.027, 0.027, 0.018, m, 12, 0, 0.075, 0)); }
    else if (kind === 'n') { p.add(cyl(0.02, 0.027, 0.04, m, 12)); const hd = box(0.028, 0.055, 0.05, m, 0, 0.035, 0.008); hd.rotation.x = -0.3; p.add(hd); p.add(box(0.026, 0.02, 0.04, m, 0, 0.078, 0.022)); }
    else if (kind === 'b') { p.add(cyl(0.012, 0.025, 0.075, m, 12)); ball(0.019, 0.088); ball(0.007, 0.11); }
    else if (kind === 'q') { p.add(cyl(0.014, 0.027, 0.095, m, 12)); ball(0.022, 0.108); ball(0.008, 0.133); }
    else { p.add(cyl(0.015, 0.028, 0.1, m, 12)); p.add(cyl(0.022, 0.018, 0.02, m, 12, 0, 0.1, 0)); p.add(box(0.008, 0.035, 0.008, m, 0, 0.12, 0)); p.add(box(0.025, 0.008, 0.008, m, 0, 0.135, 0)); }
    return p;
  };
  const place = (code, white) => {
    // code like 'Nf3' or 'e4' (pawn)
    const kind = code.length === 3 ? code[0].toLowerCase() : 'p', sqr = code.slice(-2);
    const f = sqr.charCodeAt(0) - 97, r = +sqr[1] - 1;
    const p = piece(kind, white ? ivory : ebony); p.position.set(bcx + (f - 3.5) * sq, bh + 0.031, (3.5 - r) * sq);
    if (kind === 'n') p.rotation.y = white ? Math.PI : 0; // knights face the opponent
    table.add(p);
  };
  ['Ke1', 'Qd1', 'Ra1', 'Rh1', 'Bc1', 'Bc4', 'Nb1', 'Nf3', 'a2', 'b2', 'c3', 'e4', 'f2', 'g2', 'h2'].forEach((c) => place(c, true));
  ['Ke8', 'Qd8', 'Ra8', 'Rh8', 'Bc8', 'Bc5', 'Nc6', 'Nf6', 'a7', 'b7', 'c7', 'd7', 'd4', 'f7', 'g7', 'h7'].forEach((c) => place(c, false));
  table.position.set(-0.7, 0, -1.0); g.add(table);

  // the kid's toy car (a small nod to the day job)
  const toy = car(MAGENTA, { lights: false }); toy.scale.setScalar(0.13); toy.position.set(1.73, 0.03, 0.01); toy.rotation.y = -0.9; g.add(toy); // in front of the kid

  // desk by the window: laptop with code, phone glowing, his gaming chair
  const desk = new THREE.Group();
  desk.add(box(2.2, 0.08, 0.9, woodM, 0, 0.9, 0)); for (const dx of [-1.0, 1.0]) desk.add(box(0.08, 0.9, 0.8, darkWood, dx, 0, 0));
  desk.add(box(0.7, 0.03, 0.48, mat('#2b2d33', { metal: 0.4 }), -0.2, 0.98, 0.05));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.42), new THREE.MeshStandardMaterial({ map: codeTexture(), emissive: '#ffffff', emissiveMap: codeTexture(), emissiveIntensity: 0.55, roughness: 0.4 }));
  // lid and screen share one hinge and one tilt, so the picture sits flush on the panel
  const deskLid = new THREE.Group(); deskLid.position.set(-0.2, 1.0, -0.2); deskLid.rotation.x = -0.18; desk.add(deskLid);
  deskLid.add(box(0.7, 0.45, 0.02, mat('#2b2d33', { metal: 0.4 }), 0, 0, -0.012));
  screen.position.set(0, 0.225, 0.0); deskLid.add(screen);
  // backlit keyboard: a rainbow that keeps flowing across the keys (alpha mask = the keys, emissive map = the scrolling colours)
  const kbRainbow = canvasTexture(256, 4, (x, W2) => { for (let i = 0; i < W2; i++) { x.fillStyle = `hsl(${(i / W2) * 360},85%,45%)`; x.fillRect(i, 0, 1, 4); } });
  kbRainbow.wrapS = THREE.RepeatWrapping;
  const kbMask = canvasTexture(256, 96, (x, W2, H2) => { x.fillStyle = '#000'; x.fillRect(0, 0, W2, H2); x.fillStyle = '#fff';
    const rows = 5, cols = 14, kw = W2 / cols, kh = H2 / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { if (r === 4 && c > 3 && c < 10) { if (c === 4) x.fillRect(4 * kw + 2, r * kh + 2, 6 * kw - 4, kh - 4); continue; } x.fillRect(c * kw + 2, r * kh + 2, kw - 4, kh - 4); } });
  const kbMat = new THREE.MeshStandardMaterial({ color: '#0b0b0e', emissive: '#ffffff', emissiveMap: kbRainbow, emissiveIntensity: 0.8, alphaMap: kbMask, transparent: true, roughness: 0.5 });
  const kb = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.2), kbMat); kb.rotation.x = -Math.PI / 2; kb.position.set(-0.2, 1.012, -0.04); desk.add(kb);
  desk.add(box(0.2, 0.002, 0.12, mat('#3a3c44', { rough: 0.4 }), -0.2, 1.01, 0.17)); // touchpad
  const phone = new THREE.Group(); // left of the laptop
  phone.add(box(0.13, 0.015, 0.26, mat('#111'), 0, 0, 0)); phone.add(box(0.11, 0.004, 0.23, glow(MAGENTA, 0.7), 0, 0.017, 0));
  phone.position.set(-0.78, 0.98, 0.12); phone.rotation.y = 0.2; desk.add(phone);
  // two side monitors on a flexible stand clamped behind the laptop: arms reach out so the screens sit either side, angled in
  const armM = mat('#2a2c31', { metal: 0.6, rough: 0.4 }), bezel = mat('#15161a', { rough: 0.5 });
  desk.add(box(0.22, 0.06, 0.16, armM, -0.2, 0.98, -0.36)); desk.add(cyl(0.025, 0.025, 0.62, armM, 8, -0.2, 1.0, -0.36));
  const sideScreen = (side, portrait) => {
    const arm = box(0.62, 0.04, 0.04, armM, 0, 0, 0); arm.position.set(-0.2 + side * 0.31, 1.5, -0.36); desk.add(arm);
    const elbow = box(0.04, 0.04, 0.22, armM, -0.2 + side * 0.62, 1.48, -0.26); desk.add(elbow);
    const mon = new THREE.Group();
    const [mw, mh] = portrait ? [0.34, 0.56] : [0.58, 0.35];
    mon.add(box(mw + 0.03, mh + 0.03, 0.03, bezel, 0, -(mh + 0.03) / 2, 0));
    const tex = portrait ? codeTexture() : canvasTexture(256, 160, (x, W, H) => {
      x.fillStyle = '#0f1420'; x.fillRect(0, 0, W, H);
      x.strokeStyle = '#ff3fb0'; x.lineWidth = 3; x.beginPath(); [20, 60, 45, 90, 80, 120, 105, 140].forEach((v, i) => { const px = 14 + i * 32, py = H - 14 - v * 0.8; i ? x.lineTo(px, py) : x.moveTo(px, py); }); x.stroke();
      x.fillStyle = '#36e2ff'; [40, 70, 55, 95].forEach((v, i) => x.fillRect(150 + i * 24, H - 14 - v * 0.6, 14, v * 0.6));
      x.fillStyle = '#9aa4b5'; for (let i = 0; i < 3; i++) x.fillRect(14, 12 + i * 12, 70 - i * 15, 5);
    });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.45, roughness: 0.4 }));
    scr.position.set(0, 0, 0.017); mon.add(scr);
    mon.position.set(-0.2 + side * 0.7, 1.43, -0.12); mon.rotation.y = -side * 0.45; desk.add(mon);
  };
  sideScreen(-1, true); sideScreen(1, false);
  // a proper gaming mouse on a plain light-grey pad
  desk.add(box(0.46, 0.006, 0.36, mat('#b9bcc2', { rough: 1 }), 0.55, 0.98, 0.12));
  // his Logitech G300s (no logo drawn): small symmetric matte-black shell, two main buttons with a narrow extra button
  // along each outer edge, a black wheel with two buttons behind it, and the G300s's lit strips along both sides
  const mouse = new THREE.Group(), mBody = mat('#18191d', { rough: 0.55 }), mKey = mat('#24262c', { rough: 0.4 });
  const mLight = glow('#3fa9ff', 1.6);
  mouse.add(box(0.06, 0.016, 0.115, mBody, 0, 0, 0));
  const hump = mesh(new THREE.SphereGeometry(0.05, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mBody); hump.scale.set(0.6, 0.5, 1.1); hump.position.set(0, 0.016, 0.012); mouse.add(hump); // low palm rest
  for (const sx of [-1, 1]) {
    const btn = box(0.022, 0.007, 0.05, mKey, sx * 0.0135, 0.018, -0.033); btn.rotation.x = -0.14; mouse.add(btn); // main button
    const edge = box(0.007, 0.007, 0.042, mKey, sx * 0.0285, 0.016, -0.03); edge.rotation.x = -0.14; mouse.add(edge); // extra button on the edge
    const strip = box(0.004, 0.006, 0.07, mLight, sx * 0.031, 0.012, 0.012); mouse.add(strip); // lit side strip
  }
  const wheel = cyl(0.008, 0.008, 0.007, mat('#0e0f12', { rough: 0.6 }), 10, 0, 0.022, -0.035); wheel.rotation.z = Math.PI / 2; mouse.add(wheel);
  for (const dz of [-0.008, 0.002]) mouse.add(box(0.006, 0.005, 0.007, mKey, 0, 0.028, dz)); // buttons behind the wheel
  mouse.scale.setScalar(1.6); mouse.position.set(0.55, 1.01, 0.12); mouse.rotation.y = -0.15; desk.add(mouse);
  desk.position.set(4.4, 0, -3.7); g.add(desk);
  // a pair of dumbbells under the desk
  for (const [dx, dz, ry] of [[-0.45, -0.1, 0.15], [-0.2, 0.08, -0.2]]) {
    const db = new THREE.Group(); const iron = mat('#2a2b2f', { rough: 0.5, metal: 0.4 });
    const bar = cyl(0.018, 0.018, 0.26, mat('#9aa0a6', { metal: 0.8, rough: 0.3 }), 8); bar.rotation.z = Math.PI / 2; bar.position.set(0, 0, 0); db.add(bar);
    for (const sx of [-1, 1]) { const pl = cyl(0.065, 0.065, 0.06, iron, 6); pl.rotation.z = Math.PI / 2; pl.position.set(sx * 0.1, 0, 0); db.add(pl); }
    db.position.set(4.4 + dx, 0.065, -3.7 + dz); db.rotation.y = ry; g.add(db);
  }
  // his gaming chair (GTPLAYER, white): racing-style white PU seat and high back with black side bolsters,
  // black head and lumbar pillows, padded armrests, a retracted footrest and a wide five-star base on casters
  const chair = new THREE.Group();
  // colours as on his chair: black shell, dark-grey centre panels, white side panels and pillows with black bands, chrome base
  const cWhite = mat('#ecebe6', { rough: 0.45 }), cBlack = mat('#1b1b20', { rough: 0.55 }), cGrey = mat('#3b3c42', { rough: 0.55 });
  const cChrome = mat('#c4c8cf', { metal: 0.35, rough: 0.3 }); // light silver: there's no reflection map for true chrome
  chair.add(box(0.54, 0.1, 0.54, cBlack, 0, 0.48, 0)); // seat
  chair.add(box(0.2, 0.012, 0.5, cGrey, 0, 0.58, 0)); // seat centre panel
  for (const sx of [-1, 1]) chair.add(box(0.1, 0.1, 0.54, cWhite, sx * 0.25, 0.5, 0)); // white side bolsters
  chair.add(box(0.44, 0.06, 0.16, cBlack, 0, 0.38, -0.3)); // footrest, tucked under the front edge
  const back = new THREE.Group(); back.position.set(0, 0.56, 0.27); back.rotation.x = 0.16; chair.add(back); // reclined slightly, away from the desk
  back.add(box(0.5, 0.92, 0.09, cBlack, 0, 0, 0));
  back.add(box(0.24, 0.8, 0.01, cGrey, 0, 0.05, -0.05)); // centre panel
  for (const sx of [-1, 1]) { back.add(box(0.09, 0.78, 0.13, cWhite, sx * 0.27, 0.04, 0)); back.add(box(0.02, 0.78, 0.135, cBlack, sx * 0.315, 0.04, 0)); } // white wings, black piping
  back.add(box(0.36, 0.26, 0.09, cBlack, 0, 0.9, 0)); // headrest section
  back.add(box(0.28, 0.13, 0.07, cWhite, 0, 0.98, -0.07)); back.add(box(0.12, 0.135, 0.072, cBlack, 0, 0.978, -0.07)); // head pillow
  back.add(box(0.36, 0.14, 0.07, cWhite, 0, 0.22, -0.07)); back.add(box(0.14, 0.145, 0.072, cBlack, 0, 0.218, -0.07)); // lumbar cushion
  for (const sx of [-1, 1]) { chair.add(box(0.05, 0.22, 0.05, cBlack, sx * 0.34, 0.5, 0.06)); chair.add(box(0.09, 0.04, 0.3, cBlack, sx * 0.34, 0.72, 0.02)); } // armrests
  chair.add(cyl(0.04, 0.04, 0.36, cChrome, 8, 0, 0.1, 0)); // gas lift
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; const leg = box(0.42, 0.05, 0.06, cChrome, Math.cos(a) * 0.21, 0.07, Math.sin(a) * 0.21); leg.rotation.y = -a; chair.add(leg);
    const wheel = cyl(0.04, 0.04, 0.035, cBlack, 8, Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4); wheel.rotation.x = Math.PI / 2; wheel.position.y = 0.04; chair.add(wheel);
    for (const s of [-1, 1]) { const rim = cyl(0.026, 0.026, 0.004, cWhite, 8, Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4 + s * 0.019); rim.rotation.x = Math.PI / 2; rim.position.y = 0.04; chair.add(rim); } } // white wheel rims
  chair.position.set(4.3, 0, -2.75); chair.rotation.y = 0.3; g.add(chair);

  // me: on my knees on the floor beside the kid, joining in with the toy car
  const me = person({ shirt: '#4d6382', pants: '#3a3f4b', hairStyle: 'swept', glasses: true, hair: '#0f0d0c', skin: '#b07a52' });
  kneeling(me, { pants: '#3a3f4b' }); me.position.set(2.2, 0, -1.0); me.rotation.y = -0.4; g.add(me);

  // TV unit, left tower: one bookcase. Books (his technical ones, Harry Potter, the kid's) plus a globe and two small Dubai landmarks
  const SW = 1.3, SH = 3.2, SD = 0.42, levels = [0.06, 0.6, 1.14, 1.68, 2.22, 2.76];
  const kidCols = ['#ff6b6b', '#ffd93d', '#6bcB77', '#4d96ff', '#ff9f45', '#c77dff', '#2ec4b6', '#f15bb5', '#fee440', '#00bbf9'];
  const kidBook = () => ({ h: rr(0.2, 0.36), w: rr(0.03, 0.07), c: kidCols[Math.floor(rand() * kidCols.length)] });
  const hp = ['#7a1f1f', '#1f3b7a', '#2e5e2e', '#5a2a6e', '#1d1d3a', '#3f2a1a', '#8a6a1a'];
  const tech = ['#e8e3d6', '#2c5d8a', '#b7472a', '#3b3b3b', '#d9a441', '#486b3e'];
  const bookcase = () => {
    const c = new THREE.Group();
    c.add(box(SW, SH, 0.04, darkWood, 0, 0, -SD / 2));
    for (const x of [-SW / 2, SW / 2]) c.add(box(0.05, SH, SD, darkWood, x, 0, 0));
    for (const y of [...levels, SH]) c.add(box(SW, 0.05, SD, woodM, 0, y - 0.05, 0));
    return c;
  };
  // a row of books along one shelf from x0 to x1 (bookcase coordinates); returns where it stopped
  const row = (c, lvl, pick, x0, x1) => { let x = x0; while (true) { const b = pick(); if (x + b.w > x1) break; c.add(box(b.w, b.h, b.d ?? 0.28, mat(b.c, { rough: 0.85 }), x + b.w / 2, levels[lvl], 0.02)); x += b.w + 0.006; } return x; };
  const L0 = -SW / 2 + 0.05, L1 = SW / 2 - 0.04;
  // closed cupboards on the top and bottom shelves: plain light-grey push-to-open doors, no handles
  const doorM = mat('#d9dad6', { rough: 0.6 });
  const doors = (c, lvl) => { const y0 = levels[lvl] - 0.03, y1 = (lvl + 1 < levels.length ? levels[lvl + 1] : SH) - 0.07; for (const sx of [-1, 1]) c.add(box(SW / 2 - 0.045, y1 - y0, 0.02, doorM, sx * (SW / 4 - 0.005), y0, SD / 2 + 0.005)); };
  // show pieces
  const rubik = (s) => {
    const m = new THREE.Group(), cc = ['#f6cf1d', '#1e9b57', '#d63a2f', '#2b6fd6', '#f08a24', '#f4f4ef'], k = s / 3;
    m.add(box(s, s, s, mat('#111'), 0, 0, 0));
    const faces = [[[0, s / 2 + 0.001, 0], [-Math.PI / 2, 0, 0], 0], [[0, s / 2, s / 2 + 0.001], [0, 0, 0], 2], [[s / 2 + 0.001, s / 2, 0], [0, Math.PI / 2, 0], 1]];
    for (const [p, r, ci] of faces) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const st = new THREE.Mesh(new THREE.PlaneGeometry(k * 0.86, k * 0.86), mat(cc[(ci + (i * 3 + j + 9) % 4 === 0 ? 3 : 0) % 6], { rough: 0.4 }));
      st.rotation.set(...r); st.position.set(p[0], p[1], p[2]);
      if (ci === 0) { st.position.x += i * k; st.position.z += j * k; } else if (ci === 2) { st.position.x += i * k; st.position.y += j * k; } else { st.position.z += i * k; st.position.y += j * k; }
      m.add(st);
    }
    return m;
  };
  const elephant = (s, m) => {
    const e = new THREE.Group();
    const body = mesh(new THREE.SphereGeometry(0.06, 12, 10), m); body.scale.set(1.35, 1, 0.95); body.position.y = 0.075; e.add(body);
    const head = mesh(new THREE.SphereGeometry(0.038, 10, 8), m); head.position.set(0.075, 0.105, 0); e.add(head);
    for (const sz of [-1, 1]) { const ear = mesh(new THREE.CircleGeometry(0.035, 10), m); ear.position.set(0.068, 0.105, sz * 0.03); ear.rotation.y = sz * 0.6 + Math.PI / 2; e.add(ear); }
    const trunk = mesh(new THREE.TorusGeometry(0.035, 0.011, 6, 10, Math.PI * 0.9), m); trunk.position.set(0.11, 0.075, 0); trunk.rotation.z = -Math.PI * 0.55; e.add(trunk);
    for (const [lx, lz] of [[-0.045, -0.03], [-0.045, 0.03], [0.045, -0.03], [0.045, 0.03]]) e.add(cyl(0.014, 0.014, 0.05, m, 6, lx, 0, lz));
    e.scale.setScalar(s); return e;
  };
  const left = bookcase();
  doors(left, 5); doors(left, 0);
  // a Rubik's cube and the elephant family (three, biggest leading)
  const cube = rubik(0.11); cube.position.set(-0.42, levels[4] + 0.055, 0.04); cube.rotation.y = 0.5; left.add(cube);
  const ivoryish = mat('#8a6a4a', { rough: 0.5 });
  [[1, 0.18], [0.75, -0.02], [0.52, -0.18]].forEach(([s, ex]) => { const el = elephant(s, ivoryish); el.position.set(ex + 0.12, levels[4], 0.02); left.add(el); });
  // the keepsakes: a globe, the Burj Khalifa and the Burj Al Arab, each well inside its shelf
  const globe = new THREE.Group();
  globe.add(cyl(0.08, 0.1, 0.03, darkWood, 10)); globe.add(cyl(0.012, 0.012, 0.1, mat('#b08d57', { metal: 0.6 }), 6));
  const earth = mesh(new THREE.SphereGeometry(0.15, 18, 12), mat('#2f6fa8', { rough: 0.5 })); earth.position.y = 0.27; globe.add(earth);
  for (let i = 0; i < 5; i++) { const land = mesh(new THREE.SphereGeometry(0.155, 8, 6, rr(0, 6), rr(0.5, 1.1), rr(0.6, 1.6), rr(0.4, 0.8)), mat('#6b9a4a', { rough: 0.6 })); land.position.y = 0.27; globe.add(land); }
  const ring = mesh(new THREE.TorusGeometry(0.17, 0.008, 4, 24, Math.PI), mat('#b08d57', { metal: 0.6 })); ring.position.y = 0.27; ring.rotation.set(0, 0, 0.41); globe.add(ring);
  globe.position.set(-0.36, levels[3], 0.02); left.add(globe); globe.userData.spin = earth;
  const khalifa = new THREE.Group(); let ky = 0, kr = 0.055;
  for (let i = 0; i < 6; i++) { const kh = 0.06 - i * 0.004; const cc = new THREE.Mesh(new THREE.CylinderGeometry(kr * 0.82, kr, kh, 6), mat('#c3cad4', { metal: 0.7, rough: 0.3 })); cc.position.y = ky + kh / 2; khalifa.add(cc); ky += kh; kr *= 0.8; }
  const kspire = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.12, 5), mat('#c3cad4', { metal: 0.7, rough: 0.3 })); kspire.position.y = ky + 0.06; khalifa.add(kspire);
  khalifa.add(cyl(0.08, 0.08, 0.015, darkWood, 10, 0, -0.015, 0));
  khalifa.position.set(0.04, levels[3] + 0.015, 0.02); left.add(khalifa);
  const sailShape = new THREE.Shape(); sailShape.moveTo(0, 0); sailShape.quadraticCurveTo(0.2, 0.12, 0.05, 0.38); sailShape.lineTo(0, 0.38); sailShape.lineTo(0, 0);
  const sail = mesh(new THREE.ExtrudeGeometry(sailShape, { depth: 0.07, bevelEnabled: false }), mat('#e9edf2', { rough: 0.35 })); sail.position.set(0, 0, -0.035);
  const arab = new THREE.Group(); arab.add(sail); arab.add(box(0.025, 0.4, 0.025, mat('#c3cad4', { metal: 0.6 }), 0, 0, 0));
  arab.add(cyl(0.045, 0.045, 0.01, mat('#c3cad4'), 10, 0.09, 0.3, 0)); arab.add(cyl(0.07, 0.07, 0.015, darkWood, 10, 0.03, -0.015, 0));
  arab.position.set(0.36, levels[3] + 0.015, 0.02); left.add(arab);
  // his books: technical ones and the Harry Potter set; below them the kid's books and a basket; a trailing plant on top
  let hpi = 0; const x = row(left, 2, () => ({ h: rr(0.33, 0.42), w: rr(0.06, 0.1), c: tech[Math.floor(rand() * tech.length)], d: 0.3 }), L0, L0 + 0.62);
  row(left, 2, () => ({ h: 0.34, w: 0.05 + (hpi % 7) * 0.006, c: hp[hpi++ % 7] }), x + 0.02, L1);
  const basket = new THREE.Group(); basket.add(box(0.44, 0.22, 0.3, mat('#b98c5a', { rough: 1 }), 0, 0, 0));
  for (let i = 0; i < 6; i++) basket.add(box(0.03, rr(0.12, 0.2), 0.22, mat(kidCols[i]), -0.16 + i * 0.065, 0.1, 0));
  basket.position.set(L1 - 0.26, levels[1], 0.02); left.add(basket);
  row(left, 1, kidBook, L0, L1 - 0.52);
  const trail = new THREE.Group(); trail.add(cyl(0.12, 0.1, 0.18, mat('#e9e2d2'), 10));
  for (let i = 0; i < 7; i++) { const lf = mesh(new THREE.SphereGeometry(rr(0.06, 0.1), 6, 5), mat('#4f8a4a')); lf.position.set(rr(-0.18, 0.18), 0.18 - i * 0.07, rr(-0.05, 0.12)); trail.add(lf); }
  trail.position.set(0.3, SH, 0.05); left.add(trail);
  const shelf = left;
  shelf.position.set(-2.0 - SW / 2, 0, wz + 0.38); g.add(shelf); // left tower of the TV unit
  // TV unit: low cabinet across, the TV in the middle, a bridge shelf above, a narrower kids'-book tower on the right
  const tvX = -0.7, tvW = 2.6, unitZ = wz + 0.38;
  g.add(box(tvW, 0.5, 0.45, woodM, tvX, 0, unitZ)); g.add(box(tvW, 0.04, 0.47, darkWood, tvX, 0.5, unitZ));
  for (const dx of [-0.65, 0.65]) g.add(box(1.2, 0.36, 0.01, darkWood, tvX + dx, 0.07, unitZ + 0.23));
  g.add(box(tvW, 0.05, SD, woodM, tvX, levels[5] - 0.05, unitZ)); g.add(box(tvW, 0.05, SD, woodM, tvX, SH - 0.05, unitZ)); // flush with the side cases' boards
  g.add(box(tvW, SH - 0.5, 0.04, darkWood, tvX, 0.5, wz + 0.17));
  { const y0 = levels[5] - 0.03, y1 = SH - 0.07; for (const sx of [-1, 1]) g.add(box(tvW / 2 - 0.045, y1 - y0, 0.02, doorM, tvX + sx * (tvW / 4 - 0.005), y0, unitZ + SD / 2 + 0.005)); } // closed, like the side towers' top cupboards
  const tv = new THREE.Group();
  tv.add(box(2.1, 1.22, 0.06, mat('#0e0f12', { rough: 0.3, metal: 0.3 }), 0, 0, 0));
  const tvScr = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.12), new THREE.MeshStandardMaterial({ color: '#050507', roughness: 0.15, metalness: 0.4 })); // switched off
  tvScr.position.set(0, 0.61, 0.031); tv.add(tvScr);
  tv.position.set(tvX, 1.0, wz + 0.25); g.add(tv);
  // on the cabinet: a small keyboard (piano) in the middle and a couple of plants at each end
  const piano = new THREE.Group(); piano.add(box(0.8, 0.06, 0.2, mat('#1b1c20', { rough: 0.4 }), 0, 0, 0));
  for (let i = 0; i < 25; i++) piano.add(box(0.026, 0.012, 0.09, mat('#f4f2ec'), -0.336 + i * 0.028, 0.06, 0.045));
  for (let i = 0; i < 24; i++) if ([0, 1, 3, 4, 5].includes(i % 7)) piano.add(box(0.016, 0.014, 0.055, mat('#111'), -0.322 + i * 0.028, 0.07, 0.025));
  piano.add(box(0.2, 0.004, 0.04, new THREE.MeshStandardMaterial({ color: '#0d2a33', emissive: '#2fd3c4', emissiveIntensity: 0.4 }), -0.2, 0.06, -0.06)); // tiny display
  piano.position.set(tvX, 0.54, unitZ + 0.08); g.add(piano);
  const deskPlant = (x, z, s, c) => { const p = new THREE.Group(); p.add(cyl(0.07 * s, 0.055 * s, 0.13 * s, mat(c), 10));
    for (let i = 0; i < 6; i++) { const lf = mesh(new THREE.IcosahedronGeometry(rr(0.05, 0.08) * s, 0), mat(['#4f8a4a', '#6b9a5a', '#3f7a45'][i % 3])); lf.position.set(rr(-0.06, 0.06) * s, (0.16 + rr(0, 0.12)) * s, rr(-0.05, 0.05) * s); p.add(lf); }
    p.position.set(x, 0.54, z); g.add(p); };
  for (const sx of [-1, 1]) { deskPlant(tvX + sx * 1.15, unitZ + 0.05, 1, '#e9e2d2'); deskPlant(tvX + sx * 0.92, unitZ + 0.1, 0.75, '#b5643c'); }
  const rt = bookcase();
  doors(rt, 5); doors(rt, 0);
  // show pieces: a small framed picture, a ceramic vase, a little brass elephant
  const frame = new THREE.Group(); frame.add(box(0.26, 0.2, 0.02, mat('#2b2b2e'), 0, 0, 0));
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.15), new THREE.MeshStandardMaterial({ map: canvasTexture(64, 48, (x, W2, H2) => { const gr = x.createLinearGradient(0, 0, 0, H2); gr.addColorStop(0, '#f3b27a'); gr.addColorStop(1, '#6a4a7a'); x.fillStyle = gr; x.fillRect(0, 0, W2, H2); x.fillStyle = '#2f3a52'; x.fillRect(0, H2 * 0.7, W2, H2 * 0.3); }), roughness: 0.6 }));
  pic.position.set(0, 0.1, 0.011); frame.add(pic); frame.position.set(-0.36, levels[4], -0.06); frame.rotation.x = -0.12; rt.add(frame);
  const vase = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.05, 0], [0.075, 0.08], [0.05, 0.2], [0.035, 0.26], [0.045, 0.3]].map(([a, b]) => new THREE.Vector2(a, b)), 16), mat('#2f6f7a', { rough: 0.3 }));
  vase.position.set(0.05, levels[4], 0.02); rt.add(vase);
  const brassEl = elephant(0.8, mat('#b8964f', { metal: 0.8, rough: 0.3 })); brassEl.position.set(0.38, levels[4], 0.02); brassEl.rotation.y = Math.PI; rt.add(brassEl);
  for (const l of [3, 1]) row(rt, l, kidBook, L0, L1);
  const lx = row(rt, 2, () => ({ h: 0.3, w: 0.045, c: rand() < 0.5 ? '#1f1f24' : '#4a4f57' }), L0, L1 - 0.3); // Lee Child
  const lean = box(0.05, 0.4, 0.28, mat('#e85d75'), lx + 0.12, levels[2], 0.02); lean.rotation.z = -0.35; rt.add(lean);
  rt.position.set(tvX + tvW / 2 + SW / 2, 0, unitZ); g.add(rt);
  const art = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.82), new THREE.MeshStandardMaterial({ map: drawingTexture(), roughness: 0.9 }));
  art.position.set(-W / 2 + 0.17, 2.2, 1.2); art.rotation.y = Math.PI / 2; g.add(art);
  // front door: lever handle with a keyhole plate below it, and a peephole at eye level
  const doorX = -W / 2 + 0.21, brass = mat('#b8a06a', { metal: 0.8, rough: 0.3 });
  g.add(box(0.06, 2.4, 1.1, mat('#8a6a4c'), -W / 2 + 0.18, 0, 3.2));
  for (const [dy, dz, h, d] of [[0.25, 3.2, 0.7, 0.8], [1.25, 3.2, 0.85, 0.8]]) g.add(box(0.012, h, d, mat('#7a5c40'), doorX, dy, dz)); // panels
  g.add(box(0.02, 0.26, 0.07, brass, doorX + 0.01, 0.88, 2.78)); // backplate
  const lever = box(0.04, 0.035, 0.16, brass, doorX + 0.05, 1.04, 2.84); g.add(lever);
  const spindle = cyl(0.012, 0.012, 0.05, brass, 6, doorX + 0.03, 1.02, 2.78); spindle.rotation.z = Math.PI / 2; g.add(spindle);
  g.add(box(0.005, 0.035, 0.012, mat('#141414'), doorX + 0.021, 0.93, 2.78)); // keyhole
  const peep = cyl(0.02, 0.02, 0.03, brass, 10, doorX + 0.01, 1.58, 3.2); peep.rotation.z = Math.PI / 2; g.add(peep);
  const lens = cyl(0.009, 0.009, 0.032, mat('#1a1d24', { metal: 0.5, rough: 0.2 }), 8, doorX + 0.012, 1.58, 3.2); lens.rotation.z = Math.PI / 2; g.add(lens);

  // two floor puzzles in the open space beside the kid and the sofa: the brachiosaurus done, the kid's foam world map nearly there (Africa still to go)
  const dinoPz = floorPuzzle('dino', { w: 1.1 }); dinoPz.position.set(3.4, 0, 1.95); dinoPz.rotation.y = -0.15; g.add(dinoPz);
  const mapPz = photoPuzzle('/img/world-map-puzzle.jpg', { w: 1.35, loose: [[0.82, -0.2, 0.4, '#f2c230', 0.07], [0.9, 0.12, 1.3, '#e8417a', 0.05], [0.74, 0.34, 2.2, '#5cc6e8', 0.06]] });
  mapPz.position.set(2.75, 0, 0.35); mapPz.rotation.y = 0.2; g.add(mapPz);
  const pzBox = box(0.5, 0.08, 0.38, mat('#d32f2f', { rough: 0.8 }), 2.3, 0, 1.55); pzBox.rotation.y = 0.5; g.add(pzBox);

  // floor lamp and a plant
  const lampG = new THREE.Group();
  lampG.add(cyl(0.18, 0.22, 0.05, mat('#2a2a2a'), 10)); lampG.add(cyl(0.025, 0.025, 2.3, mat('#2a2a2a'), 6));
  const shade = mesh(new THREE.CylinderGeometry(0.22, 0.38, 0.4, 14, 1, true), new THREE.MeshStandardMaterial({ color: '#f3e3c3', emissive: '#ffcf8f', emissiveIntensity: 0.6, side: THREE.DoubleSide, roughness: 0.9 }));
  shade.position.y = 2.4; lampG.add(shade);
  lampG.position.set(-3.2, 0, 1.6); g.add(lampG);
  const lampLight = new THREE.PointLight('#ffb877', 14, 14, 1.5); lampLight.position.set(-3.2, 2.3, 1.6); g.add(lampLight);
  const deskLight = new THREE.PointLight('#ffd9a8', 3, 6, 1.6); deskLight.position.set(4.2, 2.2, -3.2); g.add(deskLight);
  const plant = new THREE.Group(); plant.add(cyl(0.25, 0.2, 0.45, mat('#c9b8a0'), 10)); const leaves = roundTree(0.55, 0.35, '#4f7d46'); leaves.position.y = 0.4; plant.add(leaves);
  plant.position.set(5.3, 0, 1.3); g.add(plant); // inside the right wall
  const potPlant = (x, z, s, kind) => {
    const p = new THREE.Group(); p.add(cyl(0.22 * s, 0.17 * s, 0.4 * s, mat(['#c9b8a0', '#5a5f66', '#b96f4a'][kind % 3]), 10));
    if (kind === 0) { for (let i = 0; i < 7; i++) { const l = box(0.06 * s, 1.0 * s * rr(0.7, 1.1), 0.02 * s, mat('#3f7a3f'), 0, 0.35 * s, 0); l.rotation.set(rr(-0.35, 0.35), i * 0.9, rr(-0.35, 0.35)); p.add(l); } } // snake plant
    else if (kind === 1) { p.add(cyl(0.02 * s, 0.03 * s, 0.9 * s, mat('#5a4030'), 5, 0, 0.35 * s, 0)); for (let i = 0; i < 6; i++) { const l = mesh(new THREE.SphereGeometry(0.2 * s, 6, 4), mat('#2f6b3a')); l.scale.set(1, 0.35, 0.6); l.position.set(rr(-0.25, 0.25) * s, (0.9 + rr(0, 0.6)) * s, rr(-0.25, 0.25) * s); l.rotation.y = rr(0, 3); p.add(l); } } // rubber plant
    else { const lv = roundTree(0.4 * s, 0.25 * s, '#4f7d46'); lv.position.y = 0.3 * s; p.add(lv); }
    p.position.set(x, 0, z); g.add(p); return p;
  };
  potPlant(-5.3, 0.6, 1, 0); potPlant(-3.6, 2.4, 0.8, 2); potPlant(5.8, -4.1, 1.3, 1); potPlant(2.4, -3.95, 1.1, 1); potPlant(-3.8, -3.95, 1.1, 1); // behind the desk chair; left of the left bookcase
  potPlant(-7.7, -4.0, 1, 0); potPlant(-7.7, -0.4, 0.9, 2); potPlant(-6.6, -4.1, 1.2, 1); // on the balcony
  const succ = new THREE.Group(); succ.add(cyl(0.06, 0.05, 0.08, mat('#e9e2d2'), 8)); const sl = mesh(new THREE.IcosahedronGeometry(0.07, 0), mat('#6b9a5a')); sl.position.y = 0.11; succ.add(sl);
  succ.position.set(5.3, 0.98, -3.55); g.add(succ);

  return {
    group: g,
    atmos: { top: '#141a3a', mid: '#4e3e6e', bottom: '#c9785a', fog: '#2c2542', fogDensity: 0.009, hemi: ['#8fa0d8', '#3a2a24', 0.45], key: ['#a9b8ff', 0.7, [-12, 22, -40]], bloom: [0.45, 0.5, 0.92], exposure: 1.0, stars: true },
    camera: { pos: [8.2, 5.4, 10.5], target: [-0.2, 1.6, -1.6], azimuth: [-0.15, 1.45] },
    title: ['Life', 'Home · Dubai', 'Father · Husband · Engineer'],
    update(t) {
      kbRainbow.offset.x = -t * 0.12; kbMat.emissiveIntensity = 0.3 + 0.08 * Math.sin(t * 2.2); // the flowing RGB backlight
      for (const c of traffic) { const d = c.userData.drive; c.position.z = d.zc - d.L / 2 + ((d.off + t * d.speed * d.dir) % d.L + d.L) % d.L; }
      animatePerson(me, t);
      { const [m0, m1] = me.userData.arms; m0.rotation.set(-0.35, 0, 0.12); m1.rotation.set(-0.85, 0, -0.1); me.userData.head.rotation.set(0.38, -0.15 + Math.sin(t * 0.3) * 0.08, 0); } // reaching towards the car, eyes on the game
      animatePerson(wife, t); animatePerson(kid, t * 1.4);
      for (const a of wife.userData.arms) a.rotation.x = -1.15; wife.userData.arms[0].rotation.z = 0.3; wife.userData.arms[1].rotation.z = -0.3;
      wife.userData.head.rotation.set(0.32, Math.sin(t * 0.2) * 0.05, 0); // reading
      const push = Math.sin(t * 1.3); const [ka0, ka1] = kid.userData.arms; ka0.rotation.set(-0.5, 0, 0.1); ka1.rotation.set(-0.35 - push * 0.25, 0, 0.75); kid.userData.head.rotation.set(0.3, 0.55, 0); // eyes on the car at his side
      toy.position.set(1.73 + push * 0.08 * Math.sin(-0.9), 0.03, 0.01 + push * 0.08 * Math.cos(-0.9));
      globe.userData.spin.rotation.y = t * 0.15;
    },
  };
}

function orangeTree(x, z, s = 1) {
  const t = roundTree(1.3 * s, 1.1 * s, '#2f5d2c');
  const om = mat('#ff8a1e', { rough: 0.5 });
  const c = t.userData.canopy;
  for (let i = 0; i < 14; i++) {
    const o = mesh(new THREE.SphereGeometry(0.13 * s, 6, 5), om);
    const th = rand() * Math.PI * 2, ph = rr(0.3, 1.6);
    o.position.set(Math.cos(th) * Math.sin(ph) * 1.25 * s, c.position.y + Math.cos(ph) * 1.05 * s, Math.sin(th) * Math.sin(ph) * 1.25 * s);
    t.add(o);
  }
  t.position.set(x, 0, z);
  return t;
}

function intzeTank() {
  // the civil-engineering classic: column frame, cylindrical shell, conical + domed bottom, domed roof
  const g = new THREE.Group();
  const conc = mat('#bdb5a6');
  const H = 9;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.add(cyl(0.22, 0.25, H, conc, 6, Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6));
  }
  for (const y of [3, 6]) { const ring = mesh(new THREE.TorusGeometry(2.6, 0.14, 4, 16), conc); ring.rotation.x = Math.PI / 2; ring.position.y = y; g.add(ring); }
  const cone = mesh(new THREE.CylinderGeometry(3.6, 2.6, 1.6, 16), conc); cone.position.y = H + 0.8; g.add(cone);
  const shell = mesh(new THREE.CylinderGeometry(3.6, 3.6, 3.4, 16), mat('#cfc7b8')); shell.position.y = H + 1.6 + 1.7; g.add(shell);
  const roof = mesh(new THREE.SphereGeometry(3.7, 16, 6, 0, Math.PI * 2, 0, Math.PI * 0.32), conc); roof.position.y = H + 4.6; g.add(roof);
  const band = mesh(new THREE.CylinderGeometry(3.62, 3.62, 0.5, 16), mat('#2f6db0')); band.position.y = H + 2.6; g.add(band);
  return g;
}

function vnit() {
  const g = new THREE.Group();
  g.add(ground(220, '#8c6a42', { bump: 0.5 }));
  const lawn = box(40, 0.06, 14, mat('#5d7a35'), 0, 0, 2); g.add(lawn);

  // red-brick main building: arcade of arches + central clock tower
  const brick = mat('#a54e36'), trim = mat('#e2d3b6'), dark = mat('#3a1d16');
  const main = new THREE.Group();
  main.add(box(30, 6.5, 6, brick, 0, 0, -8));
  main.add(box(30.6, 0.5, 6.6, trim, 0, 6.5, -8));
  for (let i = -6; i <= 6; i++) {
    if (Math.abs(i) < 1) continue;
    main.add(box(1.3, 2.4, 0.12, dark, i * 2.15, 0.2, -4.95));
    const arch = mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.12, 10, 1, false, 0, Math.PI), dark); arch.rotation.x = Math.PI / 2; arch.rotation.z = Math.PI / 2; arch.rotation.y = 0;
    arch.position.set(i * 2.15, 2.6, -4.95); arch.rotation.set(Math.PI / 2, 0, Math.PI / 2 * 0); main.add(arch);
    main.add(box(1, 1.4, 0.12, glow('#ffcf8a', 0.9), i * 2.15, 3.8, -4.95));
  }
  main.add(box(5, 14, 5, brick, 0, 0, -7.5));
  main.add(box(5.6, 0.5, 5.6, trim, 0, 14, -7.5));
  const dome = mesh(new THREE.SphereGeometry(2.4, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), trim); dome.position.set(0, 14.5, -7.5); main.add(dome);
  // tower clock: a cream dial with hour marks and two hands (reads about ten past four, the golden hour)
  const dialTex = canvasTexture(256, 256, (x, W) => {
    const c = W / 2; x.fillStyle = '#f4ead2'; x.beginPath(); x.arc(c, c, c - 4, 0, 7); x.fill();
    x.strokeStyle = '#3a1d16'; x.lineWidth = 8; x.beginPath(); x.arc(c, c, c - 8, 0, 7); x.stroke();
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, r0 = i % 3 ? c - 30 : c - 44; x.lineWidth = i % 3 ? 5 : 10; x.beginPath(); x.moveTo(c + Math.sin(a) * r0, c - Math.cos(a) * r0); x.lineTo(c + Math.sin(a) * (c - 16), c - Math.cos(a) * (c - 16)); x.stroke(); }
    x.lineCap = 'round';
    const hand = (a, len, wd) => { x.lineWidth = wd; x.beginPath(); x.moveTo(c, c); x.lineTo(c + Math.sin(a) * len, c - Math.cos(a) * len); x.stroke(); };
    hand(((4 + 10 / 60) / 12) * Math.PI * 2, c * 0.5, 12); hand((10 / 60) * Math.PI * 2, c * 0.78, 7);
    x.fillStyle = '#3a1d16'; x.beginPath(); x.arc(c, c, 10, 0, 7); x.fill();
  });
  const clock = new THREE.Mesh(new THREE.CircleGeometry(1.2, 32), new THREE.MeshStandardMaterial({ map: dialTex, roughness: 0.6 }));
  clock.position.set(0, 11.6, -4.97); main.add(clock);
  const bezelRing = mesh(new THREE.TorusGeometry(1.22, 0.08, 6, 32), trim); bezelRing.position.set(0, 11.6, -4.96); main.add(bezelRing);
  main.add(box(2.2, 3.2, 0.1, glow('#ffcf8a', 0.7), 0, 0, -4.98));
  g.add(main);

  const gateSign = sign('VNIT NAGPUR · 2010–2014', { w: 9, h: 1.1, bg: 'rgba(58,29,22,.92)', fg: '#ffd9a0', font: '800 70px "Inter Variable", Inter, system-ui, sans-serif' });
  gateSign.position.set(0, 4.6, 7); g.add(gateSign);
  g.add(box(0.5, 4.5, 0.5, trim, -4.7, 0, 7)); g.add(box(0.5, 4.5, 0.5, trim, 4.7, 0, 7));

  const tank = intzeTank(); tank.position.set(21.5, 0, -3); g.add(tank); // kept clear of the main building
  const tankSign = postSign('Intze tank · civil engineering days', { x: 17.5, z: 2.5, ry: -0.35, w: 4.4 }); g.add(tankSign);

  // the entrance: a paved drive from the main gate up to the building, the tricolour on a circle in front, a retired MiG-21 on a plinth beside it
  const paveM = mat('#cbbfa8', { rough: 1 }), kerbM = mat('#e2d3b6');
  g.add(box(4, 0.08, 18, paveM, 0, 0, 3.5)); // gate (z 12.5) to the steps (z -5)
  for (const sx of [-2.1, 2.1]) g.add(box(0.2, 0.14, 18, kerbM, sx, 0, 3.5));
  g.add(box(6, 0.35, 1.2, trim, 0, 0, -4.4)); // front steps
  const circle = mesh(new THREE.CylinderGeometry(2.4, 2.5, 0.25, 28), mat('#5d7a35')); circle.position.set(0, 0.12, 1.5); g.add(circle);
  const circleKerb = mesh(new THREE.TorusGeometry(2.45, 0.12, 6, 28), kerbM); circleKerb.rotation.x = Math.PI / 2; circleKerb.position.set(0, 0.25, 1.5); g.add(circleKerb);
  g.add(cyl(0.07, 0.09, 8.5, mat('#d9d9d9', { metal: 0.6, rough: 0.3 }), 8, 0, 0.25, 1.5));
  const flagTex = canvasTexture(300, 200, (x, W, H) => {
    x.fillStyle = '#FF9933'; x.fillRect(0, 0, W, H / 3); x.fillStyle = '#FFFFFF'; x.fillRect(0, H / 3, W, H / 3); x.fillStyle = '#138808'; x.fillRect(0, (2 * H) / 3, W, H / 3);
    const cx = W / 2, cy = H / 2, r = H / 6 - 3; x.strokeStyle = '#000080'; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke();
    x.lineWidth = 1.5; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); x.stroke(); }
    x.fillStyle = '#000080'; x.beginPath(); x.arc(cx, cy, 3, 0, 7); x.fill();
  });
  const flagGeo = new THREE.PlaneGeometry(2.4, 1.6, 16, 4);
  const flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ map: flagTex, emissive: '#ffffff', emissiveMap: flagTex, emissiveIntensity: 0.35, side: THREE.DoubleSide, roughness: 0.8 }));
  flag.position.set(1.25, 7.9, 1.5); g.add(flag);
  const flagBase = flagGeo.attributes.position.array.slice();
  // MiG-21 on a plinth: needle nose with the intake cone, delta wings, swept fin, in silver-grey with roundels
  const mig = new THREE.Group(), skin = mat('#b4bcc2', { metal: 0.3, rough: 0.5 }), migDark = mat('#4a5056', { metal: 0.4 });
  const fus = mesh(new THREE.CylinderGeometry(0.42, 0.36, 6.4, 14), skin); fus.rotation.z = Math.PI / 2; mig.add(fus);
  const nose = mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.5, 14, 1, true), skin); nose.rotation.z = Math.PI / 2; nose.position.x = 3.45; mig.add(nose);
  const cone = mesh(new THREE.ConeGeometry(0.22, 0.9, 12), migDark); cone.rotation.z = -Math.PI / 2; cone.position.x = 3.95; mig.add(cone);
  const canopy = mesh(new THREE.SphereGeometry(0.32, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#2c3a4a', { metal: 0.6, rough: 0.2 })); canopy.scale.set(2.2, 0.9, 0.9); canopy.position.set(1.9, 0.32, 0); mig.add(canopy);
  const delta = new THREE.Shape(); delta.moveTo(1.0, 0); delta.lineTo(-2.2, 2.6); delta.lineTo(-2.8, 2.6); delta.lineTo(-2.6, 0); delta.lineTo(-2.8, -2.6); delta.lineTo(-2.2, -2.6); delta.lineTo(1.0, 0);
  const wing = mesh(new THREE.ExtrudeGeometry(delta, { depth: 0.07, bevelEnabled: false }), skin); wing.rotation.x = Math.PI / 2; wing.position.y = -0.05; mig.add(wing);
  const fin = new THREE.Shape(); fin.moveTo(-1.6, 0); fin.lineTo(-3.1, 1.7); fin.lineTo(-3.5, 1.7); fin.lineTo(-3.3, 0); fin.lineTo(-1.6, 0);
  const finM = mesh(new THREE.ExtrudeGeometry(fin, { depth: 0.07, bevelEnabled: false }), skin); finM.position.set(0, 0.3, -0.035); mig.add(finM);
  const tailplane = new THREE.Shape(); tailplane.moveTo(-2.4, 0); tailplane.lineTo(-3.2, 1.1); tailplane.lineTo(-3.4, 0); tailplane.lineTo(-3.2, -1.1); tailplane.lineTo(-2.4, 0);
  const tp = mesh(new THREE.ExtrudeGeometry(tailplane, { depth: 0.05, bevelEnabled: false }), skin); tp.rotation.x = Math.PI / 2; mig.add(tp);
  const nozzle = mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.3, 14, 1, true), migDark); nozzle.rotation.z = Math.PI / 2; nozzle.position.x = -3.35; mig.add(nozzle);
  for (const sz of [-1, 1]) { // IAF roundels on the wings: saffron, white, green
    [['#FF9933', 0.34], ['#FFFFFF', 0.22], ['#138808', 0.1]].forEach(([c, r], k) => { const d = mesh(new THREE.CircleGeometry(r, 20), mat(c)); d.rotation.x = -Math.PI / 2; d.position.set(-1.6, 0.03 + k * 0.002, sz * 1.5); mig.add(d); });
  }
  mig.position.set(0, 2.1, 0); mig.rotation.z = 0.12; // nose up, as if climbing away
  const plinth = new THREE.Group(); plinth.add(box(2.2, 0.5, 1.6, trim, 0, 0, 0)); plinth.add(box(0.5, 1.7, 0.5, mat('#8a8f94', { metal: 0.4 }), 0, 0.5, 0)); plinth.add(mig);
  plinth.position.set(-7.4, 0, -1.6); plinth.rotation.y = Math.PI - 0.35; g.add(plinth); // left of the building, nose pointing left

  // notice board: where the results went up, and the analyser I built to read them
  const nb = new THREE.Group();
  nb.add(box(0.12, 1.6, 0.12, mat('#4b3621'), -1.3, 0, 0)); nb.add(box(0.12, 1.6, 0.12, mat('#4b3621'), 1.3, 0, 0));
  nb.add(box(3, 1.6, 0.1, mat('#7a5230'), 0, 1.1, 0));
  for (let i = 0; i < 7; i++) nb.add(box(0.55, 0.42, 0.02, mat(i === 3 ? '#ffe08a' : '#f3efe6'), -1.1 + (i % 4) * 0.72, 1.35 + (i > 3 ? -0.55 : 0) + 0.25, 0.07));
  const nbHead = sign('Results → my results analyser', { w: 3.2, h: 0.5, bg: 'rgba(20,16,12,.9)', fg: '#ffffff', font: '700 64px "Inter Variable", Inter, system-ui, sans-serif' }); nbHead.position.set(0, 2.98, 0.06); nb.add(nbHead);
  nb.position.set(4.6, 0, 8.4); nb.rotation.y = -0.3; g.add(nb);

  for (const [x, z, s] of [[19.5, 9.5, 1], [-15, -3, 1.2], [16, 9, 0.9], [-13, 9, 0.8], [26, 3, 1.1], [-19, 2, 1]]) g.add(orangeTree(x, z, s));
  const banyan = new THREE.Group();
  banyan.add(cyl(0.7, 1, 3.5, mat('#5a4030'), 7));
  for (let i = 0; i < 6; i++) { const c = mesh(new THREE.IcosahedronGeometry(rr(2, 3), 0), mat('#3b6a34')); c.position.set(rr(-3, 3), rr(4.2, 5.8), rr(-2, 2)); banyan.add(c); }
  banyan.position.set(-22, 0, -6); g.add(banyan);

  const student = person({ shirt: '#3d6fb6', pants: '#2b2f3a', mask: 'waist', hairStyle: 'swept', glasses: true, hair: '#0f0d0c', skin: '#b07a52', scale: 0.95 });
  const pack = box(0.45, 0.55, 0.22, mat('#b5552a'), 0, 1.15, -0.28); student.add(pack);
  g.add(student);

  const sun = mesh(new THREE.SphereGeometry(9, 20, 12), new THREE.MeshBasicMaterial({ color: '#f2c27e', fog: false }));
  sun.position.set(-60, 14, -160); g.add(sun);
  const dust = particles('dust', { count: 220, area: [60, 8, 30], center: [0, 0.3, 0], color: '#ffd9a0', size: 0.16 });
  g.add(dust);

  return {
    group: g,
    atmos: { top: '#1a1838', mid: '#8e4c55', bottom: '#e0905e', fog: '#6a4450', fogDensity: 0.011, hemi: ['#f0b088', '#3a2a2a', 0.62], key: ['#ffa868', 1.35, [-40, 12, -30]], bloom: [0.55, 0.6, 0.85], exposure: 1.0, stars: true },
    camera: { pos: [1, 6, 27], target: [0.5, 5.5, -4] }, // centred on the drive: MiG left, tank right
    title: ['Education', 'VNIT · Nagpur', 'B.Tech. Civil Engineering · 2010–14'],
    update(t, dt) {
      const a = t * 0.12;
      student.position.set(Math.sin(a) * 9, 0, 6.2 + Math.cos(a * 2) * 0.5);
      student.rotation.y = Math.cos(a) > 0 ? Math.PI / 2 : -Math.PI / 2;
      animatePerson(student, t, { walk: true });
      dust.userData.update(t, dt);
      const fp = flagGeo.attributes.position; for (let i = 0; i < fp.count; i++) { const x0 = flagBase[i * 3] + 1.2; fp.setZ(i, Math.sin(x0 * 2.6 - t * 3) * 0.12 * x0 / 2.4); } fp.needsUpdate = true;
    },
  };
}

// ---------- EDUCATION: Heriot-Watt (Scottish mist) ----------
function hwu() {
  // night on campus (most of the studying happens after the day job): stone hall with a clock tower, a few lit windows,
  // and him on a bench under a lamp with the laptop open. Above it, the course as a half-filled "loading" ring.
  const g = new THREE.Group();
  g.add(ground(220, '#24301f', { bump: 0.9 }));
  const stone = mat('#6f6a62'), stoneDark = mat('#57534d'), slate = mat('#2a2e36');
  const lit = glow('#ffcf8a', 1.3), dim = mat('#1a1d24', { rough: 0.4, metal: 0.3 });
  const b = new THREE.Group();
  // main hall: plinth, body, cornice, pitched slate roof
  b.add(box(17, 0.6, 6.6, stoneDark, 0, 0, -8));
  b.add(box(16, 7, 6, stone, 0, 0.6, -8));
  b.add(box(16.6, 0.4, 6.4, stoneDark, 0, 7.6, -8));
  const roof = mesh(new THREE.CylinderGeometry(0.01, 4.4, 16, 4, 1), slate); roof.rotation.set(0, 0, Math.PI / 2); roof.scale.set(1, 1, 0.62); roof.position.set(0, 9.4, -8); b.add(roof);
  // two rows of tall windows; at this hour only some are lit
  let k = 0;
  for (const y of [1.6, 4.6]) for (let i = -6; i <= 6; i += 1.5) {
    if (Math.abs(i) < 1) continue;
    const on = [2, 5, 7, 10, 13].includes(k++);
    b.add(box(0.8, 1.9, 0.1, on ? lit : dim, i, y, -4.96));
    b.add(box(1.0, 0.12, 0.2, stoneDark, i, y - 0.1, -4.92)); // sill
  }
  // arched entrance in the middle
  b.add(box(2.2, 3.2, 0.3, stoneDark, 0, 0.6, -4.95));
  const arch = mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.3, 16, 1, false, 0, Math.PI), stoneDark); arch.rotation.set(Math.PI / 2, 0, Math.PI / 2); arch.position.set(0, 3.8, -4.95); b.add(arch);
  b.add(box(1.6, 2.9, 0.12, glow('#ffb860', 0.9), 0, 0.6, -4.8)); // warm light through the door
  // clock tower
  b.add(box(4, 15, 4, stone, -10, 0, -7));
  b.add(box(4.4, 0.4, 4.4, stoneDark, -10, 15, -7));
  const spire = mesh(new THREE.ConeGeometry(3, 5.5, 4), slate); spire.position.set(-10, 18.15, -7); spire.rotation.y = Math.PI / 4; b.add(spire);
  const face = mesh(new THREE.CircleGeometry(1.1, 24), glow('#f2e6c8', 0.9)); face.position.set(-10, 12.4, -4.94); b.add(face);
  for (const [len, ang] of [[0.6, 0.9], [0.85, -0.6]]) { const hp = new THREE.Group(); hp.position.set(-10, 12.4, -4.9); hp.rotation.z = ang; hp.add(box(0.08, len, 0.04, mat('#2a2622'), 0, 0, 0)); b.add(hp); /* bottom-anchored box: pivots at the dial centre */ }
  b.add(box(1.0, 2.0, 0.1, lit, -10, 7.5, -4.96)); // one late light up the tower
  g.add(b);

  for (const [x, z] of [[12, -2], [15, -6], [-17, 0], [18, 3], [-15, -13], [9, -14]]) {
    const pine = new THREE.Group();
    pine.add(cyl(0.18, 0.25, 1.2, mat('#3e2e24'), 6));
    for (let i = 0; i < 3; i++) { const c = mesh(new THREE.ConeGeometry(1.8 - i * 0.45, 2.2, 7), mat('#1e3328')); c.position.y = 1.6 + i * 1.3; pine.add(c); }
    pine.position.set(x, 0, z); g.add(pine);
  }
  const path = box(3, 0.04, 30, mat('#2c2e33', { rough: 0.35, metal: 0.2 }), 0, 0, 8); g.add(path);
  for (const z of [-2, 14]) { const l = lamp(3.2); l.position.set(-2.2, 0, z); g.add(l); }

  // him on a bench under the lamp, laptop open
  const benchLamp = lamp(3.2); benchLamp.position.set(4.1, 0, 2.6); g.add(benchLamp);
  const pool = new THREE.PointLight('#ffcf87', 14, 8, 1.4); pool.position.set(5.7, 2.6, 4.6); g.add(pool);
  const bench = new THREE.Group(), benchWood = mat('#5a4030'), iron = mat('#22252b', { metal: 0.6, rough: 0.4 });
  bench.add(box(1.9, 0.08, 0.5, benchWood, 0, 0.45, 0)); bench.add(box(1.9, 0.45, 0.06, benchWood, 0, 0.58, -0.24));
  for (const x of [-0.85, 0.85]) bench.add(box(0.06, 0.45, 0.5, iron, x, 0, 0));
  bench.position.set(5.6, 0, 3.4); bench.rotation.y = 2.6; g.add(bench);
  const student = person({ shirt: '#4d6382', pants: '#2b2f3a', hairStyle: 'swept', glasses: true, hair: '#0f0d0c', skin: '#b07a52' });
  student.position.set(5.6, 0, 3.4); student.rotation.y = 2.6; seated(student, 0.53, { thigh: 0.5, pants: '#2b2f3a' }); g.add(student);
  // his laptop (dark grey, RGB-backlit keys, as on the desk at home) with an online course open: video, lesson list, progress
  const courseTex = canvasTexture(384, 240, (x, W2, H2) => {
    const blue = '#0056d2';
    x.fillStyle = '#f5f7fa'; x.fillRect(0, 0, W2, H2);
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, W2, 26); x.fillStyle = blue; x.fillRect(10, 8, 46, 10); // top bar
    x.fillStyle = '#c9d2de'; for (const [px, w] of [[250, 34], [292, 34], [334, 40]]) x.fillRect(px, 10, w, 6);
    x.fillStyle = '#ffffff'; x.fillRect(0, 26, 110, H2 - 26); // lesson list
    for (let k = 0; k < 7; k++) { const y = 40 + k * 26; x.fillStyle = k < 4 ? blue : '#c9d2de'; x.beginPath(); x.arc(16, y + 4, 5, 0, 7); x.fill();
      x.fillStyle = k === 4 ? '#1f1f1f' : '#9aa6b5'; x.fillRect(28, y, k === 4 ? 66 : 58, 7); x.fillStyle = '#dde3ea'; x.fillRect(28, y + 11, 40, 4); }
    x.fillStyle = '#e8eefb'; x.fillRect(0, 140, 110, 26); x.fillStyle = blue; x.fillRect(0, 140, 3, 26); // current lesson
    x.fillStyle = '#1b1f2a'; x.fillRect(122, 38, 250, 140); // video
    x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(236, 88); x.lineTo(236, 128); x.lineTo(270, 108); x.closePath(); x.fill();
    x.fillStyle = '#3a4150'; x.fillRect(122, 170, 250, 8); x.fillStyle = blue; x.fillRect(122, 170, 140, 8);
    x.fillStyle = '#1f1f1f'; x.fillRect(122, 190, 170, 9); x.fillStyle = '#9aa6b5'; x.fillRect(122, 206, 230, 5); x.fillRect(122, 216, 200, 5);
    x.fillStyle = blue; x.fillRect(300, 186, 72, 18); x.fillStyle = '#ffffff'; x.fillRect(312, 193, 48, 4); // button
  });
  const lapM = mat('#3a3c42', { metal: 0.4, rough: 0.45 });
  const laptop = new THREE.Group();
  laptop.add(box(0.56, 0.03, 0.38, lapM, 0, 0, 0));
  const hwuRainbow = canvasTexture(256, 4, (x, W2) => { for (let i = 0; i < W2; i++) { x.fillStyle = `hsl(${(i / W2) * 360},85%,45%)`; x.fillRect(i, 0, 1, 4); } });
  hwuRainbow.wrapS = THREE.RepeatWrapping;
  const hwuKbMask = canvasTexture(256, 96, (x, W2, H2) => { x.fillStyle = '#000'; x.fillRect(0, 0, W2, H2); x.fillStyle = '#fff';
    const rows = 5, cols = 14, kw = W2 / cols, kh = H2 / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { if (r === 4 && c > 3 && c < 10) { if (c === 4) x.fillRect(4 * kw + 2, r * kh + 2, 6 * kw - 4, kh - 4); continue; } x.fillRect(c * kw + 2, r * kh + 2, kw - 4, kh - 4); } });
  const hwuKbMat = new THREE.MeshStandardMaterial({ color: '#0b0b0e', emissive: '#ffffff', emissiveMap: hwuRainbow, emissiveIntensity: 0.9, alphaMap: hwuKbMask, transparent: true, roughness: 0.5 });
  const hwuKb = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.17), hwuKbMat); hwuKb.rotation.x = -Math.PI / 2; hwuKb.position.set(0, 0.032, 0.06); laptop.add(hwuKb);
  laptop.add(box(0.16, 0.002, 0.09, mat('#4a4c54', { rough: 0.4 }), 0, 0.031, -0.12)); // touchpad, nearest him
  const lid = new THREE.Group(); lid.position.set(0, 0.03, 0.19); lid.rotation.x = 0.25; // hinge on the far edge, screen towards him
  lid.add(box(0.56, 0.36, 0.018, lapM, 0, 0, 0));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.32), new THREE.MeshBasicMaterial({ map: courseTex, color: '#7d838e' }) /* dimmed so the bloom doesn't wash out the page */); scr.position.set(0, 0.18, -0.011); scr.rotation.y = Math.PI; lid.add(scr);
  laptop.add(lid); laptop.position.set(0, 0.98, 0.34); student.add(laptop);
  const screenGlow = new THREE.PointLight('#cfe0ff', 0.7, 1.4, 2); screenGlow.position.set(0, 1.25, 0.25); student.add(screenGlow); // the screen lighting his face

  // the course as a loading ring: 8 marks, half of them filled
  const ring = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const seg = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.22, 6, 12, Math.PI / 4 - 0.08), i < 4 ? glow('#ffc65c', 2.6) : new THREE.MeshStandardMaterial({ color: '#8a94a6', transparent: true, opacity: 0.85 }));
    seg.rotation.z = Math.PI / 2 - ((i + 1) / 8) * Math.PI * 2 + 0.04; // fills clockwise from twelve o'clock
    ring.add(seg);
  }
  const lbl0 = sign('Loading...', { w: 3.6, h: 0.75, fg: '#ffe2a8', font: '600 70px "JetBrains Mono Variable", "JetBrains Mono", monospace' }); ring.add(lbl0);
  const lbl2 = sign('MSc Computer Science', { w: 5, h: 0.7, fg: '#e6edf5', font: '700 70px "Inter Variable", Inter, system-ui, sans-serif' }); lbl2.position.y = 4.1; ring.add(lbl2);
  for (const l of [lbl0, lbl2]) { l.material.fog = false; l.material.toneMapped = false; }
  ring.position.set(6, 9, -1); g.add(ring);

  return {
    group: g,
    atmos: { top: '#02040b', mid: '#0b1330', bottom: '#1c2948', fog: '#0c1326', fogDensity: 0.012, hemi: ['#5a6a9a', '#121812', 0.55], key: ['#b8c8ff', 0.6, [-20, 30, 10]], bloom: [0.6, 0.55, 0.85], exposure: 1.0, stars: true, moon: true },
    camera: { pos: [12, 4.5, 19], target: [0, 6, -3] },
    title: ['Education', 'Heriot-Watt University', 'MSc Computer Science · 2025 → 2028'],
    update(t) {
      ring.rotation.y = Math.sin(t * 0.4) * 0.35;
      ring.position.y = 9 + Math.sin(t * 0.8) * 0.25;
      animatePerson(student, t);
      hwuRainbow.offset.x = -t * 0.12;
      student.userData.head.rotation.x = 0.35; // eyes on the screen
      for (const a of student.userData.arms) a.rotation.x = -0.75;
    },
  };
}

// ---------- WORK: MySyara garage ----------
function garageScene() {
  const g = new THREE.Group();
  g.add(ground(260, '#2a2b31', { bump: 0.05 }));
  g.add(dubaiSkyline({ z: -140, count: 36, sail: false }));

  const shell = mat('#3a3d47', { rough: 0.6 }), inner = mat('#8f8a84');
  const gar = new THREE.Group();
  const W = 24, D = 10, H = 7.5;
  gar.add(box(W, 0.1, D, mat('#6e6a68', { rough: 0.3 }), 0, 0, -5)); // floor
  gar.add(box(W, H, 0.4, inner, 0, 0, -10)); // back wall
  gar.add(box(0.4, H, D, shell, -W / 2, 0, -5)); gar.add(box(0.4, H, D, shell, W / 2, 0, -5));
  gar.add(box(W + 0.6, 0.6, D + 0.6, shell, 0, H, -5)); // roof
  for (const x of [-W / 2 + 0.4, -4, 4, W / 2 - 0.4]) gar.add(box(0.8, H, 0.8, shell, x, 0, 0)); // piers
  gar.add(box(W + 0.6, 1.4, 0.5, shell, 0, H - 1.4, 0)); // lintel
  gar.add(box(W + 0.6, 0.18, 0.1, glow(MAGENTA, 3), 0, H - 1.0, 0.28)); // brand stripe
  for (const x of [-8, 0, 8]) gar.add(box(5, 0.08, 0.6, glow('#f4f7ff', 1.5), x, H - 0.25, -5)); // ceiling strips
  const fill = new THREE.PointLight('#fff1dc', 60, 30, 1.5); fill.position.set(0, 5.5, -4); gar.add(fill);
  // tool wall
  for (let i = 0; i < 26; i++) gar.add(box(rr(0.15, 0.5), rr(0.3, 1), 0.08, mat(['#d63031', '#2d3436', '#0984e3', '#636e72', '#fdcb6e'][i % 5]), -11 + (i % 13) * 1.7, 2.2 + Math.floor(i / 13) * 1.5, -9.75));
  g.add(gar);

  const logo = sign('MySyara', { w: 9, h: 2, fg: '#ffffff', font: '800 120px "Inter Variable", Inter, system-ui, sans-serif', glowColor: MAGENTA });
  logo.position.set(0, H + 1.8, 0); g.add(logo);
  const logoBack = box(9.6, 2.4, 0.2, mat('#141217'), 0, H + 0.6, -0.2); g.add(logoBack);

  // three bays: lifts going up and down
  const lifts = [];
  [-8, 0, 8].forEach((x, i) => {
    const bay = new THREE.Group();
    for (const s of [-1, 1]) bay.add(box(0.35, 4.2, 0.35, mat('#ffc107', { rough: 0.5 }), s * 1.6, 0, -5));
    const plat = new THREE.Group();
    plat.add(box(3, 0.15, 4.8, mat('#555a66', { metal: 0.6 }), 0, 0, 0));
    const c = car(['#e6e6e6', '#1e88e5', '#c0392b'][i], { lights: i !== 1 }); c.position.y = 0.15; plat.add(c);
    plat.position.set(0, 0, -5);
    bay.add(plat);
    bay.position.x = x;
    gar.add(bay);
    lifts.push({ plat, phase: i * 2.1 });
  });
  const mech = person({ shirt: MAGENTA, pants: '#2b2f3a', hairStyle: 'short' }); mech.position.set(-5.5, 0, -2.5); mech.rotation.y = 0.8; g.add(mech);
  const mech2 = person({ shirt: MAGENTA, pants: '#2b2f3a' }); mech2.position.set(4.2, 0, -6.8); mech2.rotation.y = -0.6; g.add(mech2);
  const cto = person({ shirt: '#3e4a63', pants: '#3a3f4b', hairStyle: 'swept', glasses: true, hair: '#0f0d0c', skin: '#b07a52' }); cto.position.set(11, 0, 3); cto.rotation.y = -0.7; g.add(cto);

  // road and traffic
  const road = box(300, 0.05, 7, mat('#1c1d22'), 0, 0, 7); g.add(road);
  for (let i = -20; i <= 20; i++) g.add(box(1.6, 0.06, 0.18, glow('#d8d8d8', 0.6), i * 5, 0, 7));
  const traffic = [car('#f1c40f'), car('#ecf0f1'), car(MAGENTA)];
  traffic.forEach((c, i) => { c.rotation.y = i % 2 ? -Math.PI / 2 : Math.PI / 2; c.userData.lane = i % 2 ? 5.4 : 8.6; c.userData.off = i * 40; g.add(c); });
  for (const x of [-16, 16]) { const l = lamp(4); l.position.set(x, 0, 3.6); g.add(l); }

  // the AI agent: a drone that sends chat bubbles
  const drone = new THREE.Group();
  drone.add(box(0.9, 0.25, 0.9, mat('#20242e', { metal: 0.5 }), 0, 0, 0));
  const eye = mesh(new THREE.SphereGeometry(0.16, 8, 6), glow('#25d366', 5)); eye.position.set(0, 0.05, 0.48); drone.add(eye);
  const rotors = [];
  for (const [x, z] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) {
    const r = box(0.9, 0.03, 0.1, mat('#cfd3db'), x, 0.25, z); drone.add(r); rotors.push(r);
  }
  g.add(drone);
  const lines = ['Hi! Car wash today?', 'Slot at 4pm booked ✓', 'Diagnosing that noise…', 'Handing you to a human', 'Your car is ready ✓'];
  const bubbles = lines.map((l) => { const b = chatBubble(l); b.visible = false; g.add(b); return b; });

  return {
    group: g,
    atmos: { top: '#03040a', mid: '#121530', bottom: '#40203f', fog: '#17142a', fogDensity: 0.011, hemi: ['#3a4170', '#1a1414', 0.6], key: ['#a8b8ff', 0.7, [-25, 35, 30]], bloom: [1.0, 0.55, 0.7], exposure: 1.05, stars: true },
    camera: { pos: [15, 6, 22], target: [0, 4, -3] },
    title: ['Work', 'MySyara', 'Co-founder & CTO · 2019 → now'],
    update(t, dt) {
      for (const l of lifts) l.plat.position.y = (Math.sin(t * 0.5 + l.phase) * 0.5 + 0.5) * 2.2;
      traffic.forEach((c) => {
        const dir = c.rotation.y > 0 ? 1 : -1;
        const x = ((t * 9 + c.userData.off) % 140) - 70;
        c.position.set(x * dir, 0, c.userData.lane);
      });
      drone.position.set(Math.sin(t * 0.4) * 6, 9.5 + Math.sin(t * 1.3) * 0.3, 3 + Math.cos(t * 0.4) * 1.5);
      drone.rotation.y = Math.sin(t * 0.4) * 0.5;
      rotors.forEach((r, i) => { r.rotation.y = t * 30 * (i % 2 ? 1 : -1); });
      const cycle = 2.6, idx = Math.floor(t / cycle) % bubbles.length, f = (t % cycle) / cycle;
      bubbles.forEach((b, i) => { b.visible = i === idx; });
      const b = bubbles[idx];
      b.position.set(drone.position.x + 2.4, drone.position.y + 0.6 + f * 1.4, drone.position.z);
      b.material.opacity = f < 0.15 ? f / 0.15 : f > 0.85 ? (1 - f) / 0.15 : 1;
      animatePerson(mech, t); animatePerson(mech2, t); animatePerson(cto, t);
    },
  };
}

// ---------- WORK: before MySyara (a street of past workplaces) ----------
function before() {
  // A timeline you walk along: one stop per chapter, each with a small object, ending at the garage.
  const g = new THREE.Group();
  g.add(ground(220, '#2b2233', { bump: 0.2 }));
  const STOPS = [
    { y: '2013', name: 'MkrSqr', note: 'crawlers', color: '#7aa2f7', icon: 'web' },
    { y: '2014', name: 'Mu Sigma', note: 'analytics', color: '#e0af68', icon: 'bars' },
    { y: '2015', name: 'Finomena', note: 'fintech · 5th hire', color: '#9ece6a', icon: 'card' },
    { y: '2017', name: 'Hercules', note: 'ERPNext', color: '#bb9af7', icon: 'gear' },
    { y: '2017', name: 'Tool-Jack', note: 'auto parts', color: '#ff9e64', icon: 'wrench' },
    { y: '2018', name: 'BitAzu', note: 'crypto exchange', color: '#f7c948', icon: 'coin' },
  ];
  const pathPts = STOPS.map((_, i) => new THREE.Vector3(-14 + i * 5, 0, Math.sin(i * 0.9) * 2.2)).concat([new THREE.Vector3(16, 0, 0)]);
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-21, 0, -1), ...pathPts, new THREE.Vector3(22, 0, 0)]);
  // the path itself: flat stones along the curve
  const stoneM = mat('#4a4058', { rough: 1 });
  for (let i = 0; i <= 140; i++) { const p = curve.getPoint(i / 140); const st = box(1.3, 0.06, 1.1, stoneM, p.x, 0.01, p.z); st.rotation.y = rr(-0.2, 0.2); g.add(st); }
  const icon = {
    web(c) { const m = new THREE.Group(); for (let r = 0.15; r <= 0.45; r += 0.15) { const ring = mesh(new THREE.TorusGeometry(r, 0.02, 4, 6), glow(c, 1.1)); m.add(ring); } for (let k = 0; k < 6; k++) { const sp = box(0.02, 0.9, 0.02, glow(c, 1.1), 0, -0.45, 0); sp.rotation.z = k * Math.PI / 3; m.add(sp); } return m; },
    bars(c) { const m = new THREE.Group(); [0.3, 0.55, 0.42, 0.8].forEach((h, k) => m.add(box(0.14, h, 0.14, mat(c), -0.27 + k * 0.18, -0.4, 0))); return m; },
    card(c) { const m = new THREE.Group(); m.add(box(0.8, 0.5, 0.04, mat(c, { rough: 0.4 }), 0, -0.25, 0)); m.add(box(0.8, 0.08, 0.05, mat('#1a1a1a'), 0, 0.02, 0)); return m; },
    gear(c) { const m = new THREE.Group(); const body = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 16), mat(c, { metal: 0.5 })); body.rotation.x = Math.PI / 2; m.add(body); for (let k = 0; k < 8; k++) { const tooth = box(0.12, 0.14, 0.12, mat(c, { metal: 0.5 }), 0, -0.07, 0); tooth.position.set(Math.cos(k * Math.PI / 4) * 0.36, Math.sin(k * Math.PI / 4) * 0.36, 0); m.add(tooth); } return m; },
    wrench(c) { const m = new THREE.Group(); m.add(box(0.12, 0.8, 0.06, mat(c, { metal: 0.6 }), 0, -0.4, 0)); const head = mesh(new THREE.TorusGeometry(0.16, 0.06, 6, 10, Math.PI * 1.5), mat(c, { metal: 0.6 })); head.position.y = 0.5; m.add(head); m.rotation.z = 0.5; return m; },
    coin(c) { const m = new THREE.Group(); const cn = mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.08, 24), mat(c, { metal: 0.8, rough: 0.3 })); cn.rotation.x = Math.PI / 2; m.add(cn); return m; },
  };
  const spinners = [];
  STOPS.forEach((st, i) => {
    const p = pathPts[i];
    const side = i % 2 ? 1 : -1;
    const stop = new THREE.Group();
    stop.add(cyl(0.55, 0.65, 0.9, mat('#3a3346'), 10));
    stop.add(cyl(0.6, 0.6, 0.06, glow(st.color, 0.9), 10, 0, 0.9, 0));
    const ic = icon[st.icon](st.color); ic.position.y = 2.2; ic.scale.setScalar(1.7); stop.add(ic); spinners.push(ic);
    const label = sign(`${st.y} · ${st.name}`, { w: 3.9, h: 0.75, bg: 'rgba(14,12,22,.85)', fg: st.color, font: '700 54px "Inter Variable", Inter, system-ui, sans-serif' });
    label.position.y = 3.95; stop.add(label);
    const sub = sign(st.note, { w: 3.3, h: 0.5, fg: '#d9d2e6', font: '500 40px "Inter Variable", Inter, system-ui, sans-serif' }); sub.position.y = 3.4; stop.add(sub);
    stop.position.set(p.x, 0, p.z + side * 1.9); g.add(stop);
    const lp = lamp(2.6); lp.position.set(p.x + 1.2, 0, p.z - side * 1.6); g.add(lp);
  });
  // the destination: a glimpse of the garage, glowing magenta
  const gate = new THREE.Group();
  gate.add(box(6, 3.2, 4, mat('#23212b'), 0, 0, 0)); gate.add(box(4.2, 2.4, 0.05, glow('#ffe1f1', 0.6), 0, 0, 2.02));
  gate.add(box(6.2, 0.12, 4.2, glow(MAGENTA, 1.4), 0, 3.2, 0));
  const gs = sign('2019 → MySyara', { w: 4.4, h: 0.8, fg: '#ffd1ef', font: '800 80px "Inter Variable", Inter, system-ui, sans-serif', glowColor: MAGENTA }); gs.position.set(0, 4.6, 2.1); gate.add(gs);
  gate.position.set(20, 0, -1.5); gate.rotation.y = -Math.PI / 2 + 0.25; g.add(gate);
  const walker = person({ shirt: '#3e4a63', hairStyle: 'swept', glasses: true, hair: '#0f0d0c', skin: '#b07a52' }); g.add(walker);
  const dust = particles('dust', { count: 120, area: [60, 6, 20], center: [2, 0.4, 0], color: '#ffc6a0', size: 0.14 }); g.add(dust);
  const camPos = new THREE.Vector3(2.5, 17, 41);
  g.updateMatrixWorld(true);
  g.children.forEach((c) => { if (c.isGroup && c.children.some((k) => k.geometry?.type === 'PlaneGeometry')) c.children.forEach((k) => { if (k.geometry?.type === 'PlaneGeometry' && k.material?.map) k.lookAt(camPos.x, c.position.y + k.position.y, camPos.z); }); });
  const tmp = new THREE.Vector3();
  return {
    group: g,
    atmos: { top: '#1a1838', mid: '#5b4170', bottom: '#d47f5a', fog: '#4e3d5a', fogDensity: 0.007, hemi: ['#e2b8d6', '#4a3a3a', 1.05], key: ['#ffb38a', 1.6, [30, 18, 40]], bloom: [0.5, 0.45, 0.9], exposure: 1.0, stars: true },
    camera: { pos: camPos.toArray(), target: [2.5, 2, -1] },
    title: ['Work', 'Before MySyara', '2013 – 2019'],
    update(t, dt) {
      const u = (t * 0.018) % 1;
      curve.getPoint(u, walker.position); curve.getTangent(u, tmp);
      walker.rotation.y = Math.atan2(tmp.x, tmp.z);
      animatePerson(walker, t, { walk: true });
      spinners.forEach((s, k) => { s.rotation.y = t * 0.6 + k; });
      dust.userData.update(t, dt);
    },
  };
}

// ---------- WORK: Alpha Intelligence observatory ----------
function alpha() {
  const g = new THREE.Group();
  const hill = mesh(new THREE.CylinderGeometry(6.5, 18, 6, 24, 3), mat('#1c2233'), { cast: false }); hill.position.y = 0.8; g.add(hill); // flat top at y 3.8, where the observatory stands
  g.add(ground(240, '#121726', { bump: 0.6, y: -2 }));
  const obs = new THREE.Group();
  obs.add(cyl(3, 3.2, 3.2, mat('#d9dde6'), 16));
  const dome = mesh(new THREE.SphereGeometry(3.1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('#c7ccd8', { metal: 0.6, rough: 0.35 })); dome.position.y = 3.2; obs.add(dome);
  const slit = box(1, 3.1, 0.2, glow('#9fc4ff', 0.7), 0, 3.4, 2.75); slit.rotation.x = -0.5; obs.add(slit);
  const scope = cyl(0.35, 0.45, 4, mat('#2b2f3a', { metal: 0.7 }), 10); scope.position.set(0, 5.4, 2.2); scope.rotation.x = 0.9; obs.add(scope);
  obs.add(box(1.2, 2, 0.1, glow('#ffd59a', 0.6), 0, 0, 3.15));
  obs.position.y = 3.8; g.add(obs);
  const me = person({ shirt: '#3e4a63', hairStyle: 'swept', glasses: true, hair: '#0f0d0c', skin: '#b07a52' }); me.position.set(3.2, 3.8, 3.6); me.userData.baseY = 3.8; me.rotation.y = 0.5; g.add(me); // baseY: animatePerson resets y every frame
  const doorGlow = new THREE.PointLight('#ffd59a', 9, 7, 1.5); doorGlow.position.set(1.8, 5.6, 5.2); g.add(doorGlow); // warm spill from the open door, so I'm visible

  // floating candlestick chart; a slice of it struck out
  const chart = new THREE.Group();
  let price = 0;
  for (let i = 0; i < 28; i++) {
    const d = (Math.sin(i * 0.7) + rr(-0.8, 0.9)) * 0.6;
    const up = d >= 0;
    const h = Math.max(0.25, Math.abs(d));
    const c = box(0.35, h, 0.35, glow(up ? '#2ee59d' : '#ff4d6d', 2.4), i * 0.6 - 8.1, price + (up ? 0 : -h), 0);
    chart.add(c);
    chart.add(box(0.05, h + 0.8, 0.05, glow(up ? '#2ee59d' : '#ff4d6d', 1.2), i * 0.6 - 8.1, price + (up ? 0 : -h) - 0.4, 0));
    price += up ? h : -h;
  }
  const strike = sign('wound down · lessons kept', { w: 7.5, h: 1.1, fg: '#ffd08a', font: '800 70px "Inter Variable", Inter, system-ui, sans-serif', glowColor: '#ffb454' });
  strike.position.set(3.5, 3.6, 0.3); chart.add(strike);
  chart.position.set(0, 13, -6); g.add(chart);
  const yrs = sign('2020–21 · 2026', { w: 4, h: 0.8, fg: '#cfe1ff', font: '700 70px "JetBrains Mono Variable", "JetBrains Mono", monospace' }); yrs.position.set(-5.5, 18, -6); g.add(yrs);

  const flies = particles('fireflies', { count: 60, area: [30, 6, 20], center: [0, 2, 0], color: '#9fc4ff', size: 0.2 }); g.add(flies);
  return {
    group: g,
    atmos: { top: '#010208', mid: '#0a0f2c', bottom: '#1c1d3f', fog: '#0b0e20', fogDensity: 0.006, hemi: ['#2a3566', '#0a0a12', 0.5], key: ['#9fb4ff', 0.9, [-20, 30, 20]], bloom: [0.8, 0.5, 0.78], exposure: 1.0, stars: true, moon: true },
    camera: { pos: [11, 9.5, 22], target: [0, 8, -2] },
    title: ['Work', 'Alpha Intelligence', 'Part-time CTO · 2020–21, 2026'],
    update(t, dt) {
      chart.position.y = 13 + Math.sin(t * 0.6) * 0.3;
      chart.rotation.y = Math.sin(t * 0.25) * 0.15;
      dome.rotation.y = t * 0.1;
      flies.userData.update(t, dt);
      animatePerson(me, t);
    },
  };
}

// ---------- SIDE PROJECTS: the farm at sunrise ----------

function farm() {
  // Side projects: each one is its own object on a stone plinth in a dusk meadow (the fireflies live here now).
  const g = new THREE.Group();
  g.add(ground(220, '#4d6b3a', { bump: 0.35 }));
  for (let i = 0; i < 26; i++) { const tr = roundTree(rr(1.1, 2), rr(1, 1.8), ['#3d6b35', '#4a7a3e', '#2f5a2c'][i % 3]); const a = rr(0, Math.PI * 2), r = rr(22, 40); tr.position.set(Math.cos(a) * r, 0, Math.sin(a) * r - 6); g.add(tr); }
  const plinthM = mat('#8a8578', { rough: 0.95 });
  const PROJECTS = [
    { name: 'Copper', note: 'local-first finance app', x: -8.6, z: 2, make: () => { const m = new THREE.Group(); const coin = mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.16, 32), mat('#c8733f', { metal: 0.85, rough: 0.3 })); coin.rotation.x = Math.PI / 2; m.add(coin); const rim = mesh(new THREE.TorusGeometry(0.9, 0.05, 6, 32), mat('#e0925a', { metal: 0.9, rough: 0.25 })); m.add(rim); const c = mesh(new THREE.TorusGeometry(0.42, 0.09, 6, 20, Math.PI * 1.5), mat('#e9a56f', { metal: 0.9, rough: 0.25 })); c.rotation.z = Math.PI * 0.25; c.position.z = 0.1; m.add(c); return m; }, spin: true },
    { name: 'Agent Session Board', note: 'triage for AI coding sessions', x: -4.4, z: -1.5, make: () => { const m = new THREE.Group(); m.add(box(2.2, 1.4, 0.08, mat('#1d2030'), 0, -0.7, 0)); const cols = ['#7aa2f7', '#e0af68', '#9ece6a']; m.userData.cards = []; cols.forEach((c, k) => { for (let j = 0; j < 3 - (k === 2 ? 1 : 0); j++) { const card = box(0.55, 0.26, 0.04, glow(c, 0.7), -0.7 + k * 0.7, 0.3 - j * 0.36 - 0.13, 0.06); m.add(card); m.userData.cards.push(card); } }); return m; } },
    { name: 'Local voice dictation', note: 'offline dictation + meeting notes', x: 0, z: -2.8, make: () => { const m = new THREE.Group(); const head = mesh(new THREE.CapsuleGeometry(0.28, 0.4, 4, 12), mat('#c9ccd4', { metal: 0.7, rough: 0.35 })); head.position.y = 0.35; m.add(head); m.add(cyl(0.04, 0.04, 0.6, mat('#555'), 6, 0, -0.35, 0)); m.userData.rings = []; for (let k = 0; k < 3; k++) { const ring = mesh(new THREE.TorusGeometry(0.5 + k * 0.25, 0.015, 4, 28), new THREE.MeshBasicMaterial({ color: '#7dcfff', transparent: true, opacity: 0.5 })); ring.position.y = 0.35; m.add(ring); m.userData.rings.push(ring); } return m; } },
    { name: "Rubik's cube guides", note: '3×3 beginner · 2×2 last layer', x: 4.6, z: -1.5, make: () => { const m = new THREE.Group(); const cols = ['#f6cf1d', '#1e9b57', '#d63a2f', '#2b6fd6', '#f08a24', '#f4f4ef']; const body = new THREE.Group(); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const c = box(0.3, 0.3, 0.3, mat('#111'), i * 0.32, j * 0.32 - 0.15, k * 0.32); body.add(c); const faces = [[i === 1, [0.16, 0, 0], [0, Math.PI / 2, 0], 2], [i === -1, [-0.16, 0, 0], [0, -Math.PI / 2, 0], 4], [j === 1, [0, 0.16, 0], [-Math.PI / 2, 0, 0], 0], [j === -1, [0, -0.16, 0], [Math.PI / 2, 0, 0], 5], [k === 1, [0, 0, 0.16], [0, 0, 0], 1], [k === -1, [0, 0, -0.16], [0, Math.PI, 0], 3]]; for (const [on, p, r, ci] of faces) if (on) { const st = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), mat(cols[ci], { rough: 0.4 })); st.position.set(i * 0.32 + p[0], j * 0.32 + p[1], k * 0.32 + p[2]); st.rotation.set(...r); body.add(st); } } body.rotation.set(0.5, 0.6, 0); m.add(body); return m; }, spin: true },
    { name: 'Open source', note: 'miscellaneous contributions', x: 9.2, z: 2, make: () => { const m = new THREE.Group(); [[0, 0, '#9ece6a'], [0.55, 0.25, '#7aa2f7'], [-0.45, 0.35, '#bb9af7']].forEach(([gx, gy, c], k) => { const gr = mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 12), mat(c, { metal: 0.4 })); gr.rotation.x = Math.PI / 2; gr.position.set(gx, gy, 0); m.add(gr); for (let j = 0; j < 8; j++) { const tooth = box(0.1, 0.12, 0.12, mat(c, { metal: 0.4 }), 0, -0.06, 0); tooth.position.set(gx + Math.cos(j * Math.PI / 4) * 0.38, gy + Math.sin(j * Math.PI / 4) * 0.38, 0); m.add(tooth); } }); return m; }, spin: true },
  ];
  const objs = [];
  PROJECTS.forEach((p) => {
    const st = new THREE.Group();
    st.add(box(1.8, 1.1, 1.8, plinthM, 0, 0, 0)); st.add(box(2, 0.12, 2, mat('#9b968a'), 0, 1.1, 0));
    const o = p.make(); o.position.y = 2.4; st.add(o); objs.push([o, p]);
    const label = sign(p.name, { w: 3, h: 0.5, bg: 'rgba(16,20,14,.85)', fg: '#f3e7c9', font: '700 56px "Inter Variable", Inter, system-ui, sans-serif' }); label.position.y = 3.95; st.add(label);
    const sub = sign(p.note, { w: 3, h: 0.36, fg: '#dfe8d0', font: '500 40px "Inter Variable", Inter, system-ui, sans-serif' }); sub.position.y = 3.55; st.add(sub);
    st.position.set(p.x, 0, p.z); g.add(st);
  });
  // half-baked stuff lying around: no labels, just the clutter of unfinished ideas
  const wip = new THREE.Group();
  const crate = (x, z, r, open) => { const c = new THREE.Group(); const wood = mat('#8a6a45'); c.add(box(1.1, 0.06, 1.1, wood, 0, 0, 0)); for (const [w, d, px, pz] of [[1.1, 0.06, 0, 0.52], [1.1, 0.06, 0, -0.52], [0.06, 1.1, 0.52, 0], [0.06, 1.1, -0.52, 0]]) c.add(box(w, 0.7, d, wood, px, 0, pz)); if (open) { const lid = box(1.1, 0.06, 1.1, wood, 0.3, 0.75, 0.4); lid.rotation.set(0.4, 0, -0.5); c.add(lid); } else c.add(box(1.1, 0.06, 1.1, wood, 0, 0.7, 0)); c.position.set(x, 0, z); c.rotation.y = r; wip.add(c); };
  crate(-12.6, -6, 0.4, true); crate(6.6, -7.8, -0.3, false); crate(7.5, -7, 0.9, true); // in the gaps behind the plinths
  // a half-assembled wireframe cube
  const frameM = mat('#c7cbd3', { metal: 0.6, rough: 0.35 });
  const fr = new THREE.Group(); const e = 1.2, h = e / 2;
  [[0, -h, -h, 'x'], [0, h, -h, 'x'], [0, -h, h, 'x'], [-h, -h, 0, 'z'], [h, -h, 0, 'z'], [-h, 0, -h, 'y'], [h, 0, -h, 'y'], [-h, 0, h, 'y']].forEach(([x, y, z, ax]) => fr.add(box(ax === 'x' ? e : 0.05, ax === 'y' ? e : 0.05, ax === 'z' ? e : 0.05, frameM, x, y - (ax === 'y' ? h : 0), z)));
  const loose = box(0.05, 0.05, e, frameM, 1.4, 0.03, 0.5); loose.rotation.y = 0.6; fr.add(loose);
  fr.position.set(-6.6, h + 0.03, -7.4); fr.rotation.y = 0.5; wip.add(fr);
  // something under a tarp
  const tarp = mesh(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat('#4f6a8a', { rough: 0.9 })); tarp.scale.set(1.4, 0.8, 1); tarp.position.set(2.3, 0, -8); wip.add(tarp);
  // a pile of parts and a dropped spanner
  ['#b5492f', '#d9a441', '#4a7ab5', '#6b6f78'].forEach((c, i) => { const p = box(rr(0.2, 0.45), rr(0.12, 0.3), rr(0.2, 0.45), mat(c), 6.6 + rr(-0.5, 0.5), 0.1, -4.6 + rr(-0.5, 0.5)); p.rotation.y = rr(0, 3); wip.add(p); });
  const gear = mesh(new THREE.TorusGeometry(0.22, 0.07, 6, 10), mat('#8a8f98', { metal: 0.7 })); gear.rotation.x = Math.PI / 2; gear.position.set(-3.6, 0.07, 1.8); wip.add(gear);
  const spanner = box(0.9, 0.04, 0.1, mat('#9aa0a8', { metal: 0.7 }), 1.8, 0.03, 4.4); spanner.rotation.y = 0.7; wip.add(spanner);
  // an empty plinth still waiting for its project
  const empty = new THREE.Group(); empty.add(box(1.8, 0.7, 1.8, plinthM, 0, 0, 0)); for (let i = 0; i < 3; i++) { const blk = box(0.6, 0.35, 0.6, plinthM, -0.5 + i * 0.6, 0.7, 0.2); blk.rotation.y = rr(-0.2, 0.2); if (i !== 1) empty.add(blk); }
  empty.position.set(-10.8, 0, -2.2); empty.rotation.y = 0.3; wip.add(empty);
  g.add(wip);
  const me = person({ shirt: '#3d6b4a', hairStyle: 'swept', glasses: true, hair: '#0f0d0c', skin: '#b07a52' }); me.position.set(2.4, 0, 4.4); me.rotation.y = -0.3; g.add(me);
  const motes = particles('fireflies', { count: 120, area: [40, 5, 24], center: [0, 0.6, 0], color: '#ffe8a8', size: 0.12 }); g.add(motes);
  const camPos = new THREE.Vector3(-0.5, 10, 28);
  g.children.forEach((c) => c.children?.forEach((k) => { if (k.geometry?.type === 'PlaneGeometry' && k.material?.map) k.lookAt(camPos.x, c.position.y + k.position.y, camPos.z); }));
  return {
    group: g,
    atmos: { top: '#161d3c', mid: '#6e5068', bottom: '#d08a62', fog: '#5e4a58', fogDensity: 0.008, hemi: ['#f0c8a8', '#2f4226', 0.8], key: ['#ffb27a', 1.15, [30, 12, -25]], bloom: [0.45, 0.55, 0.9], exposure: 1.0, stars: true },
    camera: { pos: camPos.toArray(), target: [-1, 2, -1.5] },
    title: ['Side projects', 'The meadow', 'Things I build for myself'],
    update(t, dt) {
      objs.forEach(([o, p], k) => {
        o.position.y = 2.4 + Math.sin(t * 1.2 + k) * 0.08;
        if (p.spin) o.rotation.y = t * 0.5;
        o.userData.cards?.forEach((c, j) => { c.position.y = c.userData.y0 ??= c.position.y; c.position.y = c.userData.y0 + Math.sin(t * 1.5 + j) * 0.02; });
        o.userData.rings?.forEach((r, j) => { const ph = (t * 0.6 + j / 3) % 1; r.scale.setScalar(0.6 + ph * 0.9); r.material.opacity = 0.55 * (1 - ph); });
      });
      me.rotation.y = Math.sin(t * 0.25) * 0.8; animatePerson(me, t);
      motes.userData.update(t, dt);
    },
  };
}

// ---------- !mmorta!: the gaming den ----------
// ---------- den posters: original typographic designs with a simple drawn motif ----------
const POSTERS = [
  // TV series on the left of the board, movies on the right
  { t: 'HOUSE M.D.', y: '2004', r: 10, bg: '#0f2a3a', fg: '#e8f1f5', m: 'cane' },
  { t: 'DEXTER', y: '2006', r: 10, bg: '#f2efe9', fg: '#8a0f12', m: 'drop' },
  { t: 'FRIENDS', y: '1994', r: 10, bg: '#5b2a86', fg: '#ffffff', m: 'couch', frame: '#f2c230', dots: ['#e8453c', '#f2c230', '#3b82d6', '#e8453c', '#f2c230', '#3b82d6'] },
  { t: 'THE BIG BANG\nTHEORY', y: '2007', r: 9, bg: '#13233f', fg: '#f4f1e8', m: 'atom' },
  { t: 'HARRY POTTER', y: '2001', r: 10, bg: '#2a1a3e', fg: '#e8c66a', m: 'specs' },
  { t: 'PIRATES OF THE\nCARIBBEAN', y: '2003', r: 10, bg: '#0e2230', fg: '#d9c79a', m: 'ship' },
  { t: 'THE DARK KNIGHT', y: '2008', r: 10, bg: '#0c0f16', fg: '#cfd6e4', m: 'city' },
  { t: 'TWILIGHT', y: '2008', r: 10, bg: '#121a1f', fg: '#e9e4dc', m: 'forest' },
];
function posterTexture({ t, y, r, bg, fg, m, frame, dots }) {
  return canvasTexture(240, 330, (x, W, H) => {
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    x.strokeStyle = fg; x.fillStyle = fg; x.lineWidth = 6; x.lineCap = 'round'; x.lineJoin = 'round';
    x.save(); x.translate(W / 2, 125); MOTIF[m](x, fg, bg); x.restore();
    x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
    const lines = t.split('\n'), widest = () => Math.max(...lines.map((l) => x.measureText(l).width)); // long titles go on two lines
    let size = 34; x.font = `800 ${size}px "Inter Variable", Inter, system-ui, sans-serif`;
    while (widest() > W - 24 && size > 16) { size -= 2; x.font = `800 ${size}px "Inter Variable", Inter, system-ui, sans-serif`; }
    if (dots) { // letters with a coloured dot between each, like the show's logo
      const gap = 12, ws = [...t].map((ch) => x.measureText(ch).width), tot = ws.reduce((a, b) => a + b, 0) + gap * (t.length - 1);
      let px = W / 2 - tot / 2; x.textAlign = 'left';
      [...t].forEach((ch, i) => { x.fillStyle = fg; x.fillText(ch, px, 252); px += ws[i];
        if (i < t.length - 1) { x.fillStyle = dots[i % dots.length]; x.beginPath(); x.arc(px + gap / 2, 252, 3.5, 0, 7); x.fill(); px += gap; } });
      x.textAlign = 'center'; x.fillStyle = fg;
    } else lines.forEach((l, li) => x.fillText(l, W / 2, 252 + (li - (lines.length - 1) / 2) * size * 1.05));
    x.font = '600 18px "JetBrains Mono Variable", "JetBrains Mono", monospace'; x.globalAlpha = 0.8; x.fillText(`${y}  ·  ★ ${r}/10`, W / 2, 290); x.globalAlpha = 1;
    x.lineWidth = frame ? 7 : 3; if (frame) x.strokeStyle = frame; x.strokeRect(8, 8, W - 16, H - 16);
  });
}
const MOTIF = {
  atom(x, fg) { // three electron orbits around a nucleus
    x.lineWidth = 5; for (const r of [0, Math.PI / 3, -Math.PI / 3]) { x.save(); x.rotate(r); x.beginPath(); x.ellipse(0, 0, 88, 30, 0, 0, 7); x.stroke(); x.restore(); }
    x.fillStyle = '#f2b134'; x.beginPath(); x.arc(0, 0, 14, 0, 7); x.fill();
    x.fillStyle = fg; for (const [ex, ey] of [[88, 0], [-44, 76], [-44, -76]]) { x.beginPath(); x.arc(ex, ey, 7, 0, 7); x.fill(); }
  },
  specs(x, fg) { // round glasses with a lightning bolt above them
    x.lineWidth = 7; for (const cx of [-38, 38]) { x.beginPath(); x.arc(cx, 20, 30, 0, 7); x.stroke(); }
    x.beginPath(); x.moveTo(-8, 18); x.quadraticCurveTo(0, 8, 8, 18); x.stroke(); // bridge
    x.beginPath(); x.moveTo(-68, 14); x.lineTo(-96, 6); x.moveTo(68, 14); x.lineTo(96, 6); x.stroke(); // arms
    x.beginPath(); x.moveTo(6, -98); x.lineTo(-14, -60); x.lineTo(2, -60); x.lineTo(-10, -28); x.lineTo(20, -70); x.lineTo(4, -70); x.lineTo(16, -98); x.closePath(); x.fill();
  },
  ship(x, fg, bg) { // a three-masted ship under a moon, on rolling waves
    x.beginPath(); x.arc(58, -78, 20, 0, 7); x.fill(); x.fillStyle = bg; x.beginPath(); x.arc(66, -84, 18, 0, 7); x.fill(); x.fillStyle = fg; // crescent
    x.beginPath(); x.moveTo(-70, 30); x.lineTo(66, 30); x.lineTo(48, 56); x.lineTo(-54, 56); x.closePath(); x.fill(); // hull
    x.lineWidth = 4; for (const [mx, h] of [[-36, 92], [4, 112], [40, 84]]) { x.beginPath(); x.moveTo(mx, 30); x.lineTo(mx, 30 - h); x.stroke();
      for (const [sy, sw] of [[30 - h + 12, 22], [30 - h + 40, 28], [30 - h + 70, 32]]) if (sy < 22) { x.beginPath(); x.moveTo(mx - sw, sy); x.quadraticCurveTo(mx, sy + 10, mx + sw, sy); x.lineTo(mx + sw - 3, sy + 22); x.quadraticCurveTo(mx, sy + 30, mx - sw + 3, sy + 22); x.closePath(); x.globalAlpha = 0.85; x.fill(); x.globalAlpha = 1; } }
    x.lineWidth = 4; for (const wy of [66, 82]) { x.beginPath(); for (let k = -110; k <= 110; k += 22) x.quadraticCurveTo(k + 11, wy - 8, k + 22, wy); x.stroke(); }
  },
  forest(x, fg) { // misty pine forest under a pale moon
    x.globalAlpha = 0.9; x.beginPath(); x.arc(0, -70, 30, 0, 7); x.fill();
    const pine = (px, base, h, a) => { x.globalAlpha = a; x.beginPath(); x.moveTo(px, base - h); for (let k = 1; k <= 4; k++) { const w = (h / 7) * k, y = base - h + (h / 4.4) * k; x.lineTo(px + w, y); x.lineTo(px + w * 0.45, y); } x.lineTo(px + 4, base); x.lineTo(px - 4, base);
      for (let k = 4; k >= 1; k--) { const w = (h / 7) * k, y = base - h + (h / 4.4) * k; x.lineTo(px - w * 0.45, y); x.lineTo(px - w, y); } x.closePath(); x.fill(); };
    x.fillStyle = '#5d6f78'; [[-92, 70, 120], [-48, 74, 150], [6, 70, 110], [52, 74, 160], [96, 70, 128]].forEach(([px, b, h]) => pine(px, b, h, 0.55));
    x.fillStyle = '#1b262c'; [[-72, 92, 150], [-20, 96, 176], [34, 94, 142], [80, 96, 170]].forEach(([px, b, h]) => pine(px, b, h, 1));
    x.globalAlpha = 0.35; x.fillStyle = fg; x.fillRect(-112, 60, 224, 10); x.globalAlpha = 1; // mist
  },
  cane(x, fg, bg) { x.save(); x.translate(-10, 70); x.rotate(0.35); x.translate(10, -70); x.beginPath(); x.moveTo(-10, 70); x.lineTo(-10, -40); x.arc(10, -40, 20, Math.PI, 0); x.stroke(); x.restore(); /* leaning */ x.save(); x.rotate(-0.5); x.fillRect(22, 30, 22, 50); x.fillStyle = '#e07a5f'; x.fillRect(22, 55, 22, 25); x.restore(); },
  drop(x, fg) { // a blood spatter: one splash with spikes, satellite droplets and a trailing line of drops
    let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const n = 13, pts = [];
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + rnd() * 0.3; pts.push([a, 30 + rnd() * 16]); }
    x.beginPath();
    pts.forEach(([a, r0], k) => { const [a2] = pts[(k + 1) % n]; const am = (a + (a2 < a ? a2 + Math.PI * 2 : a2)) / 2, lobe = r0 + 12 + rnd() * 22;
      const p0 = [Math.cos(a) * r0, Math.sin(a) * r0 - 10]; if (!k) x.moveTo(...p0);
      x.quadraticCurveTo(Math.cos(am) * lobe * 1.3, Math.sin(am) * lobe * 1.3 - 10, Math.cos(a2) * pts[(k + 1) % n][1], Math.sin(a2) * pts[(k + 1) % n][1] - 10); });
    x.closePath(); x.fill();
    for (let k = 0; k < 9; k++) { const a = rnd() * Math.PI * 2, d0 = 40, d1 = 62 + rnd() * 30; x.lineWidth = 2 + rnd() * 3; x.beginPath(); x.moveTo(Math.cos(a) * d0, Math.sin(a) * d0 - 10); x.lineTo(Math.cos(a) * d1, Math.sin(a) * d1 - 10); x.stroke(); x.beginPath(); x.arc(Math.cos(a) * (d1 + 4), Math.sin(a) * (d1 + 4) - 10, 3 + rnd() * 2, 0, 7); x.fill(); }
    for (let k = 0; k < 26; k++) { const a = rnd() * Math.PI * 2, d = 60 + rnd() * 50, r3 = 1.5 + rnd() * 5; x.beginPath(); x.arc(Math.cos(a) * d, Math.sin(a) * d * 0.85 - 10, r3, 0, 7); x.fill(); }
    for (let k = 0; k < 6; k++) { x.beginPath(); x.ellipse(48 + k * 11, 34 + k * 9, 6 - k * 0.7, 3.5 - k * 0.35, 0.7, 0, 7); x.fill(); }
  },
  couch(x) { // the orange sofa, seen from the front: backrest with three back cushions, a seat with cushion tops and fronts, rolled arms, a base
    const o = '#e07a2e', od = '#b5591b', ol = '#f09a52';
    const rr = (px, py, w, h, r) => { x.beginPath(); x.roundRect(px, py, w, h, r); x.fill(); };
    x.fillStyle = od; rr(-92, -44, 184, 64, 14); // backrest
    x.fillStyle = o; for (const cx of [-84, -27, 30]) rr(cx, -38, 54, 46, 9); // back cushions
    x.fillStyle = od; rr(-102, 30, 204, 22, 6); // base / skirt
    x.fillStyle = ol; for (const cx of [-82, -27, 28]) rr(cx, 4, 54, 14, 5); // seat cushion tops
    x.fillStyle = o; for (const cx of [-82, -27, 28]) rr(cx, 14, 54, 20, 5); // seat cushion fronts
    x.fillStyle = od; rr(-110, -16, 30, 66, 12); rr(80, -16, 30, 66, 12); // arms
    x.fillStyle = o; rr(-112, -20, 34, 16, 8); rr(78, -20, 34, 16, 8); // rolled arm tops
    x.fillStyle = '#3b2a1e'; for (const lx of [-98, 92]) x.fillRect(lx, 52, 6, 10); // feet
    x.fillStyle = '#f2c230'; x.beginPath(); x.ellipse(0, -78, 40, 22, 0, 0, 7); x.fill(); // the yellow peephole frame
    x.fillStyle = '#5b2a86'; x.beginPath(); x.ellipse(0, -78, 30, 14, 0, 0, 7); x.fill();
  },
  cup(x, fg) { x.beginPath(); x.moveTo(-40, -30); x.lineTo(-32, 50); x.lineTo(32, 50); x.lineTo(40, -30); x.closePath(); x.stroke(); x.beginPath(); x.arc(48, 5, 18, -Math.PI / 2, Math.PI / 2); x.stroke(); [-14, 6].forEach(d => { x.beginPath(); x.moveTo(d, -45); x.quadraticCurveTo(d + 12, -60, d, -75); x.stroke(); }); },
  city(x, fg, bg) { // a night skyline: jagged towers with lit windows, a searchlight sweeping the clouds, a caped figure on the tallest roof
    let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const sky = x.createLinearGradient(0, -115, 0, 105); sky.addColorStop(0, '#0c0f16'); sky.addColorStop(0.65, '#2a3a58'); sky.addColorStop(1, '#4a5a78'); x.fillStyle = sky; x.fillRect(-112, -115, 224, 220);
    const beam = x.createLinearGradient(30, 60, -40, -110); beam.addColorStop(0, 'rgba(255,240,190,.55)'); beam.addColorStop(1, 'rgba(255,240,190,0)');
    x.fillStyle = beam; x.beginPath(); x.moveTo(26, 40); x.lineTo(-70, -112); x.lineTo(-10, -112); x.lineTo(34, 40); x.closePath(); x.fill();
    x.fillStyle = 'rgba(255,240,190,.18)'; x.beginPath(); x.ellipse(-40, -98, 44, 14, -0.1, 0, 7); x.fill();
    const towers = [[-110, 46], [-92, 70], [-74, 34], [-60, 92], [-44, 58], [-30, 40], [-18, 108], [0, 66], [14, 84], [30, 48], [44, 74], [58, 38], [70, 96], [86, 56], [100, 30]];
    x.fillStyle = '#05070b';
    for (let k = 0; k < towers.length; k++) {
      const [tx, th] = towers[k], tw = 16; const top = 100 - th;
      x.fillRect(tx - tw / 2, top, tw, 110 - top);
      if (k % 3 === 0) { x.beginPath(); x.moveTo(tx - 4, top); x.lineTo(tx, top - 14); x.lineTo(tx + 4, top); x.fill(); } // spires
      if (k % 4 === 1) x.fillRect(tx - 1, top - 10, 2, 10); // antennas
    }
    x.fillStyle = 'rgba(255,214,140,.8)';
    for (const [tx, th] of towers) for (let yy = 100 - th + 8; yy < 100; yy += 9) for (const dx of [-4, 3]) if (rnd() < 0.3) x.fillRect(tx + dx, yy, 2.5, 3.5);
    // the caped figure on the tallest roof (x -18, top -8)
    x.fillStyle = '#000'; x.beginPath(); x.moveTo(-18, -26); x.lineTo(-24, -8); x.lineTo(-12, -8); x.closePath(); x.fill();
    x.beginPath(); x.arc(-18, -28, 3.2, 0, 7); x.fill();
  },
};

// ---------- OFF THE CLOCK: Dota 2 meets chess ----------
// A board in a neon void. His side: his most-played Dota 2 heroes (from OpenDota) as original
// chess-piece shapes coloured by primary attribute; he is the king. Opposite: a plain army.
const ATTR = { int: '#4aa3ff', agi: '#46d27a', str: '#ff5a4f', all: '#c07bff' };
const MY_SIDE = [ // a..h on his back rank; games = matches played (OpenDota, Dec 2026)
  { hero: 'Treant Protector', piece: 'rook', attr: 'str', games: 241 },
  { hero: 'Mirana', piece: 'knight', attr: 'agi', games: 412 },
  { hero: 'Lich', piece: 'bishop', attr: 'int', games: 511 },
  { hero: 'Lion', piece: 'queen', attr: 'int', games: 655 },
  { hero: '!mmorta!', piece: 'king', attr: 'all', games: 0 },
  { hero: 'Witch Doctor', piece: 'bishop', attr: 'int', games: 643 },
  { hero: 'Shadow Shaman', piece: 'knight', attr: 'int', games: 389 },
  { hero: 'Crystal Maiden', piece: 'rook', attr: 'int', games: 407 },
];
const BACK_RANK = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
function pieceGeo(kind) {
  const P = {
    pawn: [[0, 0], [0.34, 0], [0.34, 0.08], [0.22, 0.16], [0.14, 0.45], [0.2, 0.52], [0.13, 0.58], [0.18, 0.68], [0.16, 0.8], [0.08, 0.86], [0, 0.87]],
    rook: [[0, 0], [0.4, 0], [0.4, 0.1], [0.28, 0.2], [0.24, 0.8], [0.32, 0.86], [0.32, 1.05], [0, 1.05]],
    bishop: [[0, 0], [0.38, 0], [0.38, 0.1], [0.24, 0.2], [0.15, 0.75], [0.24, 0.82], [0.2, 0.9], [0.22, 1.08], [0.12, 1.25], [0.04, 1.3], [0.06, 1.36], [0, 1.4]],
    queen: [[0, 0], [0.42, 0], [0.42, 0.1], [0.27, 0.22], [0.16, 0.95], [0.27, 1.02], [0.2, 1.1], [0.3, 1.38], [0.18, 1.44], [0.08, 1.5], [0, 1.56]],
    king: [[0, 0], [0.42, 0], [0.42, 0.1], [0.28, 0.22], [0.17, 1.0], [0.28, 1.07], [0.22, 1.15], [0.27, 1.45], [0, 1.48]],
    knight: [[0, 0], [0.4, 0], [0.4, 0.1], [0.27, 0.2], [0.22, 0.45], [0, 0.45]],
  };
  return new THREE.LatheGeometry(P[kind].map(([x, y]) => new THREE.Vector2(x, y)), 20);
}
function chessPiece(kind, material, accent) {
  const p = new THREE.Group();
  p.add(mesh(pieceGeo(kind), material));
  if (kind === 'knight') { // a stylised horse head on the base
    const neck = box(0.3, 0.6, 0.42, material, 0, 0.42, 0); neck.rotation.x = -0.25; p.add(neck);
    const snout = box(0.26, 0.24, 0.5, material, 0, 0.88, 0.16); p.add(snout);
  }
  if (kind === 'king') { p.add(box(0.07, 0.3, 0.07, material, 0, 1.48, 0)); p.add(box(0.22, 0.07, 0.07, material, 0, 1.58, 0)); }
  if (accent) { const ring = mesh(new THREE.TorusGeometry(0.3, 0.035, 6, 24), glow(accent, 1.3)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.16; p.add(ring); }
  return p;
}
function den() {
  const prevCap = setGlowCap(2.5);
  const g = new THREE.Group();
  const S = 1.5, N = 8, half = (S * N) / 2;
  // board with a neon frame
  const light = mat('#cdbfa6', { rough: 0.6 }), dark = mat('#3a2d3f', { rough: 0.6 });
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) g.add(box(S, 0.2, S, (i + j) % 2 ? light : dark, -half + S / 2 + i * S, -0.2, -half + S / 2 + j * S));
  g.add(box(S * N + 0.8, 0.3, S * N + 0.8, mat('#1a1420'), 0, -0.45, 0));
  for (const [w, d, x, z, c] of [[S * N + 0.8, 0.08, 0, half + 0.4, '#ff3fb0'], [S * N + 0.8, 0.08, 0, -half - 0.4, '#36e2ff'], [0.08, S * N + 0.8, half + 0.4, 0, '#36e2ff'], [0.08, S * N + 0.8, -half - 0.4, 0, '#ff3fb0']])
    g.add(box(w, 0.08, d, glow(c, c === '#36e2ff' ? 1.0 : 2.2), x, -0.06, z)); // the cyan back and right edges toned down
  const sq = (file, rank) => [-half + S / 2 + file * S, half - S / 2 - rank * S]; // rank 0 = his back rank (near the camera)

  // his side: ivory pieces, hero name plates
  const ivory = mat('#efe6d2', { rough: 0.45, flat: false });
  const labels = [];
  MY_SIDE.forEach((h, f) => {
    const [x, z] = sq(f, 0);
    if (h.piece === 'king') {
      const me = person({ shirt: '#3e4a63', hairStyle: 'swept', glasses: true, hair: '#0f0d0c', skin: '#b07a52', scale: 0.9 }); me.position.set(x, 0, z); me.rotation.y = Math.PI; g.add(me); g.userData.me = me;
    } else {
      const pc = chessPiece(h.piece, ivory, ATTR[h.attr]); pc.position.set(x, 0, z); pc.scale.setScalar(1.15); if (h.piece === 'knight') pc.rotation.y = Math.PI; g.add(pc); // knights look across the board
    }
    const label = sign(h.games ? `${h.hero} · ${h.games}` : 'me (pos 5)', { w: 1.9, h: 0.38, bg: 'rgba(12,10,20,.85)', fg: h.games ? ATTR[h.attr] : '#ffd166', font: '700 46px "Inter Variable", Inter, system-ui, sans-serif', px: 512 });
    label.position.set(x, h.piece === 'king' ? 3.8 : [1.9, 2.6, 3.3][f % 3], z); g.add(label); labels.push(label); // three heights so neighbouring plates don't overlap from the camera's corner view
  });
  for (let f = 0; f < N; f++) { const [x, z] = sq(f, 1); const pw = chessPiece('pawn', ivory); pw.position.set(x, 0, z); g.add(pw); }
  // the other side: a plain dark army
  const ebony = mat('#3a3442', { rough: 0.4, flat: false });
  BACK_RANK.forEach((k, f) => { const [x, z] = sq(f, 7); const pc = chessPiece(k, ebony); pc.position.set(x, 0, z); pc.scale.setScalar(1.15); g.add(pc); }); // their knights already face this way (towards his side)
  for (let f = 0; f < N; f++) { const [x, z] = sq(f, 6); const pw = chessPiece('pawn', ebony); pw.position.set(x, 0, z); g.add(pw); }

  // overhead: the name, the scoreboard, and the shows I keep rewatching
  const neon = sign('!mmorta!', { w: 7, h: 1.6, fg: '#ffd1ef', font: '800 130px "JetBrains Mono Variable", "JetBrains Mono", monospace', glowColor: '#ff3fb0' });
  neon.position.set(0, 6.2, -half - 3); g.add(neon);
  const board = sign('Dota 2 · support main · 6,000+ matches   |   chess.com · blitz peak 1456', { w: 11, h: 0.6, bg: 'rgba(12,10,20,.8)', fg: '#cfe8ff', font: '600 44px "JetBrains Mono Variable", "JetBrains Mono", monospace', px: 1024 });
  board.position.set(0, 4.9, -half - 3); g.add(board);
  POSTERS.forEach((pd, i) => {
    const tex = posterTexture(pd);
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.06), new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.3, roughness: 0.8 }));
    // a 2×2 grid on each side, laid out in the poster's own plane so they never overlap
    const side = i < 4 ? -1 : 1, j = i < 4 ? i : i - 4, row = j % 2, col = Math.floor(j / 2), ry = -side * 0.9;
    const along = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry)).multiplyScalar(side * 1.8 * col); // outwards, away from the board
    pm.position.set(side * (half + 3.2), 2.4 + row * 2.3, -2).add(along); pm.rotation.y = ry; g.add(pm);
  });
  const glowLight = new THREE.PointLight('#ff3fb0', 30, 26, 1.6); glowLight.position.set(-6, 5, -4); g.add(glowLight);
  const glowLight2 = new THREE.PointLight('#36e2ff', 12, 26, 1.6); // softer cyan wash on the right glowLight2.position.set(7, 5, 4); g.add(glowLight2);
  const dust = particles('fireflies', { count: 80, area: [22, 7, 18], center: [0, 1, 0], color: '#d6a8ff', size: 0.08 }); g.add(dust);
  setGlowCap(prevCap);
  const camPos = new THREE.Vector3(8, 10.5, 18.5);
  labels.forEach((l) => l.lookAt(camPos.x, l.position.y, camPos.z));
  return {
    group: g,
    atmos: { top: '#0b0812', mid: '#140d22', bottom: '#1a0f26', fog: '#0d0a16', fogDensity: 0.016, hemi: ['#6a5a9a', '#120c18', 0.6], key: ['#b9a6ff', 0.6, [10, 20, 15]], bloom: [0.85, 0.6, 0.7], exposure: 1.0, stars: true, loud: true },
    camera: { pos: camPos.toArray(), target: [0, 0.8, -1], azimuth: [-0.9, 0.9] },
    title: ['Off the clock', '!mmorta!', 'Dota 2 supports on a chessboard'],
    update(t, dt) { animatePerson(g.userData.me, t); dust.userData.update(t, dt); neon.material.opacity = 0.92 + Math.sin(t * 13) * 0.04 + (Math.sin(t * 0.7) > 0.97 ? -0.5 : 0); },
  };
}

export const SCENES = {
  home: { build: home },
  vnit: { build: vnit },
  hwu: { build: hwu },
  mysyara: { build: garageScene },
  before: { build: before },
  alpha: { build: alpha },
  farm: { build: farm },
  den: { build: den },
  // "Say hi" reuses the home scene, camera at the mailbox
  contact: { base: 'home', camera: { pos: [7.2, 2.8, -0.2], target: [4.4, 1.1, -3.6], azimuth: [0.1, 1.45] }, title: ['Say hi', 'Drop me a line', 'Friends, founders, investors, recruiters'] },
};
