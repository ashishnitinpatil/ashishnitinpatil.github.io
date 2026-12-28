import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { skyDome, stars, glow, reseed, seedNow } from './kit.js';
import { SCENES } from './scenes.js';

const root = document.documentElement;
const $ = (s) => document.querySelector(s);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- email: never present as plain text in the HTML ----------
const email = () => [104, 105].map((c) => String.fromCharCode(c)).join('') + String.fromCharCode(64) + ['moc', 'litapnitinhsihsa'].map((s) => [...s].reverse().join('')).reverse().join('.');
document.addEventListener('click', (e) => {
  const btn = e.target.closest('.reveal-email');
  if (!btn) return;
  const out = btn.parentElement.querySelector('.email-out');
  const a = document.createElement('a');
  a.href = 'mailto:' + email(); a.textContent = email();
  out.replaceChildren(a);
  btn.remove();
});
// top-bar Email: a small popup with the address, Copy, and an explicit button for the mail app
let emailDialog;
function openEmailDialog() {
  if (!emailDialog) {
    emailDialog = document.createElement('dialog');
    emailDialog.id = 'email-dialog';
    emailDialog.setAttribute('aria-labelledby', 'email-dialog-title');
    emailDialog.innerHTML = `<h2 id="email-dialog-title">Email me</h2><p class="email-addr"></p>
      <div class="email-actions"><button type="button" class="email-copy">Copy address</button><a class="email-open">Open in mail app</a><button type="button" class="email-close">Close</button></div>`;
    document.body.appendChild(emailDialog);
    emailDialog.querySelector('.email-close').addEventListener('click', () => emailDialog.close());
    emailDialog.addEventListener('click', (e) => { if (e.target === emailDialog) emailDialog.close(); }); // click outside the box
    emailDialog.querySelector('.email-copy').addEventListener('click', async (e) => {
      try { await navigator.clipboard.writeText(email()); e.target.textContent = 'Copied'; } catch { e.target.textContent = 'Select and copy above'; }
    });
  }
  emailDialog.querySelector('.email-addr').textContent = email();
  emailDialog.querySelector('.email-open').href = 'mailto:' + email();
  emailDialog.querySelector('.email-copy').textContent = 'Copy address';
  emailDialog.showModal();
}
document.addEventListener('click', (e) => { if (e.target.closest('.quick-email')) openEmailDialog(); });

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

if (webglOK() && !new URLSearchParams(location.search).has('text')) start(); else root.classList.remove('world');

