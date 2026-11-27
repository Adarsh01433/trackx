'use client';

let _state = {
  apiKey: '',
  apiUrl: '',
  initialized: false,
  originalFetch: null,
  originalConsoleError: null,
  lastDeadClickAt: 0,
};

function safeSend(payload) {
  try {
    if (typeof window === 'undefined' || !_state.apiKey || !_state.apiUrl) return;
    const fetchFn = _state.originalFetch || window.fetch.bind(window);
    fetchFn(`${_state.apiUrl.replace(/\/+$/, '')}/api/track`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-trackx-key': _state.apiKey,
      },
      body: JSON.stringify({
        apiKey: _state.apiKey,
        platform: 'web',
        screen: window.location?.pathname || '/',
        device: navigator.userAgent?.slice(0, 120) || 'Web Browser',
        os: navigator.platform || 'Web',
        appVersion: '1.0.0',
        ...payload,
      }),
    }).catch(() => {});
  } catch {
    // Never crash host app
  }
}

/**
 * @param {unknown} error
 * @param {{ type?: string; stack?: string; screen?: string; metadata?: Record<string, unknown> }} [context]
 */
export function captureError(error, context = {}) {
  try {
    const err = error instanceof Error ? error : new Error(String(error || 'Unknown error'));
    safeSend({
      type: context.type || 'js_error',
      message: (err.message || 'Unknown error').slice(0, 5000),
      stack: (context.stack || err.stack || '').slice(0, 20000),
      ...(context.screen ? { screen: context.screen } : {}),
      ...(context.metadata ? { metadata: context.metadata } : {}),
    });
  } catch {
    // Never crash host app
  }
}

/**
 * @param {{ apiKey?: string; apiUrl?: string; enableInDev?: boolean }} [options]
 */
export function initTrackX({ apiKey = '', apiUrl = '', enableInDev = true } = {}) {
  try {
    if (typeof window === 'undefined') return { captureError };
    if (!apiKey) return { captureError };
    if (!enableInDev && window.location.hostname === 'localhost') return { captureError };

    _state.apiKey = apiKey;
    _state.apiUrl = (apiUrl || window.location.origin).replace(/\/+$/, '');

    if (_state.initialized) return { captureError };
    _state.initialized = true;

    // Preserve original fetch before wrapping
    _state.originalFetch = window.fetch.bind(window);

    // 1. Global synchronous JS errors
    const prevOnError = window.onerror;
    window.onerror = function (msg, url, line, col, error) {
      try {
        captureError(error || new Error(String(msg || 'Window Error')), {
          type: 'js_error',
          stack: error?.stack || `${url || ''}:${line || 0}:${col || 0}`,
        });
      } catch {
        // Ignore
      }
      if (typeof prevOnError === 'function') {
        return prevOnError.apply(this, arguments);
      }
      return false;
    };

    // 2. Unhandled Promise rejections
    const prevOnUnhandled = window.onunhandledrejection;
    window.onunhandledrejection = function (e) {
      try {
        const reason = e?.reason;
        const err = reason instanceof Error ? reason : new Error(reason?.message || String(reason || 'Unhandled Promise'));
        captureError(err, { type: 'js_error' });
      } catch {
        // Ignore
      }
      if (typeof prevOnUnhandled === 'function') {
        return prevOnUnhandled.apply(this, arguments);
      }
    };

    // 3. console.error override (send Error instances to /api/track)
    if (typeof console !== 'undefined' && typeof console.error === 'function') {
      _state.originalConsoleError = console.error;
      console.error = function (...args) {
        try {
          const errArg = args.find((a) => a instanceof Error);
          if (errArg) {
            captureError(errArg, {
              type: 'js_error',
              metadata: { source: 'console.error' },
            });
          }
        } catch {
          // Ignore
        }
        try {
          _state.originalConsoleError.apply(console, args);
        } catch {
          // Ignore
        }
      };
    }

    // 4. Fetch wrapper (capture failed API calls with status >= 400)
    window.fetch = async function (...args) {
      const startedAt = Date.now();
      const input = args[0];
      const init = args[1] || {};
      const url = typeof input === 'string' ? input : input?.url || '';
      const method = (init.method || (typeof input !== 'string' && input?.method) || 'GET').toUpperCase();
      const isTrackXRequest =
        url.includes('/api/track') || url.includes('/api/logs') || url.includes('/api/heartbeat');

      try {
        const res = await _state.originalFetch(...args);
        if (!isTrackXRequest && res && res.status >= 400) {
          const latencyMs = Date.now() - startedAt;
          safeSend({
            type: 'api_error',
            message: `API ${method} ${url} failed with status ${res.status}`,
            stack: `ApiError: ${method} ${url} (${res.status}) - ${latencyMs}ms`,
            metadata: { url, method, statusCode: res.status, latencyMs },
          });
        }
        return res;
      } catch (err) {
        if (!isTrackXRequest) {
          const latencyMs = Date.now() - startedAt;
          safeSend({
            type: 'api_error',
            message: `API ${method} ${url} network error: ${err?.message || 'Failed to fetch'}`,
            stack: err?.stack || `ApiError: ${method} ${url} network failure`,
            metadata: { url, method, statusCode: 0, latencyMs },
          });
        }
        throw err;
      }
    };

    // 5. Dead click tracker (button/link clicked but no DOM mutation or navigation in 2s)
    if (typeof document !== 'undefined') {
      document.addEventListener(
        'click',
        (e) => {
          try {
            const target = e.target?.closest?.('button, a, [role="button"], input[type="submit"]');
            if (!target || target.disabled) return;

            const startUrl = window.location.href;
            let domChanged = false;

            const observer =
              typeof MutationObserver !== 'undefined'
                ? new MutationObserver(() => {
                    domChanged = true;
                  })
                : null;

            if (observer && document.body) {
              observer.observe(document.body, { childList: true, subtree: true, attributes: true });
            }

            setTimeout(() => {
              try {
                if (observer) observer.disconnect();
                const navigated = window.location.href !== startUrl;
                const now = Date.now();
                if (!domChanged && !navigated && now - _state.lastDeadClickAt > 5000) {
                  _state.lastDeadClickAt = now;
                  const label = (
                    target.innerText ||
                    target.getAttribute?.('aria-label') ||
                    target.tagName ||
                    'button'
                  )
                    .trim()
                    .slice(0, 50);

                  safeSend({
                    type: 'ui_error',
                    message: `Dead click on "${label}" at ${window.location.pathname}`,
                    stack: `UIError: dead_click\n    at ${window.location.pathname} (${label})`,
                    metadata: { uiIssueType: 'dead_click', component: label },
                  });
                }
              } catch {
                // Ignore
              }
            }, 2000);
          } catch {
            // Ignore
          }
        },
        true
      );
    }

    return { captureError };
  } catch {
    return { captureError };
  }
}
