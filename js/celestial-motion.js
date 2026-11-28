import {createCelestialArtwork} from './celestial-atlas.js';

const celestialFullRoutes = new Set(['home','explore','dashboard']);
const celestialFocusRoutes = new Set([
  'profile','education','statement','academics','scores','awards','experiences','practices',
  'achievements','custom','learning','self-introductions','daily-quote','classic','focus60',
  'question','resume-editor','resume-review','studio'
]);
const celestialMotionKey = 'qicheng-celestial-motion';
let celestialCamera, celestialReducedMotion, celestialLowPower, celestialView;
let celestialUserPaused = false;

function applyCelestialTheme(theme) {
  if (document.body.dataset.theme !== theme) document.body.dataset.theme = theme;
  if (document.documentElement.dataset?.qichengTheme !== theme) window.QichengStartup?.setTheme(theme);
  const color = theme === 'obsidian' ? '#080f23' : '#f8f5ed';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta && meta.getAttribute('content') !== color) meta.setAttribute('content', color);
}

function celestialMotionPaused() {
  return celestialUserPaused;
}

function syncCelestialMotion() {
  if (!celestialCamera) return;
  const paused = celestialUserPaused || celestialReducedMotion.matches || document.hidden || window.QichengStartup?.effective === 'compat';
  document.body.toggleAttribute('data-celestial-paused', paused);
  if (paused) celestialView?.skipTransition();
}

function setCelestialMotionPaused(paused) {
  celestialUserPaused = paused;
  try { localStorage.setItem(celestialMotionKey, paused ? 'paused' : 'moving'); } catch { /* Appearance still applies in this document. */ }
  syncCelestialMotion();
}

function mountCelestialScene() {
  const mount = document.querySelector('#celestialAtlas');
  if (!mount?.matches?.('#celestialAtlas')) return;
  try { celestialUserPaused = localStorage.getItem(celestialMotionKey) === 'paused'; } catch { /* File copies may not have local storage. */ }
  celestialReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  celestialLowPower = (navigator.deviceMemory > 0 && navigator.deviceMemory <= 4)
    || (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4);
  document.body.toggleAttribute('data-celestial-low-power', celestialLowPower);

  celestialCamera = document.createElement('div');
  celestialCamera.className = 'celestial-camera';
  const parallax = document.createElement('div');
  parallax.className = 'celestial-parallax';
  const drift = document.createElement('div');
  drift.className = 'celestial-drift';
  celestialCamera.append(parallax);
  parallax.append(drift);
  mount.append(celestialCamera);
  syncCelestialMotion();
  if (celestialReducedMotion.addEventListener) celestialReducedMotion.addEventListener('change', syncCelestialMotion);
  else celestialReducedMotion.addListener?.(syncCelestialMotion);
  document.addEventListener('visibilitychange', syncCelestialMotion);

  // Draw the fixed scene once, after the first render can paint the workspace.
  const draw = () => {
    drift.append(createCelestialArtwork());
    mount.dataset.ready = 'true';
  };
  if ('requestIdleCallback' in window) window.requestIdleCallback(draw, {timeout:400});
  else setTimeout(draw, 0);

  if (celestialLowPower || window.QichengStartup?.effective === 'compat' || !matchMedia('(pointer: fine)').matches) return;
  let pointerFrame, x = 0, y = 0;
  function paintParallax() {
    pointerFrame = undefined;
    parallax.style.setProperty('--celestial-pointer-x', x.toFixed(2) + 'px');
    parallax.style.setProperty('--celestial-pointer-y', y.toFixed(2) + 'px');
  }
  window.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || document.body.hasAttribute('data-celestial-paused')
        || document.body.dataset.celestialScene !== 'full') return;
    x = (event.clientX / innerWidth - .5) * 12;
    y = (event.clientY / innerHeight - .5) * 9;
    pointerFrame ??= requestAnimationFrame(paintParallax);
  }, {passive:true});
  document.documentElement.addEventListener('pointerleave', () => {
    x = 0; y = 0;
    pointerFrame ??= requestAnimationFrame(paintParallax);
  }, {passive:true});
}

function updateCelestialScene(route, content) {
  const view = route.split(':', 1)[0];
  const focused = celestialFocusRoutes.has(view) || Boolean(content?.querySelector?.('.quiz-session'));
  const scene = focused ? 'focus' : celestialFullRoutes.has(view) ? 'full' : 'quiet';
  if (document.body.dataset.celestialScene !== scene) document.body.dataset.celestialScene = scene;
  if (document.body.dataset.celestialRoute !== view) document.body.dataset.celestialRoute = view;
  if (!focused && document.body.dataset.celestialView !== view) document.body.dataset.celestialView = view;
  if (!celestialCamera && content) mountCelestialScene();
}

function switchCelestialView(content, update) {
  celestialView?.skipTransition();
  if (!celestialCamera || !content || document.hidden || celestialReducedMotion.matches
      || celestialLowPower || celestialMotionPaused() || window.QichengStartup?.effective === 'compat'
      || document.querySelector('dialog[open], #helpPanel:not([hidden]), #taskProgress521 > section')) return update();
  if (!document.startViewTransition) {
    if (update()) content.animate?.([{opacity:.55},{opacity:1}], {
      duration:240,easing:'cubic-bezier(.2,.75,.25,1)'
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

export {applyCelestialTheme, celestialMotionPaused, setCelestialMotionPaused, updateCelestialScene, switchCelestialView};
