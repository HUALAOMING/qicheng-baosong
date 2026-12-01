import {qcIconPaths} from './ui-icons.js';
/* No storage, routing or boot side effects. All user content uses textContent. */
let qcNextId = 0;
const qcUid = () => 'qc-' + (++qcNextId);
function qcNode(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}
function qcIcon(name = 'content') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'qc-icon'); svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', qcIconPaths[name] || qcIconPaths.content); svg.append(path); return svg;
}
function qcButton({label, variant = 'secondary', icon, disabled = false, onClick} = {}) {
  const button = qcNode('button', 'qc-button qc-button--' + variant); button.type = 'button'; button.disabled = disabled;
  if (icon) button.append(qcIcon(icon)); button.append(qcNode('span', '', label || ''));
  if (onClick) button.addEventListener('click', onClick); return button;
}
function qcStatus(text, tone = 'neutral') {
  const element = qcNode('span', 'qc-status'); element.dataset.tone = tone; element.setAttribute('role', 'status'); element.setAttribute('aria-atomic', 'true');
  element.append(qcIcon(tone === 'success' ? 'check' : 'about'), qcNode('span', '', text)); return element;
}
function qcCopy(title, note, labelId) {
  const copy = qcNode('span', 'qc-row-copy'), label = qcNode('span', 'qc-row-title', title);
  if (labelId) label.id = labelId;
  copy.append(label);
  if (note) {
    const hint = qcNode('span', 'qc-row-note', note);
    if (labelId) hint.id = labelId + '-hint';
    copy.append(hint);
  }
  return copy;
}
function qcSwitch({label, note, icon, value = false, disabled = false, onChange, persist, onError} = {}) {
  const element = qcNode('label', 'qc-row qc-row--setting'), labelId = qcUid();
  if (icon) element.append(qcIcon(icon)); element.append(qcCopy(label, note, labelId));
  const visual = qcNode('span', 'qc-switch'), input = qcNode('input'); input.type = 'checkbox'; input.setAttribute('role', 'switch'); input.checked = !!value;
  input.setAttribute('aria-labelledby', labelId);
  if (note) input.setAttribute('aria-describedby', labelId + '-hint');
  visual.append(input, qcNode('span', 'qc-switch-track')); element.append(visual);
  let locked = !!disabled, busy = false, current = !!value, alive = true;
  const paint = () => {input.checked = current; input.disabled = locked || busy; element.setAttribute('aria-disabled', String(locked || busy)); element.setAttribute('aria-busy', String(busy));};
  async function setValue(next, {notify = false, save = false} = {}) {
    if (busy || !alive) return false;
    const previous = current; current = !!next; paint();
    try {
      if (notify) onChange?.(current);
      if (save && persist) {busy = true; paint(); await persist(current);}
      return true;
    } catch (error) {
      current = previous; if (alive) {paint(); if (notify) onChange?.(current); onError?.(error);} return false;
    } finally {busy = false; if (alive) paint();}
  }
  const change = () => {void setValue(input.checked, {notify:true, save:true});};
  input.addEventListener('change', change); paint();
  return {element, input, get value() {return current;}, setValue, setDisabled(next) {locked = !!next; paint();}, destroy() {alive = false; input.removeEventListener('change', change);}};
}
function qcChoice({label, options, value, onChange, kind = 'segmented', panels = []} = {}) {
  const element = qcNode('div', 'qc-choice' + (kind === 'tabs' ? ' qc-choice--tabs' : ''));
  const tabs = kind === 'tabs', attr = tabs ? 'aria-selected' : 'aria-checked';
  element.setAttribute('role', tabs ? 'tablist' : 'radiogroup'); element.setAttribute('aria-label', label);
  const thumb = qcNode('span', 'qc-choice-thumb'); thumb.setAttribute('aria-hidden', 'true'); element.append(thumb);
  const buttons = options.map((option, index) => {
    const button = qcNode('button', '', option.label); button.type = 'button'; button.id = qcUid(); button.dataset.value = String(option.value); button.disabled = !!option.disabled;
    button.setAttribute('role', tabs ? 'tab' : 'radio');
    if (tabs && panels[index]) {const panel = panels[index]; panel.id ||= qcUid(); panel.setAttribute('role', 'tabpanel'); panel.setAttribute('aria-labelledby', button.id); panel.tabIndex = 0; button.setAttribute('aria-controls', panel.id);}
    element.append(button); return button;
  });
  let current = buttons.find(b => b.dataset.value === String(value) && !b.disabled) || buttons.find(b => !b.disabled);
  const position = (animate = false) => {
    if (!current || !element.isConnected) return;
    thumb.style.transition = animate === true ? '' : 'none';
    thumb.style.width = current.offsetWidth + 'px';
    thumb.style.transform = 'translateX(' + current.offsetLeft + 'px)';
  };
  const paint = (animate = false) => {
    buttons.forEach((b, i) => {const selected = b === current; b.setAttribute(attr, String(selected)); b.tabIndex = selected ? 0 : -1; if (tabs && panels[i]) panels[i].hidden = !selected;});
    position(animate);
  };
  function setValue(next, {notify = false} = {}) {
    const target = buttons.find(b => b.dataset.value === String(next) && !b.disabled); if (!target) return false;
    const changed = current !== target; current = target; paint(changed && notify); if (changed && notify) onChange?.(target.dataset.value); return true;
  }
  function click(event) {const button = event.target.closest('button'); if (buttons.includes(button)) setValue(button.dataset.value, {notify:true});}
  function keydown(event) {
    const enabled = buttons.filter(b => !b.disabled), index = enabled.indexOf(document.activeElement); if (index < 0 || !enabled.length) return;
    let next;
    if (event.key === 'Home') next = 0; else if (event.key === 'End') next = enabled.length - 1;
    else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % enabled.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + enabled.length) % enabled.length; else return;
    event.preventDefault(); const target = enabled[next]; setValue(target.dataset.value, {notify:true}); target.focus();
  }
  element.addEventListener('click', click); element.addEventListener('keydown', keydown);
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(position) : null; observer?.observe(element);
  window.addEventListener('resize', position); paint();
  return {element, get value() {return current?.dataset.value;}, setValue, refresh:position, destroy() {observer?.disconnect(); window.removeEventListener('resize', position); element.removeEventListener('click', click); element.removeEventListener('keydown', keydown);}};
}
function qcGroup({title, actions = [], rows = []} = {}) {
  const element = qcNode('section', 'qc-group'), head = qcNode('header', 'qc-group-head'), heading = qcNode('h3', '', title); heading.id = qcUid(); element.setAttribute('aria-labelledby', heading.id);
  head.append(heading); const toolbar = qcNode('div', 'qc-group-actions'); toolbar.append(...actions); head.append(toolbar);
  const list = qcNode('ul', 'qc-list'); rows.forEach(row => {const li = qcNode('li'); li.append(row.element || row); list.append(li);}); element.append(head, list); return element;
}
function qcRow({title, note, icon, href, status, control, onNavigate} = {}) {
  const row = qcNode(href ? 'a' : 'div', 'qc-row');
  if (href) {row.href = qcSafeHref(href); if (onNavigate) row.addEventListener('click', event => {if (qcPlainClick(event)) {event.preventDefault(); onNavigate();}});}
  if (icon) row.append(qcIcon(icon)); row.append(qcCopy(title, note));
  const end = qcNode(control && !href ? 'div' : 'span', 'qc-row-end'); if (status) end.append(qcNode('span', '', status));
  if (href) {const arrow = qcIcon('right'); arrow.classList.add('qc-disclosure'); end.append(arrow);}
  if (!href && control) {
    row.classList.add('qc-row--control');
    end.append(control.element || control);
  }
  row.append(end); return row;
}
function qcSafeHref(href) {
  const url = new URL(href, document.baseURI); return ['http:', 'https:', 'file:'].includes(url.protocol) ? url.href : '#';
}
function qcPlainClick(event) {return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;}
function qcBreadcrumb({items = [], label = '路径', overflowLabel = label === 'Path' ? 'Show parent paths' : '展开上级路径', onNavigate, onBack, onUp, maxVisible = 4} = {}) {
  const element = qcNode('nav', 'qc-breadcrumb'); element.setAttribute('aria-label', label); let path = items;
  function link(item, index, current = false) {
    const node = qcNode(current ? 'span' : 'a', '', item.label); node.title = item.label;
    if (current) node.setAttribute('aria-current', 'page'); else {node.href = qcSafeHref(item.href || '#'); node.addEventListener('click', event => {if (onNavigate && qcPlainClick(event)) {event.preventDefault(); onNavigate(item, index);}});}
    return node;
  }
  function render(next = path) {
    path = next; element.replaceChildren(); const list = qcNode('ol'); element.append(list);
    if (!path.length) return;
    const limit = Math.max(3, maxVisible), collapsed = path.length > limit;
    const indices = collapsed ? [0, -1, ...path.map((_, i) => i).slice(-(limit - 2))] : path.map((_, i) => i);
    indices.forEach((index, position) => {
      const li = qcNode('li'); if (position) {const arrow = qcIcon('right'); arrow.classList.add('qc-disclosure'); li.append(arrow);}
      if (index < 0) {
        const details = qcNode('details', 'qc-crumb-collapse'), summary = qcNode('summary', '', '…'); summary.setAttribute('aria-label', overflowLabel);
        const pop = qcNode('div', 'qc-crumb-overflow'); path.slice(1, -(limit - 2)).forEach((item, i) => {const anchor = link(item, i + 1); anchor.addEventListener('click', () => {details.open = false;}); pop.append(anchor);});
        details.addEventListener('keydown', event => {if (event.key === 'Escape') {details.open = false; summary.focus();}}); details.addEventListener('focusout', event => {if (!details.contains(event.relatedTarget)) details.open = false;}); details.append(summary, pop); li.append(details);
      } else li.append(link(path[index], index, index === path.length - 1)); list.append(li);
    });
  }
  render(); return {element, setItems:render, back() {onBack?.();}, up() {if (path.length > 1) onUp?.(path[path.length - 2]);}};
}
function qcMenu({label = '更多操作', items = []} = {}) {
  const element = qcNode('div', 'qc-menu'), panel = qcNode('div', 'qc-menu-panel'); panel.id = qcUid(); panel.hidden = true; panel.setAttribute('role', 'menu'); panel.setAttribute('aria-label', label);
  const trigger = qcButton({label, icon:'more'}); trigger.setAttribute('aria-haspopup', 'menu'); trigger.setAttribute('aria-expanded', 'false'); trigger.setAttribute('aria-controls', panel.id);
  const buttons = items.map(item => {const b = qcButton({label:item.label, disabled:item.disabled, onClick:() => {close(true); item.onSelect?.();}}); b.className = item.danger ? 'qc-danger-text' : ''; b.setAttribute('role', 'menuitem'); b.tabIndex = -1; if (item.icon) b.prepend(qcIcon(item.icon)); panel.append(b); return b;});
  const enabled = () => buttons.filter(b => !b.disabled);
  function close(restore = false) {panel.hidden = true; trigger.setAttribute('aria-expanded', 'false'); if (restore) trigger.focus();}
  function open(last = false) {panel.hidden = false; trigger.setAttribute('aria-expanded', 'true'); const candidates = enabled(); (last ? candidates[candidates.length - 1] : candidates[0])?.focus();}
  trigger.addEventListener('click', () => panel.hidden ? open() : close());
  const outside = event => {if (!element.contains(event.target)) close();};
  document.addEventListener('pointerdown', outside);
  element.addEventListener('focusout', event => {if (!element.contains(event.relatedTarget)) close();});
  element.addEventListener('keydown', event => {
    if (event.key === 'Escape') {event.preventDefault(); close(true); return;}
    if (event.key === 'Tab') {close(); return;}
    if (!['ArrowDown','ArrowUp','Home','End'].includes(event.key)) return;
    event.preventDefault(); if (panel.hidden) {open(event.key === 'ArrowUp'); return;}
    const candidates = enabled(), i = candidates.indexOf(document.activeElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? candidates.length - 1 : (i + (event.key === 'ArrowUp' ? -1 : 1) + candidates.length) % candidates.length;
    candidates[next]?.focus();
  });
  element.append(trigger, panel); return {element, trigger, open, close, destroy() {document.removeEventListener('pointerdown', outside);}};
}
function qcDialog({title, message, confirmLabel = '确认', cancelLabel = '取消', danger = false, onConfirm} = {}) {
  const element = qcNode('dialog', 'qc-scope qc-dialog'), heading = qcNode('h2', '', title);
  const description = message?.nodeType === 1 ? message : qcNode('p', '', message);
  heading.id = qcUid(); description.id = qcUid();
  element.setAttribute('aria-labelledby', heading.id); element.setAttribute('aria-describedby', description.id); element.setAttribute('aria-modal', 'true'); element.setAttribute('role', 'dialog'); element.tabIndex = -1;
  const error = qcNode('p', 'qc-error'); error.setAttribute('role', 'alert'); error.hidden = true;
  const actions = qcNode('div', 'qc-dialog-actions'), cancel = qcButton({label:cancelLabel, onClick:() => close()}), accept = qcButton({label:confirmLabel, variant:danger ? 'danger' : 'primary', onClick:confirm});
  const singleAction = cancelLabel === null;
  if (!singleAction) actions.append(cancel);
  actions.append(accept); element.append(heading, description, error, actions);
  let opener, scrim, busy = false, siblings = [], mode;
  function isolate() {siblings = [...document.body.children].filter(node => node !== element && node !== scrim).map(node => [node, node.getAttribute('aria-hidden'), node.hasAttribute('inert')]); siblings.forEach(([node]) => {node.setAttribute('aria-hidden','true'); node.setAttribute('inert','');});}
  function cleanup() {scrim?.remove(); scrim = null; siblings.forEach(([node, aria, inert]) => {if (aria === null) node.removeAttribute('aria-hidden'); else node.setAttribute('aria-hidden', aria); if (!inert) node.removeAttribute('inert');}); siblings = []; if (opener?.isConnected) opener.focus();}
  function close() {
    if (busy || !element.hasAttribute('open')) return;
    if (mode === 'native') element.close();
    else {element.removeAttribute('open'); element.dispatchEvent(new Event('close'));}
  }
  async function confirm() {if (busy) return; busy = true; accept.disabled = true; cancel.disabled = true; element.setAttribute('aria-busy','true'); try {await onConfirm?.(); busy = false; close();} catch (failure) {error.textContent = failure.message || String(failure); error.hidden = false; error.tabIndex = -1; error.focus();} finally {busy = false; accept.disabled = false; cancel.disabled = false; element.setAttribute('aria-busy','false');}}
  function open({forceFallback = false} = {}) {
    if (element.hasAttribute('open')) return; opener = document.activeElement; error.hidden = true; if (!element.isConnected) document.body.append(element);
    if (!forceFallback && typeof element.showModal === 'function') {mode = 'native'; element.showModal();}
    else {mode = 'fallback'; scrim = qcNode('div','qc-dialog-scrim'); document.body.append(scrim); element.setAttribute('open',''); isolate();}
    (singleAction ? accept : cancel).focus();
  }
  element.addEventListener('close', cleanup);
  const dismiss = () => singleAction ? confirm() : close();
  element.addEventListener('cancel', event => {event.preventDefault(); dismiss();});
  element.addEventListener('keydown', event => {
    if (event.key === 'Escape') {event.preventDefault(); dismiss();}
    if (event.key !== 'Tab') return;
    const nodes = [...element.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),a[href],[tabindex="0"]')];
    if (!nodes.length) {event.preventDefault(); element.focus(); return;}
    if (event.shiftKey && (document.activeElement === nodes[0] || !nodes.includes(document.activeElement))) {event.preventDefault(); nodes[nodes.length - 1].focus();}
    else if (!event.shiftKey && (document.activeElement === nodes[nodes.length - 1] || !nodes.includes(document.activeElement))) {event.preventDefault(); nodes[0].focus();}
  });
  return {element, open, close, destroy() {busy = false; close(); element.remove();}};
}
function qcField({label, name, value = '', type = 'text', options, hint, disabled = false, onChange} = {}) {
  const element = qcNode('label','qc-field'), control = qcNode(options ? 'select' : 'input','qc-input'); control.name = name; control.disabled = disabled;
  if (options) options.forEach(option => {const node = qcNode('option','',option.label); node.value = option.value; control.append(node);});
  else {control.type = type; control.autocomplete = 'off';}
  control.value = value; element.append(qcNode('span','',label),control);
  if (hint) {const text = qcNode('span','qc-hint',hint); text.id = qcUid(); control.setAttribute('aria-describedby',text.id); element.append(text);}
  const error = qcNode('span','qc-error'); error.id = qcUid(); error.hidden = true; element.append(error);
  control.addEventListener('change', () => onChange?.(control.value));
  return {element, control, setError(message = '') {error.textContent = message; error.hidden = !message; control.setAttribute('aria-invalid',String(!!message)); control.setAttribute('aria-describedby', [element.querySelector('.qc-hint')?.id, message ? error.id : ''].filter(Boolean).join(' '));}};
}
function qcCheckbox({label, value = false, disabled = false, onChange} = {}) {
  const element = qcNode('label','qc-check'), input = qcNode('input'); input.type = 'checkbox'; input.checked = value; input.disabled = disabled;
  element.append(input,qcNode('span','',label)); input.addEventListener('change', () => onChange?.(input.checked)); return {element,input};
}
function qcSlider({label, min = 0, max = 100, step = 1, value = 50, onChange} = {}) {
  const element = qcNode('label','qc-field'), input = qcNode('input','qc-range'), output = qcNode('output','qc-hint',value); input.type = 'range'; input.min = min; input.max = max; input.step = step; input.value = value; input.id = qcUid(); output.htmlFor = input.id;
  element.append(qcNode('span','',label),input,output); input.addEventListener('input', () => {output.value = input.value; onChange?.(Number(input.value));}); return {element,input};
}
function qcEmpty({title, message, action} = {}) {const element = qcNode('div','qc-empty'); element.append(qcIcon('folder'),qcNode('h3','',title),qcNode('p','',message)); if (action) element.append(action); return element;}
function qcDisclosure({title, note, icon, content} = {}) {
  const element = qcNode('details','qc-disclosure-group'), summary = qcNode('summary','qc-row');
  if (icon) summary.append(qcIcon(icon)); summary.append(qcCopy(title,note));
  const indicator = qcIcon('right'); indicator.classList.add('qc-disclosure'); summary.append(indicator);
  const body = qcNode('div','qc-disclosure-content'); if (typeof content === 'string') body.textContent = content; else if (content) body.append(content);
  element.append(summary,body); return element;
}
export {qcButton, qcStatus, qcSwitch, qcChoice, qcGroup, qcRow, qcBreadcrumb, qcMenu, qcDialog, qcField, qcCheckbox, qcSlider, qcEmpty, qcIcon, qcDisclosure};
