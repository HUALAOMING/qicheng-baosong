import {accessPolicyPath,initialAccessPolicy,normalizeAccessName,validateAccessPolicy,allowsAccessName} from './access-policy.js';
import {DATABASE_NAME} from './storage.js';
import {qcButton,qcField} from './ui-components.js';
import {tr,download} from './utils/helpers.js';
import {captureBackup60} from './safety60.js';
import {updateCelestialScene} from './celestial-motion.js';

function readAccessValue(key, validate) {
  try {
    return validate(JSON.parse(localStorage.getItem(key)));
  } catch {
    return null;
  }
}

function localAccessProfileKey() {
  return 'qicheng-access-profile:' + DATABASE_NAME;
}

function readAccessProfile() {
  return readAccessValue(localAccessProfileKey(), profile => {
    if (profile?.initialized !== true ||
        !['name','grade','school'].every(field=>normalizeAccessName(profile[field]))) return null;
    return profile;
  });
}

async function loadAccessPolicy() {
  // Portable documents keep their existing fully local startup contract.
  if (globalThis.QICHENG_STATIC) return initialAccessPolicy;
  const url = new URL(accessPolicyPath,document.baseURI);
  const cacheKey = 'qicheng-access-policy:' + url.pathname;
  const fallback = () => readAccessValue(cacheKey,validateAccessPolicy) || initialAccessPolicy;
  if (navigator.onLine === false) return fallback();
  url.searchParams.set('_',String(Date.now()));
  const controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),3500);
  try {
    const response = await fetch(url,{
      cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal
    });
    if (!response.ok) return fallback();
    const policy = validateAccessPolicy(await response.json());
    try { localStorage.setItem(cacheKey,JSON.stringify(policy)); }
    catch { /* Apply the validated policy for this launch even if disk storage is full. */ }
    return policy;
  } catch {
    return fallback();
  } finally {
    clearTimeout(timer);
  }
}

function accessScreen(state,title,message) {
  const main = document.createElement('main');
  main.className = 'qc-scope access-screen';
  main.dataset.accessScreen = state;
  const panel = document.createElement('section');
  panel.className = 'access-panel';
  const heading = document.createElement('h1');
  heading.id = 'accessHeading';
  heading.tabIndex = -1;
  heading.textContent = title;
  panel.setAttribute('aria-labelledby',heading.id);
  const intro = document.createElement('p');
  intro.className = 'access-note';
  intro.textContent = message;
  const status = document.createElement('p');
  status.className = 'qc-error';
  status.setAttribute('role','status');
  panel.append(heading,intro);
  main.append(panel);
  document.getElementById('app').replaceChildren(main);
  updateCelestialScene('access', main);
  heading.focus();
  return {panel,status};
}

function showAccessRestriction(startOver) {
  const {panel,status} = accessScreen('restricted',tr('访问受限','Access restricted'),
    tr('当前无法进入学习空间。你仍可导出本机学习资料。','The study space is unavailable. You can still export your local study data.'));
  const actions = document.createElement('div');
  actions.className = 'access-actions';
  const exportButton = qcButton({label:tr('导出本机学习资料','Export local study data'),variant:'primary',
    async onClick() {
      exportButton.disabled = true;
      status.textContent = '';
      try {
        const backup = await captureBackup60('访问受限时导出本机资料');
        download(JSON.stringify(backup),'application/json','启程-完整备份.json');
      } catch {
        status.textContent = tr('无法读取本机备份，请重试。','Could not read the local backup. Try again.');
      } finally {
        exportButton.disabled = false;
      }
    }});
  actions.append(exportButton,qcButton({label:tr('重新检查访问权限','Check access again'),onClick:()=>location.reload()}));
  if (startOver) actions.append(qcButton({label:tr('返回填写','Back to setup'),variant:'quiet',onClick:startOver}));
  panel.append(actions,status);
}

function showAccessSetup(policy,continueStartup,values = {}) {
  const {panel,status} = accessScreen('setup',tr('欢迎使用启程','Welcome to Qicheng'),
    tr('请填写以下信息以继续。信息仅保存在本机，姓名用于访问校验。已有学习资料会保留。','Fill in your details to continue. Your information stays on this device. Your name is used to check access, and your existing study data is kept.'));
  const form = document.createElement('form');
  form.className = 'access-form';
  form.autocomplete = 'off';
  const fields = [
    ['name',tr('姓名','Name')],
    ['grade',tr('年级','Grade')],
    ['school',tr('学校','School')]
  ].map(([name,label])=>qcField({name,label,value:values[name] || ''}));
  fields.forEach(field=>{
    field.control.required = true;
    field.control.addEventListener('input',()=>field.setError());
    form.append(field.element);
  });
  const submit = qcButton({label:tr('进入学习空间','Open study space'),variant:'primary'});
  submit.type = 'submit';
  form.append(submit,status);
  panel.append(form);
  form.onsubmit = event => {
    event.preventDefault();
    const entered = Object.fromEntries(fields.map(({control})=>[control.name,control.value.trim()]));
    const invalid = fields.find(({control})=>!entered[control.name]);
    if (invalid) {
      invalid.setError(tr('请填写此项。','Fill in this field.'));
      invalid.control.focus();
      return;
    }
    const existing = readAccessProfile();
    const profile = existing || {...entered,initialized:true};
    if (!allowsAccessName(policy,profile.name)) {
      showAccessRestriction(existing ? undefined : ()=>showAccessSetup(policy,continueStartup,entered));
      return;
    }
    if (!existing) {
      try { localStorage.setItem(localAccessProfileKey(),JSON.stringify(profile)); }
      catch {
        status.textContent = tr('无法保存本机资料。请允许此网站使用浏览器存储后重试。',
          'Could not save your details. Allow browser storage for this site and try again.');
        return;
      }
    }
    submit.disabled = true;
    continueStartup();
  };
}

export {loadAccessPolicy,readAccessProfile,showAccessSetup,showAccessRestriction};
