import {showQichengDialog} from './browser-dialog.js';
function confirmDialog60(title, message, label, {danger=false,cancelLabel='取消'}={}) {
  const dialog = document.getElementById('confirmDialog');
  if (!dialog || dialog.open) return Promise.resolve(false);
  const opener = document.activeElement;
  const cancel = document.getElementById('confirmCancel');
  const accept = document.getElementById('confirmAccept');
  document.getElementById('confirmTitle').textContent = title;
  document.getElementById('confirmMessage').textContent = message;
  cancel.textContent = cancelLabel;
  accept.textContent = label;
  accept.classList.toggle('danger-button',danger);
  accept.classList.toggle('primary',!danger);
  dialog.returnValue = 'cancel';
  return new Promise((resolve,reject)=>{
    const closed=()=>{
      if (opener?.isConnected) opener.focus({preventScroll:true});
      resolve(dialog.returnValue === 'confirm');
    };
    dialog.addEventListener('close',closed,{once:true});
    try {
      showQichengDialog(dialog);
      cancel.focus();
    } catch (error) {
      dialog.removeEventListener('close',closed);
      reject(error);
    }
  });
}

export {confirmDialog60};
