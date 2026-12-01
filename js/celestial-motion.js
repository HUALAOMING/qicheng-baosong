import {createCelestialArtwork} from './celestial-atlas.js';

const celestialFullRoutes = new Set(['home','explore','dashboard','access']);
const celestialFocusRoutes = new Set([
  'profile','education','statement','academics','scores','awards','experiences','practices',
  'achievements','custom','learning','self-introductions','daily-quote','classic','focus60',
  'question','resume-editor','resume-review','studio'
]);
const celestialLegacyKey = 'qicheng-celestial-motion';
const celestialAppearanceKey = 'qicheng-appearance61';
let celestialAppearance = readCelestialAppearance();
let celestialScene, celestialView, celestialPageAnimation;

function readCelestialAppearance() {
  let legacy = false;
  try {
    legacy = localStorage.getItem(celestialLegacyKey) === 'paused';
    const stored = JSON.parse(localStorage.getItem(celestialAppearanceKey));
    return {low: typeof stored?.low === 'boolean' ? stored.low : legacy, solid: stored?.solid === true};
  } catch {
    return {low:legacy,solid:false};
  }
}

function getCelestialAppearance() {
  return {...celestialAppearance};
}

function applyCelestialAppearance(mode, enabled) {
  celestialAppearance = {...celestialAppearance,[mode]:enabled};
  syncCelestialScene();
}

function persistCelestialAppearance(mode, enabled) {
  const next = {...readCelestialAppearance(),[mode]:enabled};
  localStorage.setItem(celestialAppearanceKey, JSON.stringify(next));
}

function applyCelestialTheme(theme) {
  const changed = document.body.dataset.theme !== theme;
  if (changed) document.body.dataset.theme = theme;
  if (document.documentElement.dataset?.qichengTheme !== theme) window.QichengStartup?.setTheme(theme);
  if (changed || !celestialScene) syncCelestialScene();
}

function celestialMotionLimited() {
  return celestialAppearance.low || document.hidden || celestialScene?.pageHidden || celestialScene?.reduced.matches ||
    window.QichengStartup?.effective === 'compat';
}

function mountCelestialScene(mount) {
  const camera = document.createElement('div');
  camera.className = 'celestial-camera';
  const parallax = document.createElement('div');
  parallax.className = 'celestial-parallax';
  const drift = document.createElement('div');
  drift.className = 'celestial-drift';
  const comet = document.createElement('div');
  comet.className = 'celestial-comet';
  comet.hidden = true;
  parallax.append(drift);
  camera.append(parallax);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const forcedColors = matchMedia('(forced-colors: active)');
  const pointer = matchMedia('(pointer: fine)');
  const lightweight = (navigator.deviceMemory > 0 && navigator.deviceMemory <= 4)
    || (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4);
  const scene = {mount,camera,parallax,drift,comet,reduced,forcedColors,pointer,lightweight,
    frameInterval:lightweight ? 60 : 30,
    frame:null,last:null,seconds:0,homeSeconds:0,x:0,y:0,tracking:false};
  for (const media of [reduced,forcedColors,pointer]) {
    if (media.addEventListener) media.addEventListener('change', syncCelestialScene);
    else media.addListener?.(syncCelestialScene);
  }
  document.addEventListener('visibilitychange', syncCelestialScene);
  window.addEventListener('pagehide', ()=>{scene.pageHidden=true;syncCelestialScene();});
  window.addEventListener('pageshow', ()=>{scene.pageHidden=false;syncCelestialScene();});
  return scene;
}

function nextCelestialComet(first = false) {
  return first ? 4 + Math.random() * 3 : 10 + Math.random() * 8;
}

function paintCelestialComet(scene) {
  const {comet,homeSeconds} = scene;
  if (homeSeconds < scene.nextComet) return;
  if (!scene.flight) {
    scene.flight = {x:74 + Math.random()*5,y:23 + Math.random()*5,span:13 + Math.random()*5,drop:7 + Math.random()*3};
    comet.hidden = false;
  }
  const progress = (homeSeconds - scene.nextComet) / 2.05;
  if (progress >= 1) {
    clearCelestialComet(scene);
    scene.nextComet = homeSeconds + nextCelestialComet();
    return;
  }
  const {x,y,span,drop} = scene.flight;
  comet.style.opacity = (.78 * Math.sin(Math.PI * progress) ** 1.25).toFixed(3);
  const px = (x + span * progress) * scene.width / 100;
  const py = (y + drop * progress) * scene.height / 100;
  const angle = Math.atan2(drop * scene.height, span * scene.width);
  comet.style.transform = `translate3d(${px}px,${py}px,0) rotate(${angle}rad)`;
}

function clearCelestialComet(scene) {
  scene.comet.hidden = true;
  scene.flight = null;
}

function moveCelestialPointer(event) {
  if (event.pointerType !== 'mouse') return;
  celestialScene.x = (event.clientX / celestialScene.width - .5) * 12;
  celestialScene.y = (event.clientY / celestialScene.height - .5) * 9;
}
function clearCelestialPointer() {
  celestialScene.x = 0;
  celestialScene.y = 0;
}
function sizeCelestialViewport() {
  celestialScene.width = innerWidth;
  celestialScene.height = innerHeight;
}
function trackCelestialPointer(scene, tracking) {
  if (scene.tracking === tracking) return;
  scene.tracking = tracking;
  const on = tracking ? 'addEventListener' : 'removeEventListener';
  window[on]('pointermove', moveCelestialPointer);
  document.documentElement[on]('pointerleave', clearCelestialPointer);
  if (!tracking) {
    clearCelestialPointer();
    scene.parallax.style.transform = '';
  }
}

