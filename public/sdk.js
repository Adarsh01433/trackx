(function () {
  try {
    var script = document.currentScript;
    if (!script) return;
    var apiKey = script.getAttribute('data-api-key');
    var apiUrl = script.getAttribute('data-api-url') || (script.src ? new URL(script.src).origin : window.location.origin);
    if (!apiKey) return;

    var origFetch = window.fetch ? window.fetch.bind(window) : null;

    function send(payload) {
      try {
        if (!origFetch) return;
        origFetch(apiUrl.replace(/\/+$/, '') + '/api/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-trackx-key': apiKey },
          body: JSON.stringify(
            Object.assign(
              {
                apiKey: apiKey,
                platform: 'web',
                screen: window.location.pathname,
                device: navigator.userAgent.slice(0, 120),
                os: navigator.platform || 'Web',
                appVersion: '1.0.0',
              },
              payload
            )
          ),
        }).catch(function () {});
      } catch (e) {}
    }

    window.addEventListener('error', function (e) {
      send({
        type: 'js_error',
        message: e.message || 'Window Error',
        stack: (e.error && e.error.stack) || e.filename + ':' + e.lineno + ':' + e.colno,
      });
    });

    window.addEventListener('unhandledrejection', function (e) {
      var r = e.reason;
      send({
        type: 'js_error',
        message: (r && r.message) || String(r || 'Unhandled Rejection'),
        stack: (r && r.stack) || '',
      });
    });

    window.TrackX = {
      captureError: function (err) {
        var e = err instanceof Error ? err : new Error(String(err));
        send({ type: 'js_error', message: e.message, stack: e.stack || '' });
      },
    };
  } catch (e) {}
})();
