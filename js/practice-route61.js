const practiceBankRoot61 = 'question-bank';
const practiceHistoryRoot61 = 'quiz-history';

function practiceBankRoute61(level, ...ids) {
  return practiceBankRoot61 + ':' + level + '/' + ids.map(encodeURIComponent).join('/');
}

function practiceHistoryRoute61(id) {
  return practiceHistoryRoot61 + ':' + encodeURIComponent(id);
}

function parsePracticeRoute61(route) {
  if (route === practiceBankRoot61) return {kind:'library'};
  if (route === practiceHistoryRoot61) return {kind:'history'};
  const decode = value => {
    try { return decodeURIComponent(value); } catch { return ''; }
  };
  if (route.startsWith(practiceHistoryRoot61 + ':')) {
    const id = decode(route.slice(practiceHistoryRoot61.length + 1));
    return id ? {kind:'attempt',id} : {kind:'history'};
  }
  if (!route.startsWith(practiceBankRoot61 + ':')) return null;
  const [kind, ...params] = route.slice(practiceBankRoot61.length + 1).split('/');
  const ids = params.map(decode);
  if (ids.some(id => !id)) return {kind:'library'};
  if (kind === 'subject' && ids.length === 1) return {kind,id:ids[0]};
  if (kind === 'bank' && ids.length === 1) return {kind,id:ids[0]};
  if (kind === 'pack' && ids.length === 2) return {kind,bankId:ids[0],id:ids[1]};
  return {kind:'library'};
}

export {practiceBankRoute61, practiceHistoryRoute61, parsePracticeRoute61};