function tickCelestialScene(now) {
  const scene = celestialScene;
  scene.frame = null;
  if (!scene.active) return;
  if (scene.last === null) scene.last = now;
  const delta = now - scene.last;
  // Sample orbits more sparsely on modest devices. The camera uses its own compositor clock.
  if (delta >= scene.frameInterval) {
    const seconds = Math.min(delta, 90) / 1000;
    scene.seconds += seconds;
    scene.last = now;
    scene.art.paint(scene.seconds);
    if (scene.tracking) scene.parallax.style.transform = `translate3d(${scene.x}px,${scene.y}px,0)`;
    if (scene.home) {
      scene.homeSeconds += seconds;
      paintCelestialComet(scene);
    }
  }
  scene.frame = requestAnimationFrame(tickCelestialScene);
}

function stopCelestialFrame() {
  const scene = celestialScene;
  if (!scene?.active) return;
  scene.active = false;
  if (scene.frame !== null) cancelAnimationFrame(scene.frame);
  scene.frame = null;
  scene.last = null;
  clearCelestialComet(scene);
  trackCelestialPointer(scene,false);
}

function syncCelestialScene() {
  if (!document.body) return;
  const {body} = document, scene = celestialScene;
  const limited = celestialMotionLimited();
  const solid = celestialAppearance.solid;
  body.toggleAttribute?.('data-celestial-solid', solid);
  body.toggleAttribute?.('data-celestial-paused', Boolean(limited));
  body.toggleAttribute?.('data-celestial-low-power', celestialAppearance.low);
  const color = solid
    ? (body.dataset.theme === 'obsidian' ? '#17181b' : '#f7f6f2')
    : (body.dataset.theme === 'obsidian' ? '#080f23' : '#f8f5ed');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta && meta.getAttribute('content') !== color) meta.setAttribute('content',color);
  if (limited) {
    celestialView?.skipTransition();
    celestialPageAnimation?.cancel();
  }
  if (!scene) return;

  const route = body.dataset.celestialRoute;
  const visible = !solid && !scene.forcedColors.matches && body.dataset.celestialScene !== 'focus';
  const active = visible && !limited && body.dataset.celestialScene === 'full';
  const home = active && route === 'home';
  if (scene.home !== home) {
    clearCelestialComet(scene);
    if (home) {
      scene.homeSeconds = 0;
      scene.nextComet = nextCelestialComet(true);
    }
    scene.home = home;
  }
  if (!active) stopCelestialFrame();
  body.dataset.celestialMode = visible ? (active ? 'dynamic' : 'static') : 'off';
  if (!visible) {
    if (solid || scene.forcedColors.matches) {
      scene.mount.replaceChildren();
      delete scene.mount.dataset.ready;
    }
    return;
  }
  if (document.hidden || scene.pageHidden) return;
  if (!scene.art) {
    scene.art = createCelestialArtwork();
    scene.drift.append(scene.art.element);
    scene.art.paint(0);
  }
  if (body.dataset.theme === 'obsidian' && body.dataset.celestialScene === 'full') scene.art.showGalaxy();
  if (!scene.mount.hasChildNodes()) {
    scene.mount.append(scene.camera,scene.comet);
    scene.mount.dataset.ready = 'true';
  }
  trackCelestialPointer(scene, active && !scene.lightweight && scene.pointer.matches);
  if (active && !scene.active) {
    scene.active = true;
    scene.frame = requestAnimationFrame(tickCelestialScene);
  }
}

function updateCelestialScene(route, content) {
  const view = route.split(':', 1)[0];
  const focused = celestialFocusRoutes.has(view) || Boolean(content?.querySelector?.('.quiz-session,#introductionForm52'));
  const scene = focused ? 'focus' : celestialFullRoutes.has(view) ? 'full' : 'quiet';
  if (document.body.dataset.celestialScene !== scene) document.body.dataset.celestialScene = scene;
  if (document.body.dataset.celestialRoute !== view) document.body.dataset.celestialRoute = view;
  if (!focused && document.body.dataset.celestialView !== view) document.body.dataset.celestialView = view;
  const mount = content && !celestialScene && document.getElementById('celestialAtlas');
  if (mount?.matches?.('#celestialAtlas')) {
    celestialScene = mountCelestialScene(mount);
    sizeCelestialViewport();
    window.addEventListener('resize',sizeCelestialViewport,{passive:true});
  }
  syncCelestialScene();
}

function switchCelestialView(content, update) {
  celestialView?.skipTransition();
  celestialPageAnimation?.cancel();
  if (!celestialScene || !content || celestialMotionLimited()
      || document.querySelector('dialog[open], #helpPanel:not([hidden]), #taskProgress521 > section')) return update();
  if (!document.startViewTransition) {
    if (update()) celestialPageAnimation = content.animate?.([{opacity:.72},{opacity:1}], {
      duration:180,easing:'cubic-bezier(.22,1,.36,1)'
    });
    return;
  }
  const root = document.documentElement;
  root.setAttribute('data-celestial-transition', '');
  const transition = document.startViewTransition(() => { update(); });
  celestialView = transition;
  transition.ready.catch(() => { /* The live view can update even when a snapshot is unavailable. */ });
  const finish = () => {
    if (celestialView !== transition) return;
    celestialView = undefined;
    root.removeAttribute('data-celestial-transition');
  };
  transition.finished.then(finish, finish);
  return transition.updateCallbackDone;
}

export {applyCelestialTheme, getCelestialAppearance, applyCelestialAppearance, persistCelestialAppearance, updateCelestialScene, switchCelestialView};