function start() {
  root.classList.add('world');
  const container = $('#world');
  const mobile = matchMedia('(max-width: 760px)').matches;
  const compact = matchMedia('(max-width: 900px), (max-height: 500px)'); // bottom-sheet layout (see style.css)
  const textEl = $('#text'), menuEl = $('#menu');
  menuEl.inert = true; // the faded-out menu stays out of the tab order until Enter

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: !mobile, powerPreference: 'high-performance' }); }
  catch { root.classList.remove('world'); menuEl.inert = false; return; } // no 3D: the text version is the page
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 1.75));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.AgXToneMapping; // gentler highlight roll-off than ACES
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 900);
  const sky = skyDome(); scene.add(sky);
  const starField = stars(1800); scene.add(starField);
  const baseSeed = seedNow();
  const moon = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 16), glow('#d9dff0', 0.6));
  moon.position.set(-90, 95, -220); moon.material.fog = false; scene.add(moon);
  scene.fog = new THREE.FogExp2('#000000', 0.01);

  const hemi = new THREE.HemisphereLight('#ffffff', '#222222', 0.6); scene.add(hemi);
  const key = new THREE.DirectionalLight('#ffffff', 1);
  key.castShadow = true;
  key.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, near: 1, far: 160 });
  key.shadow.bias = -0.0005;
  scene.add(key, key.target);

  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.06, enablePan: false, minDistance: 6, maxDistance: 45, maxPolarAngle: Math.PI * 0.48, minPolarAngle: Math.PI * 0.18, rotateSpeed: 0.5 });

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.9, 0.55, 0.75);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ---------- scene management ----------
  const built = {};
  let current = null, currentName = null, sceneT0 = 0;
  const camFrom = new THREE.Vector3(), camTo = new THREE.Vector3();
  let camAnim = null;

  function getScene(name) {
    const def = SCENES[name];
    const baseName = def.base || name;
    if (!built[baseName]) {
      // reseed per scene so it looks the same whichever scene you start from (home keeps the original sequence)
      reseed(baseName === 'home' ? baseSeed : (baseSeed ^ [...baseName].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261)) | 0);
      built[baseName] = SCENES[baseName].build();
    }
    const s = built[baseName];
    return { ...s, camera: def.camera || s.camera, title: def.title || s.title, baseName };
  }

  function disposeGroup(g) {
    g.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [].concat(o.material || [])) {
        if (m.userData?.shared) continue;
        for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
        m.dispose();
      }
    });
  }

  function applyAtmos(a) {
    sky.material.uniforms.top.value.set(a.top);
    sky.material.uniforms.mid.value.set(a.mid);
    sky.material.uniforms.bottom.value.set(a.bottom);
    scene.fog.color.set(a.fog); scene.fog.density = a.fogDensity;
    hemi.color.set(a.hemi[0]); hemi.groundColor.set(a.hemi[1]); hemi.intensity = a.hemi[2];
    key.color.set(a.key[0]); key.intensity = a.key[1]; key.position.set(...a.key[2]);
    // eye-comfort policy: only genuinely bright things bloom; the den (loud) may be flashier
    const [bs, br, bt] = a.bloom;
    bloom.strength = Math.min(bs, a.loud ? 0.85 : 0.45);
    bloom.radius = br;
    bloom.threshold = Math.max(bt, a.loud ? 0.7 : 0.92);
    renderer.toneMappingExposure = a.exposure * (compact.matches ? 1.1 : 0.9); // phones are viewed dimmer and smaller
    starField.visible = !!a.stars; moon.visible = !!a.moon;
  }

  function show(name, { instant = false } = {}) {
    const s = getScene(name);
    if (current && current.group !== s.group) {
      scene.remove(current.group);
      // free the GPU memory of scenes you've left (home stays cached: it's where most visits start and return)
      if (current.baseName !== 'home') { disposeGroup(current.group); delete built[current.baseName]; }
    }
    scene.add(s.group);
    applyAtmos(s.atmos);
    let [px, py, pz] = s.camera.pos; const [tx, ty, tz] = s.camera.target;
    const dolly = fitLens(); px = tx + (px - tx) * dolly; py = ty + (py - ty) * dolly; pz = tz + (pz - tz) * dolly;
    controls.maxDistance = Math.max(45, Math.hypot(px - tx, py - ty, pz - tz) * 1.15);
    controls.target.set(tx, ty, tz);
    // cut-away rooms limit how far you can orbit, so you never end up staring at the back of a wall
    const [azMin, azMax] = s.camera.azimuth || [-Infinity, Infinity];
    controls.minAzimuthAngle = azMin; controls.maxAzimuthAngle = azMax;
    camTo.set(px, py, pz);
    // game-style establishing shot: drift in from further out and higher up
    camFrom.set(tx + (px - tx) * 1.6, py + 5, tz + (pz - tz) * 1.6);
    if (instant || reduceMotion) { camera.position.copy(camTo); camAnim = null; }
    else {
      camera.position.copy(camFrom);
      camAnim = { t0: performance.now(), dur: 2200 };
    }
    current = s; currentName = name; sceneT0 = elapsed();
    if (window.gtag) gtag('event', 'scene_view', { scene: name }); // GA4 only exists on the live domain
    updateUI(name, s);
  }

  const fade = $('#fade'), card = $('#titlecard'), srLive = $('#sr-live');
  let busy = false, pending = null;
  function go(name, { fromHistory = false } = {}) {
    if (!SCENES[name]) return;
    if (busy) { pending = { name, fromHistory }; return; } // a quick second click wins once the fade finishes
    if (name === currentName && !$('#intro:not(.gone)')) return;
    busy = true;
    const swap = () => {
      show(name);
      fade.classList.remove('on');
      titleCard(current.title);
      srLive.textContent = `${current.title[0]}: ${current.title[1]}`; // short announcement instead of re-reading the panel
      busy = false;
      if (pending) { const p = pending; pending = null; go(p.name, p); }
    };
    if (reduceMotion) swap();
    else { fade.classList.add('on'); setTimeout(swap, 460); }
    if (!fromHistory && location.hash !== '#' + name) history.pushState(null, '', '#' + name);
  }
  // back/forward and hand-edited hashes move between scenes
  addEventListener('popstate', () => { const n = location.hash.slice(1); if (SCENES[n]) { enter(); go(n, { fromHistory: true }); } });
  addEventListener('hashchange', () => { const n = location.hash.slice(1); if (SCENES[n] && n !== currentName) { enter(); go(n, { fromHistory: true }); } });

  let cardTimer;
  function titleCard([kicker, title, sub]) {
    if (!$('#intro.gone')) return;
    card.querySelector('.tc-kicker').textContent = kicker;
    card.querySelector('.tc-title').textContent = title;
    card.querySelector('.tc-title').classList.toggle('nick', title === '!mmorta!');
    card.querySelector('.tc-sub').textContent = sub;
    card.classList.add('on');
    clearTimeout(cardTimer);
    cardTimer = setTimeout(() => card.classList.remove('on'), 1900);
  }

  // ---------- UI: menu + content panel ----------
  const panel = $('#panel'), body = $('#panel-body'), toggle = $('#panel-toggle');
  let panelTouched = false;
  function setCollapsed(collapsed) {
    panel.classList.toggle('collapsed', collapsed);
    toggle.textContent = collapsed ? (currentName === 'contact' ? 'Contact details ▴' : 'Read more ▴') : 'Hide'; // the scene's name is already in the menu
    toggle.setAttribute('aria-expanded', String(!collapsed));
    frameView();
  }
  function updateUI(name) {
    document.querySelectorAll('#menu [data-scene]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.scene === name)));
    if (compact.matches) $(`#menu [data-scene="${name}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center' });
    const src = document.querySelector(`#text section[data-scene="${name}"]`);
    if (src && $('#intro.gone')) {
      // the panel shows a copy of the canonical text; ids stay unique on the page
      body.innerHTML = src.innerHTML.replace(/\sid="[^"]*"/g, '');
      body.querySelectorAll('a[href^="http"]').forEach((a) => { a.target = '_blank'; a.rel = 'noopener'; });
      panel.hidden = false;
      panel.scrollTop = 0;
      // phones: start collapsed so the scene is visible, unless the visitor opened it themselves
      setCollapsed(panelTouched ? panel.classList.contains('collapsed') : compact.matches);
    }
  }
  document.querySelectorAll('#menu [data-scene]').forEach((b) => b.addEventListener('click', () => { enter(); go(b.dataset.scene); }));
  toggle.addEventListener('click', () => { panelTouched = true; setCollapsed(!panel.classList.contains('collapsed')); });
  // desktop: shift the view so the scene centres in the gap between the menu and an open panel
  // scenes are framed for a desktop gap between menu and panel about 1.14× as wide as it is tall;
  // narrower gaps (laptops, tablets, phones) get a wider lens, up to 65°, then the camera steps back
  function fitLens() {
    const REF = 1.14, BASE = 45, MAXF = 65, rad = Math.PI / 180;
    let gap = innerWidth;
    if (!compact.matches) { gap -= menuEl.getBoundingClientRect().right; if (!panel.hidden && !panel.classList.contains('collapsed')) gap -= innerWidth - panel.getBoundingClientRect().left; else if (panel.hidden) gap -= lastPanelW; }
    const need = Math.tan(BASE / 2 * rad) * REF / Math.max(0.2, gap / innerHeight);
    let fov = Math.max(BASE, 2 * Math.atan(need) / rad), dolly = 1;
    if (fov > MAXF) { dolly = need / Math.tan(MAXF / 2 * rad); fov = MAXF; }
    camera.fov = fov; camera.updateProjectionMatrix();
    return dolly;
  }
  let lastPanelW = 0;
  function frameView() {
    if (!panel.hidden) lastPanelW = panel.getBoundingClientRect().width + 24;
    fitLens();
    const open = !panel.hidden && !panel.classList.contains('collapsed') && !compact.matches;
    const left = compact.matches ? 0 : menuEl.getBoundingClientRect().right;
    const right = open ? innerWidth - panel.getBoundingClientRect().left : 0;
    const shift = (right - left) / 2;
    if (Math.abs(shift) < 1) camera.clearViewOffset(); else camera.setViewOffset(innerWidth, innerHeight, shift, 0, innerWidth, innerHeight);
    camera.updateProjectionMatrix();
  }

  const intro = $('#intro');
  function enter() {
    if (intro.classList.contains('gone')) return;
    intro.classList.add('gone');
    root.classList.add('entered');
    intro.inert = true; menuEl.inert = false;
    updateUI(currentName);
  }
  $('#btn-enter').addEventListener('click', () => { enter(); titleCard(current.title); camAnim = reduceMotion ? null : { t0: performance.now(), dur: 2200 }; camera.position.copy(camFrom); });

  // text mode: stop rendering, show the page, offer a way back
  let running = true;
  const back = document.createElement('button');
  back.id = 'btn-world'; back.type = 'button'; back.textContent = 'Back to the world';
  Object.assign(back.style, { position: 'fixed', right: '1rem', bottom: '1rem', zIndex: 30, display: 'none', background: '#ffb454', color: '#111', border: 0, borderRadius: '999px', padding: '.6rem 1.2rem', fontWeight: 800 });
  document.body.appendChild(back);
  function textMode(on) {
    root.classList.toggle('world', !on);
    slow.hidden = true;
    back.style.display = on ? 'block' : 'none';
    running = !on;
    if (!on) { lastFrame = performance.now(); requestAnimationFrame(loop); }
    window.scrollTo(0, 0);
  }
  $('#btn-text').addEventListener('click', () => textMode(true));
  // slow devices: a gentle note with a way out, shown once if the first seconds run badly or the scene is slow to appear
  const slow = $('#slow');
  let slowShown = false;
  const showSlow = () => { if (slowShown || !running) return; slowShown = true; slow.hidden = false; };
  slow.querySelector('.slow-text').addEventListener('click', () => textMode(true));
  slow.querySelector('.slow-close').addEventListener('click', () => { slow.hidden = true; });
  setTimeout(() => { if (!container.classList.contains('ready')) showSlow(); }, 8000);
  renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); textMode(true); });
  function backToWorld() { document.activeElement?.blur(); ($('#menu [aria-current="true"]') || $('#menu [data-scene]'))?.focus(); }
  $('.back-world')?.addEventListener('click', backToWorld);
  document.querySelectorAll('a[href="#text"]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); textMode(true); }));
  back.addEventListener('click', () => textMode(false));

  addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return; // the popup handles its own Escape
    if (e.key === 'Escape' && textEl.contains(document.activeElement)) { backToWorld(); return; }
    if (e.key === 'Escape' && !panel.hidden) toggle.click();
    if (e.key === 'Enter' && !intro.classList.contains('gone') && document.activeElement === document.body) $('#btn-enter').click();
  });

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
    frameView();
  });

  // ---------- loop ----------
  const tStart = performance.now(), elapsed = () => (performance.now() - tStart) / 1000;
  let lastFrame = performance.now();
  let fpsFrom = 0, fpsFrames = 0; // frame rate over a few seconds after Enter
  let pixelsLowered = false;
  const ease = (x) => 1 - Math.pow(1 - x, 3);
  function loop(now) {
    if (!running) return;
    requestAnimationFrame(loop);
    if (document.hidden) return; // save battery when the tab isn't visible
    const dt = Math.min(0.05, (now - lastFrame) / 1000); lastFrame = now;
    const t = elapsed();
    if (intro.classList.contains('gone') && !slowShown) {
      if (!fpsFrom) fpsFrom = now + 1500; // skip the first moments (scene build, shader compile)
      else if (now > fpsFrom) {
        fpsFrames++; const secs = (now - fpsFrom) / 1000;
        if (secs > 5) {
          const fps = fpsFrames / secs;
          // first try rendering fewer pixels; offer the text page only if it's still slow after that
          if (fps < 24 && !pixelsLowered && renderer.getPixelRatio() > 1) {
            pixelsLowered = true; renderer.setPixelRatio(1); composer.setPixelRatio?.(1); composer.setSize(innerWidth, innerHeight);
            fpsFrom = now + 1000; fpsFrames = 0;
          } else { if (fps < 20) showSlow(); fpsFrom = Infinity; }
        }
      }
    }
    if (camAnim) {
      const k = Math.min(1, (now - camAnim.t0) / camAnim.dur);
      camera.position.lerpVectors(camFrom, camTo, ease(k));
      if (k >= 1) camAnim = null;
    } else if (!reduceMotion && !intro.classList.contains('gone')) {
      // gentle idle orbit behind the intro
      const off = camera.position.clone().sub(controls.target);
      off.applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.04);
      camera.position.copy(controls.target).add(off);
    }
    if (current?.update) current.update(reduceMotion ? 0 : t - sceneT0 + 100, reduceMotion ? 0 : dt);
    controls.update();
    composer.render();
    if (!container.classList.contains('ready')) requestAnimationFrame(() => container.classList.add('ready'));
  }

  const startName = SCENES[location.hash.slice(1)] ? location.hash.slice(1) : 'home';
  // signs are drawn on canvases at build time: wait briefly for the web fonts so they don't render in a fallback face
  const fontsReady = Promise.all(["800 70px 'Inter Variable'", "600 44px 'JetBrains Mono Variable'"].map((f) => document.fonts.load(f)));
  Promise.race([fontsReady, new Promise((r) => setTimeout(r, 1500))]).catch(() => {}).finally(() => {
    show(startName, { instant: true });
    requestAnimationFrame(loop);
  });
  window.__world = { go, show, camera, controls, renderer };
}
