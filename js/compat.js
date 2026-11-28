/* Loaded before application code only when a required browser API is missing. */
(function () {
  'use strict';

  function define(target, name, value) {
    Object.defineProperty(target, name, {configurable: true, writable: true, value: value});
  }

  // The workspace uses structured data, dates, and binary attachments.
  function cloneValue(value, seen) {
    if (typeof value === 'symbol' || typeof value === 'function') throw new DOMException('无法复制此数据类型。', 'DataCloneError');
    if (value === null || typeof value !== 'object') return value;
    if (seen.has(value)) return seen.get(value);
    var copy, tag = Object.prototype.toString.call(value);
    if (tag === '[object Date]') copy = new Date(+value);
    else if (tag === '[object RegExp]') copy = new RegExp(value.source, value.flags);
    else if (tag === '[object File]') copy = new File([value], value.name, {type: value.type, lastModified: value.lastModified});
    else if (tag === '[object Blob]') copy = value.slice(0, value.size, value.type);
    else if (tag === '[object ArrayBuffer]') copy = value.slice(0);
    else if (ArrayBuffer.isView(value)) {
      var buffer = cloneValue(value.buffer, seen);
      copy = tag === '[object DataView]' ? new DataView(buffer, value.byteOffset, value.byteLength)
        : new value.constructor(buffer, value.byteOffset, value.length);
    } else if (tag === '[object Map]') {
      copy = new Map();
      seen.set(value, copy);
      value.forEach(function (item, key) { copy.set(cloneValue(key, seen), cloneValue(item, seen)); });
    } else if (tag === '[object Set]') {
      copy = new Set();
      seen.set(value, copy);
      value.forEach(function (item) { copy.add(cloneValue(item, seen)); });
    } else if (Array.isArray(value) || tag === '[object Object]') {
      copy = Array.isArray(value) ? new Array(value.length) : {};
      seen.set(value, copy);
      Object.keys(value).forEach(function (key) {
        Object.defineProperty(copy, key, {configurable: true, enumerable: true, writable: true, value: cloneValue(value[key], seen)});
      });
    } else throw new DOMException('无法复制此数据类型。', 'DataCloneError');
    seen.set(value, copy);
    return copy;
  }

  var stack = [];
  var focusSelector = 'button, input, select, textarea, a[href], summary, [tabindex], [contenteditable="true"]';
  var locking = false;
  function modal() { return stack[stack.length - 1]; }
  function focusable(dialog) {
    return Array.prototype.filter.call(dialog.querySelectorAll(focusSelector), function (element) {
      return !element.disabled && element.tabIndex >= 0 && element.getClientRects().length;
    });
  }
  function focusDialog(dialog) {
    var target = dialog.querySelector('[autofocus]') || focusable(dialog)[0] || dialog;
    target.focus();
  }
  function guardEvent(event) {
    var target = event.target;
    if (!target.closest) return;
    var blocked = target.closest('[inert]') || (modal() && !modal().contains(target));
    if (!blocked || (event.type === 'focusin' && locking)) return;
    if (event.type === 'focusin') {
      locking = true;
      if (modal() && !modal().closest('[inert]')) focusDialog(modal());
      else if (target.blur) target.blur();
      locking = false;
    }
    if (event.cancelable) event.preventDefault();
    event.stopImmediatePropagation();
  }
  function dialogKeys(event) {
    var active = modal();
    if (!active || !active.contains(event.target)) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (active.dispatchEvent(new Event('cancel', {cancelable: true}))) active.close();
    } else if (event.key === 'Tab') {
      var items = focusable(active);
      var first = items[0], last = items[items.length - 1];
      if (!first || (event.shiftKey ? document.activeElement === first : document.activeElement === last) ||
          items.indexOf(document.activeElement) === -1) {
        event.preventDefault();
        (event.shiftKey ? last || active : first || active).focus();
      }
    }
  }

  function openFallbackDialog(dialog) {
    if (dialog.hasAttribute('open')) return;
    var previous = document.activeElement;
    var placeholder = document.createComment('dialog');
    var backdrop = document.createElement('div');
    backdrop.className = 'browser-dialog-backdrop';
    backdrop.setAttribute('aria-hidden', 'true');
    dialog.before(placeholder);
    document.body.append(backdrop, dialog);
    dialog.classList.add('browser-dialog');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    if (!dialog.hasAttribute('tabindex')) dialog.tabIndex = -1;
    if (!('open' in dialog)) Object.defineProperty(dialog, 'open', {
      configurable: true,
      get: function () { return dialog.hasAttribute('open'); }
    });
    if (typeof dialog.returnValue !== 'string') dialog.returnValue = '';
    var depth = 20000 + stack.length * 2;
    backdrop.style.zIndex = depth;
    dialog.style.zIndex = depth + 1;
    document.body.classList.add('browser-dialog-lock');
    stack.push(dialog);
    dialog.setAttribute('open', '');
    var submitter;
    function rememberSubmitter(event) {
      var button = event.target.closest('button, input[type=submit]');
      if (button && button.type === 'submit' && button.form) {
        submitter = button;
        setTimeout(function () { if (submitter === button) submitter = null; }, 0);
      }
    }
    function submit(event) {
      var form = event.target;
      var button = event.submitter || submitter;
      if (event.defaultPrevented || (button && button.getAttribute('formmethod') || form.getAttribute('method')) !== 'dialog') return;
      event.preventDefault();
      dialog.close(button ? button.value : '');
    }
    define(dialog, 'close', function (value) {
      if (!dialog.open) return;
      if (value !== undefined) dialog.returnValue = String(value);
      dialog.removeAttribute('open');
      dialog.removeAttribute('aria-modal');
      dialog.classList.remove('browser-dialog');
      dialog.style.removeProperty('z-index');
      dialog.removeEventListener('click', rememberSubmitter, true);
      dialog.removeEventListener('submit', submit);
      stack.splice(stack.indexOf(dialog), 1);
      backdrop.remove();
      if (placeholder.isConnected) placeholder.replaceWith(dialog);
      else dialog.remove();
      if (!stack.length) document.body.classList.remove('browser-dialog-lock');
      if (previous && previous.isConnected) previous.focus();
      if (modal() && !modal().contains(document.activeElement)) focusDialog(modal());
      setTimeout(function () { dialog.dispatchEvent(new Event('close')); }, 0);
    });
    dialog.addEventListener('click', rememberSubmitter, true);
    dialog.addEventListener('submit', submit);
    focusDialog(dialog);
  }

  window.QichengInstallCompatibility = function (features) {
    if (!features.objectHasOwn) define(Object, 'hasOwn', function (object, key) {
      if (object == null) throw new TypeError('Invalid object');
      return Object.prototype.hasOwnProperty.call(object, key);
    });
    if (!features.arrayAt) define(Array.prototype, 'at', function (index) {
      if (this == null) throw new TypeError('Invalid array');
      var length = Math.min(Math.max(Math.floor(Number(this.length) || 0), 0), Number.MAX_SAFE_INTEGER);
      var offset = Math.trunc(Number(index) || 0);
      if (offset < 0) offset += length;
      return offset >= 0 && offset < length ? this[offset] : undefined;
    });
    if (!features.replaceAll) define(String.prototype, 'replaceAll', function (search, replacement) {
      if (this == null) throw new TypeError('Invalid string');
      var pattern = search;
      if (search instanceof RegExp) {
        if (!search.global) throw new TypeError('Expected a global RegExp');
      } else pattern = new RegExp(String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
      return String(this).replace(pattern, replacement);
    });
    if (!features.structuredClone) define(window, 'structuredClone', function (value) { return cloneValue(value, new Map()); });
    if (!features.randomUUID && window.crypto && crypto.getRandomValues) define(crypto, 'randomUUID', function () {
      var bytes = crypto.getRandomValues(new Uint8Array(16));
      bytes[6] = (bytes[6] & 15) | 64;
      bytes[8] = (bytes[8] & 63) | 128;
      var hex = Array.from(bytes, function (byte) { return ('0' + byte.toString(16)).slice(-2); }).join('');
      return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
    });
    if (!features.inert && !('inert' in HTMLElement.prototype)) {
      Object.defineProperty(HTMLElement.prototype, 'inert', {
        configurable: true,
        get: function () { return this.hasAttribute('inert'); },
        set: function (value) { this.toggleAttribute('inert', !!value); }
      });
      document.documentElement.setAttribute('data-inert-fallback', '');
    }
    if (!features.dialog) window.QichengOpenFallbackDialog = openFallbackDialog;
    if (!features.dialog || !features.inert) {
      ['focusin', 'click', 'pointerdown', 'keydown'].forEach(function (type) { document.addEventListener(type, guardEvent, true); });
      if (!features.dialog) document.addEventListener('keydown', dialogKeys, true);
    }
  };
})();
