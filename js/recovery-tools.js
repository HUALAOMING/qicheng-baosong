import {storage, storageProjectRaw521} from './storage.js';
import {makeBackupEnvelope60} from './safety60.js';

const recoveryTools = {
  makeBackup(raw) {
    return storageProjectRaw521(raw, {withClock:true}).then(({records,clock}) =>
      makeBackupEnvelope60(records, clock, '启动恢复页完整备份'));
  },
  async bindRestore(panel, retry) {
    const bind = typeof bindRescue60 === 'function' ? bindRescue60 : (await import('./safety60-rescue.js')).bindRescue60;
    await bind(panel, retry);
  },
  async clearWorkspace() {
    await storage.replaceAll({__seedCleared:true}, {snapshotReason:'启动恢复页清除前',suspendFolder:true});
  }
};

export {recoveryTools};
