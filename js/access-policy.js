const accessPolicyPath = 'data/resources/access-ratify.json';
const accessPolicyModes = ['open','blacklist','whitelist'];
const initialAccessPolicy = Object.freeze({
  mode:'open', blacklist:Object.freeze([]), whitelist:Object.freeze([])
});

function normalizeAccessName(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function validateAccessPolicy(value) {
  if (!value || !accessPolicyModes.includes(value.mode) ||
      !Array.isArray(value.blacklist) || !Array.isArray(value.whitelist)) {
    throw new Error('访问配置格式无效。');
  }
  const clean = {mode:value.mode,blacklist:[],whitelist:[]};
  for (const list of ['blacklist','whitelist']) {
    const names = value[list].map(normalizeAccessName);
    if (names.some(name=>!name) || new Set(names).size !== names.length) {
      throw new Error('名单包含空白、无效或重复姓名。');
    }
    clean[list] = names;
  }
  return clean;
}

function allowsAccessName(policy, value) {
  const name = normalizeAccessName(value);
  if (!name) return false;
  if (policy.mode === 'open') return true;
  if (policy.mode === 'blacklist') return !policy.blacklist.includes(name);
  return policy.mode === 'whitelist' && policy.whitelist.includes(name);
}

export {accessPolicyPath,accessPolicyModes,initialAccessPolicy,normalizeAccessName,validateAccessPolicy,allowsAccessName};
