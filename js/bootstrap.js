window.QichengStartup.run(function () {
  return import('./app.js').then(function (application) { return application.boot(); });
});
