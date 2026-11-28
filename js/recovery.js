/* This document and its raw read-only export can run with the app unavailable. */
(function () {
  'use strict';
  var byId = function (id) { return document.getElementById(id); };
  var page = byId('recoveryPage');
  if (!page) return;
  var startup = window.QichengStartup;
  var modeNames = {auto: '自动适配', standard: '标准模式', compat: '兼容模式'};
  var status = byId('emergencyStatus');
  var tools;
  var busy = false;
  var clearStep = byId('recoveryClearStep');
  var clearText = byId('recoveryClearText');
  var clearConfirm = byId('recoveryClearConfirm');
  var clearStatus = byId('recoveryClearStatus');

  function message(error) { return error && error.message || String(error); }
  function loadTools() {
    if (window.QichengRecoveryTools) return Promise.resolve(window.QichengRecoveryTools);
    if (!startup || startup.portable) return Promise.reject(new Error('完整数据校验工具不可用。'));
    if (!tools) tools = startup.prepare().then(function () {
      return startup.loadScript('js/recovery-tools-loader.js');
    }).then(function () {
      if (!window.QichengRecoveryTools) throw new Error('完整数据校验工具不可用。');
      return window.QichengRecoveryTools;
    }).catch(function (error) { tools = null; throw error; });
    return tools;
  }
  function readRaw() {
    return new Promise(function (resolve, reject) {
      var embedded = window.QICHENG_EMBEDDED;
      var name = 'qicheng-v4' + (embedded && embedded.id ? '-copy-' + embedded.id : '');
      var ended = false;
      var timer = setTimeout(function () { finish(new Error('等待本地数据库超时，请关闭其他启程窗口后重试。')); }, 10000);
      function finish(error, rows) {
        if (ended) return;
        ended = true;
        clearTimeout(timer);
        if (error) reject(error); else resolve(rows);
      }
      var request;
      try { request = indexedDB.open(name); } catch (error) { finish(error); return; }
      request.onupgradeneeded = function () { request.transaction.abort(); finish(null, Object.create(null)); };
      request.onerror = function () { finish(request.error || new Error('无法打开本地数据库。')); };
      request.onblocked = function () { finish(new Error('本地数据库正被其他启程窗口占用。')); };
      request.onsuccess = function () {
        var db = request.result;
        if (ended) { db.close(); return; }
        if ((db.version !== 1 && db.version !== 2) || !db.objectStoreNames.contains('records')) {
          db.close();
          finish(new Error('无法识别此数据库版本。'));
          return;
        }
        try {
          var rows = Object.create(null);
          var tx = db.transaction('records', 'readonly');
          db.onversionchange = function () { db.close(); };
          tx.oncomplete = function () { db.close(); finish(null, rows); };
          tx.onabort = function () { db.close(); finish(tx.error || new Error('无法读取本地数据。')); };
          var cursor = tx.objectStore('records').openCursor();
          cursor.onsuccess = function () {
            var record = cursor.result;
            if (record) { rows[record.key] = record.value; record.continue(); }
          };
        } catch (error) { db.close(); finish(error); }
      };
    });
  }
  function encodeRaw(raw) {
    return Promise.all(Object.keys(raw).map(function (key) {
      var value = raw[key];
      if (!(value instanceof Blob)) return [key, 'json', value];
      return value.arrayBuffer().then(function (buffer) {
        var bytes = new Uint8Array(buffer), binary = '';
        for (var i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
        return [key, 'blob', {mime: value.type, base64: btoa(binary)}];
      });
    })).then(function (rows) {
      return {app: 'Qicheng', rawVersion: 1, createdAt: new Date().toISOString(), rows: rows};
    });
  }
  function download(data, raw) {
    var blob = new Blob([JSON.stringify(data)], {type: 'application/json'});
    var link = document.createElement('a');
    var url = URL.createObjectURL(blob);
    link.href = url;
    link.download = raw ? 'Qicheng-original-records.json' : 'Qicheng-Emergency-Backup.json';
    link.textContent = '再次保存备份';
    status.textContent = raw ? '已生成原始记录和附件归档。此归档用于故障排查，无法通过常规导入直接恢复。' :
      '已生成完整备份。请确认文件已保存，再尝试恢复或切换运行模式。';
    status.appendChild(document.createTextNode(' '));
    status.appendChild(link);
    link.click();
    setTimeout(function () { URL.revokeObjectURL(url); link.remove(); }, 120000);
  }
  function operate(action, report, prefix) {
    if (busy) return;
    busy = true;
    return Promise.resolve().then(action).catch(function (error) {
      report.textContent = prefix + message(error);
    }).then(function () { busy = false; });
  }
  function changeMode(mode) {
    try {
      if (!startup) throw new Error('运行模式工具未能加载。');
      startup.setMode(mode);
      retry();
    } catch (error) { status.textContent = '无法切换运行模式。' + message(error); }
  }
  function retry() {
    if (startup && startup.portable) location.reload();
    else location.replace('index.html');
  }
  function show(detail) {
    page.hidden = false;
    var app = byId('app');
    if (app) {
      app.hidden = true;
      var atlas = byId('celestialAtlas');
      if (atlas) atlas.hidden = true;
      document.documentElement.setAttribute('data-qicheng-recovery', '');
    }
    var current = startup && startup.mode || detail && detail.mode || 'auto';
    var effective = startup && startup.effective || detail && detail.effective || current;
    var features = startup && startup.features || {};
    var limited = Object.keys(features).filter(function (key) { return !features[key]; });
    var compatibleAttempt = !!detail && effective === 'compat';
    var incompatible = effective === 'compat' || limited.length > 0 || detail && (
      detail.name === 'SyntaxError' || /not a function|not supported|unexpected token/i.test(detail.message));
    if (compatibleAttempt) byId('recoveryReason').textContent =
      '启程已尝试兼容方案，仍未能启动。请先导出本地数据，再联网重新加载或升级浏览器。';
    else if (incompatible) byId('recoveryReason').textContent =
      '浏览器可能缺少启程需要的能力。可以先尝试兼容模式，或导出本地资料后再处理。';
    else if (detail && (detail.stage === 'launcher' || detail.name === 'TypeError' && /fetch|module/i.test(detail.message))) {
      byId('recoveryReason').textContent = '部分启动资源没有准备好。联网后可重新加载，也可以先备份本地数据。';
    }
    var compat = byId('recoveryCompat');
    compat.hidden = !startup || current === 'compat' || compatibleAttempt;
    compat.classList.toggle('recovery-primary', !compat.hidden && !!incompatible);
    page.toggleAttribute('data-single-retry', compat.hidden);
    var retryLink = byId('retryStartup');
    retryLink.classList.toggle('recovery-primary', compat.hidden || !incompatible);
    if (!compat.hidden && !incompatible) compat.before(retryLink);
    byId('recoveryAuto').hidden = !startup || current !== 'compat';
    byId('recoveryStandard').hidden = !startup || current === 'standard' || effective !== 'compat';
    var version = document.querySelector('meta[name="qicheng-version"]').getAttribute('content');
    byId('recoveryDiagnostics').value = [
      '启程版本 ' + version,
      '运行模式 ' + modeNames[current] + ' / 当前方案 ' + modeNames[effective],
      '启动阶段 ' + (detail && detail.stage || '未知'),
      '错误详情 ' + (detail ? detail.name + ' · ' + detail.message : '没有可用的启动错误记录。'),
      '浏览器 ' + navigator.userAgent,
      '网络状态 ' + (navigator.onLine ? '浏览器报告联网' : '浏览器报告离线'),
      '缺少能力 ' + (limited.join(', ') || '未检测到')
    ].join('\n');
    byId('recoveryTitle').focus();
  }

  byId('retryStartup').onclick = function (event) { event.preventDefault(); retry(); };
  byId('recoveryCompat').onclick = function () { changeMode('compat'); };
  byId('recoveryAuto').onclick = function () { changeMode('auto'); };
  byId('recoveryStandard').onclick = function () { changeMode('standard'); };
  byId('recoveryCopy').onclick = function () {
    var input = byId('recoveryDiagnostics');
    var report = byId('recoveryCopyStatus');
    function fallback() {
      input.focus();
      input.select();
      var copied = false;
      try { copied = document.execCommand('copy'); } catch (error) { /* The text remains selected. */ }
      report.textContent = copied ? '已复制诊断信息。' : '诊断信息已选中，请使用系统复制命令。';
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(input.value).then(function () { report.textContent = '已复制诊断信息。'; }, fallback);
    } else fallback();
  };
  byId('exportEmergency').onclick = function () {
    return operate(function () {
      status.textContent = '正在读取本地资料…';
      return readRaw().then(function (raw) {
        if (!Object.keys(raw).length && window.QICHENG_EMBEDDED && window.QICHENG_EMBEDDED.draft) {
          raw = Object.assign(Object.create(null), window.QICHENG_EMBEDDED.records, {current: window.QICHENG_EMBEDDED.draft});
        }
        if (!Object.keys(raw).length) throw new Error('没有可导出的本地数据。');
        return loadTools().then(function (api) { return api.makeBackup(raw); }).then(function (data) {
          download(data, false);
        }, function () { return encodeRaw(raw).then(function (data) { download(data, true); }); });
      });
    }, status, '无法导出。');
  };
  byId('restoreEmergency').onclick = function () {
    return operate(function () {
      status.textContent = '正在打开备份校验工具…';
      return loadTools().then(function (api) {
        return api.bindRestore(byId('emergencyRestorePanel'), retry);
      }).then(function () { status.textContent = ''; });
    }, status, '当前无法安全恢复。请保留备份，联网重新加载后再试。');
  };
  byId('clearEmergency').onclick = function () {
    if (busy || !clearStep.hidden) return;
    clearStep.hidden = false;
    clearText.value = '';
    clearConfirm.disabled = true;
    clearStatus.textContent = '';
    this.setAttribute('aria-expanded', 'true');
    clearText.focus();
  };
  clearText.oninput = function () { clearConfirm.disabled = clearText.value !== '清除本地数据'; };
  byId('recoveryClearCancel').onclick = function () {
    if (busy) return;
    clearStep.hidden = true;
    clearText.value = '';
    byId('clearEmergency').setAttribute('aria-expanded', 'false');
    byId('clearEmergency').focus();
  };
  clearStep.onsubmit = function (event) {
    event.preventDefault();
    if (clearStep.hidden || clearText.value !== '清除本地数据') return;
    return operate(function () {
      clearText.value = '';
      clearConfirm.disabled = true;
      clearStatus.textContent = '正在创建并校验清除前的保护快照…';
      return loadTools().then(function (api) { return api.clearWorkspace(); }).then(function () {
        retry();
      });
    }, clearStatus, '无法安全清除，已保留本地数据。');
  };

  ['exportEmergency', 'restoreEmergency', 'clearEmergency', 'recoveryCopy'].forEach(function (id) { byId(id).disabled = false; });
  window.QichengRecovery = show;
  if (!page.hidden) show(startup && startup.lastFailure());
})();
