function showQichengDialog(dialog) {
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else window.QichengOpenFallbackDialog(dialog);
}
export { showQichengDialog };
