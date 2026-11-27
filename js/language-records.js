const LEGACY_LANGUAGE_ID = 'legacy-language';
const LANGUAGE_RECORD_LIMIT = 500;
function blankLanguageRecord (id = '') {
  return {id, languageLearning: '', certificates: ''};
}
function hasLanguageDetails ({languageLearning, certificates}) {
  return !!(languageLearning.trim() || certificates.trim());
}
function languageRecords (academics = {}) {
  const {languageLearning = '', certificates = '', entries = []} = academics || {};
  const legacy = {id: LEGACY_LANGUAGE_ID, languageLearning, certificates};
  return hasLanguageDetails(legacy) ? [legacy, ...entries] : entries;
}
function languageSummary (academics) {
  const rows = languageRecords(academics);
  return Object.fromEntries(['languageLearning', 'certificates'].map(key =>
    [key, rows.map(row => row[key]).filter(value => value.trim()).join('\n\n')]));
}

export { LEGACY_LANGUAGE_ID, LANGUAGE_RECORD_LIMIT, blankLanguageRecord, hasLanguageDetails, languageRecords, languageSummary };
