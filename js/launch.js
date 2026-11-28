/* Classic entry point. Keep this separate from all application imports. */
(function () {
  'use strict';
  var root = document.documentElement;
  var modeKey = 'qicheng-browser-mode';
  var themeKey = 'qicheng-browser-theme';
  var failureKey = 'qicheng-startup-failure';
  var portable = root.hasAttribute('data-qicheng-portable');
  var recovery = root.hasAttribute('data-qicheng-recovery');
  var version = document.querySelector('meta[name="qicheng-version"]').getAttribute('content');
  var timer, errorListener, failed = false, preparation;
  var supports = function (rule) { return !!window.CSS && CSS.supports(rule); };
  var features = {
    indexedDB: available('indexedDB'),
    secureCrypto: !!window.crypto && !!window.crypto.subtle,
    objectHasOwn: typeof Object.hasOwn === 'function',
    dialog: typeof document.createElement('dialog').showModal === 'function',
    structuredClone: typeof window.structuredClone === 'function',
    arrayAt: typeof Array.prototype.at === 'function',
    replaceAll: typeof String.prototype.replaceAll === 'function',
    randomUUID: !!window.crypto && typeof window.crypto.randomUUID === 'function',
    inert: 'inert' in document.createElement('div'),
    colorMix: supports('color: color-mix(in srgb, red, blue)'),
    dynamicViewport: supports('height: 100dvh'),
    animations: typeof document.createElement('div').animate === 'function'
  };
  var mode = getMode();
  var needsPatch = !features.objectHasOwn || !features.dialog || !features.structuredClone ||
    !features.arrayAt || !features.replaceAll || !features.randomUUID || !features.inert;
  var effective = mode === 'auto' ? (needsPatch || !features.colorMix || !features.dynamicViewport || !features.animations ? 'compat' : 'standard') : mode;

  function available(key) {
    try { return !!window[key]; } catch (error) { return false; }
  }
  function read(key) {
    try { return localStorage.getItem(key); } catch (error) { return null; }
  }
  function getMode() {
    var value = read(modeKey);
    return value === 'standard' || value === 'compat' ? value : 'auto';
  }
  function setMode(value) {
    if (value !== 'auto' && value !== 'standard' && value !== 'compat') throw new Error('无效的运行模式。');
    localStorage.setItem(modeKey, value);
    if (getMode() !== value) throw new Error('浏览器无法保存运行模式。');
  }
  function setTheme(value) {
    root.setAttribute('data-qicheng-theme', value);
    try { localStorage.setItem(themeKey, value); } catch (error) { /* The document is already themed. */ }
  }
  function loadScript(path) {
    return new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = path;
      script.onload = resolve;
      script.onerror = function () { reject(new Error('无法读取程序文件 ' + path)); };
      document.head.appendChild(script);
    });
  }
  function prepare() {
    if (!preparation) {
      var loading = needsPatch && !window.QichengInstallCompatibility ? loadScript('js/compat.js') : Promise.resolve();
      preparation = loading.then(function () {
        if (needsPatch) {
          if (!window.QichengInstallCompatibility) throw new Error('浏览器兼容补丁未能执行。');
          window.QichengInstallCompatibility(features);
        }
      });
    }
    return preparation;
  }
  function rememberFailure(detail) {
    try { sessionStorage.setItem(failureKey, JSON.stringify(detail)); } catch (error) { /* Recovery still has a generic reason. */ }
  }
  function failure(error, stage) {
    if (failed) return;
    failed = true;
    finish();
    var detail = {
      version: version, mode: mode, effective: effective, stage: stage,
      name: error && error.name || 'Error',
      message: String(error && error.message || error || '').slice(0, 800)
    };
    rememberFailure(detail);
    if (portable && window.QichengRecovery) {
      window.QichengRecovery(detail);
    } else if (!portable) {
      location.replace('recovery.html');
    }
  }
  function lastFailure() {
    try {
      var item = JSON.parse(sessionStorage.getItem(failureKey) || 'null');
      return item && item.version === version ? item : null;
    } catch (error) { return null; }
  }
  function finish() {
    clearTimeout(timer);
    if (errorListener) window.removeEventListener('error', errorListener);
  }
  function run(start) {
    return Promise.resolve().then(start).then(function () {
      finish();
      try { sessionStorage.removeItem(failureKey); } catch (error) { /* Private browsing can restrict storage. */ }
    }, function (error) { failure(error, 'application'); });
  }
  function start(entry) {
    timer = setTimeout(function () { failure(new Error('启动等待超时。'), 'timeout'); }, 25000);
    // Capture scripts that could not be parsed, including an older browser unable to parse import().
    function scriptError(event) {
      if (!event.filename || event.filename.indexOf(entry ? 'js/bootstrap.js' : location.pathname) === -1) return;
      failure(event.error || new Error(event.message), 'application');
    }
    errorListener = scriptError;
    window.addEventListener('error', errorListener);
    if (entry) {
      prepare().then(function () {
        if (!features.indexedDB) throw new Error('当前浏览器未提供可用的本地数据库。');
        if (!failed) return loadScript(entry);
      }).catch(function (error) { failure(error, 'launcher'); });
    }
  }

  root.setAttribute('data-browser-mode', effective);
  var theme = read(themeKey);
  if (theme === 'obsidian' || theme === 'pudding') root.setAttribute('data-qicheng-theme', theme);
  window.QichengStartup = {
    mode: mode, effective: effective, features: features, version: version, portable: portable,
    getMode: getMode, setMode: setMode, setTheme: setTheme, loadScript: loadScript,
    prepare: prepare, lastFailure: lastFailure, failure: failure, run: run, start: start
  };
  if (!portable && !recovery) start('js/bootstrap.js');
})();
