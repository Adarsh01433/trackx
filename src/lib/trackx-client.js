'use client';

const HEARTBEAT_INTERVAL_MS = 30000; // 30 seconds
const MAX_BREADCRUMBS = 20;
const MAX_RETRIES = 3;
const QUEUE_KEY = 'trackx_queue';

const _state = {
  apiKey: '',
  apiUrl: '',
  platform: 'web',
  initialized: false,
  originalFetch: null,
  originalConsoleError: null,
  heartbeatTimer: null,
  breadcrumbs: [],
  recentLogs: [],
  lastDeadClickAt: 0,
};

function detectPlatform() {
  try {
    if (typeof window !== 'undefined' && window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function') {
      if (window.Capacitor.isNativePlatform()) return 'capacitor';
    }
    if (typeof navigator !== 'undefined' && navigator.product === 'ReactNative') {
      return 'react-native';
    }
    const g = typeof global !== 'undefined' ? global : typeof window !== 'undefined' ? window : {};
    if (g.ErrorUtils && typeof g.ErrorUtils.setGlobalHandler === 'function') {
      return 'react-native';
    }
  } catch {
    // Ignore
  }
  return 'web';
}

function addBreadcrumb(category, message, data = {}) {
  try {
    _state.breadcrumbs.push({
      category,
      message: String(message).slice(0, 300),
      screen: typeof window !== 'undefined' ? window.location?.pathname || '/' : '/',
      data,
      timestamp: new Date().toISOString(),
    });
    if (_state.breadcrumbs.length > MAX_BREADCRUMBS) {
      _state.breadcrumbs = _state.breadcrumbs.slice(-MAX_BREADCRUMBS);
    }
  } catch {
    // Ignore
  }
}

function addRecentLog(level, message) {
  try {
    _state.recentLogs.push({
      level,
      message: String(message).slice(0, 500),
      screen: typeof window !== 'undefined' ? window.location?.pathname || '/' : '/',
      timestamp: new Date().toISOString(),
    });
    if (_state.recentLogs.length > 30) {
      _state.recentLogs = _state.recentLogs.slice(-30);
    }
  } catch {
    // Ignore
  }
}

function readOfflineQueue() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeOfflineQueue(items) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(QUEUE_KEY, JSON.stringify((items || []).slice(-100)));
  } catch {
    // Ignore
  }
}

function enqueueOffline(endpoint, body) {
  try {
    const q = readOfflineQueue();
    q.push({ endpoint, body });
    writeOfflineQueue(q);
  } catch {
    // Ignore
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function postWithRetry(endpoint, body) {
  try {
    if (!_state.apiKey || !_state.apiUrl) return false;
    const fetchFn = _state.originalFetch || (typeof window !== 'undefined' ? window.fetch.bind(window) : null);
    if (!fetchFn) return false;

    const url = `${_state.apiUrl}${endpoint}`;
    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      try {
        const res = await fetchFn(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-trackx-key': _state.apiKey,
          },
          body: JSON.stringify(body),
        });
        if (res.ok) return true;
        if (res.status >= 400 && res.status < 500) return true; // Do not retry client errors
      } catch {
        // Network error - retry
      }
      if (attempt < MAX_RETRIES - 1) {
        await sleep(400 * Math.pow(2, attempt));
      }
    }
    return false;
  } catch {
    return false;
  }
}

async function flushOfflineQueue() {
  try {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const q = readOfflineQueue();
    if (!q.length) return;
    const remaining = [];
    for (let i = 0; i < q.length; i++) {
      const ok = await postWithRetry(q[i].endpoint, q[i].body);
      if (!ok) {
        remaining.push(...q.slice(i));
        break;
      }
    }
    writeOfflineQueue(remaining);
  } catch {
    // Ignore
  }
}

async function safeSend(endpoint, payload) {
  try {
    if (typeof window === 'undefined' || !_state.apiKey || !_state.apiUrl) return;

    const basePayload = {
      apiKey: _state.apiKey,
      platform: _state.platform,
      screen: window.location?.pathname || '/',
      device: navigator.userAgent?.slice(0, 120) || 'Web Browser',
      os: navigator.platform || 'Web',
      appVersion: '1.0.0',
      ...payload,
    };

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      enqueueOffline(endpoint, basePayload);
      return;
    }

    const ok = await postWithRetry(endpoint, basePayload);
    if (!ok) {
      enqueueOffline(endpoint, basePayload);
    } else {
      flushOfflineQueue();
    }
  } catch {
    // Never crash host app
  }
}

/**
 * Send heartbeat ping and measure fetch latency_ms.
 */
export async function sendHeartbeat() {
  try {
    if (typeof window === 'undefined' || !_state.apiKey || !_state.apiUrl) return;
    const fetchFn = _state.originalFetch || window.fetch.bind(window);
    const start = performance.now ? performance.now() : Date.now();
    const screen = window.location?.pathname || '/';

    await fetchFn(`${_state.apiUrl}/api/heartbeat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-trackx-key': _state.apiKey,
      },
      body: JSON.stringify({
        apiKey: _state.apiKey,
        status: 'alive',
        isAlive: true,
        latency_ms: Math.max(1, Math.round((performance.now ? performance.now() : Date.now()) - start)),
        screen,
        appVersion: '1.0.0',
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
    addRecentLog('error', err.message || 'Unknown error');
    safeSend('/api/track', {
      type: context.type || 'js_error',
      message: (err.message || 'Unknown error').slice(0, 5000),
      stack: (context.stack || err.stack || '').slice(0, 20000),
      breadcrumbs: [..._state.breadcrumbs],
      logs: [..._state.recentLogs],
      ...(context.screen ? { screen: context.screen } : {}),
      ...(context.metadata ? { metadata: context.metadata } : {}),
    });
  } catch {
    // Never crash host app
  }
}

function setupNavigationBreadcrumbs() {
  try {
    if (typeof window === 'undefined' || typeof history === 'undefined') return;
    const wrapHistory = (method) => {
      const orig = history[method];
      if (typeof orig !== 'function') return;
      history[method] = function (...args) {
        try {
          const nextUrl = args[2] ? String(args[2]) : window.location.pathname;
          addBreadcrumb('navigation', `Navigated to ${nextUrl}`);
        } catch {
          // Ignore
        }
        return orig.apply(this, args);
      };
    };
    wrapHistory('pushState');
    wrapHistory('replaceState');
    window.addEventListener('popstate', () => {
      addBreadcrumb('navigation', `Navigated to ${window.location.pathname}`);
    });
  } catch {
    // Ignore
  }
}

function setupXhrWrapper() {
  try {
    if (typeof window === 'undefined' || typeof XMLHttpRequest === 'undefined') return;
    const origOpen = XMLHttpRequest.prototype.open;
    const origSend = XMLHttpRequest.prototype.send;

    XMLHttpRequest.prototype.open = function (method, url) {
      this._trackxMeta = { method: String(method || 'GET').toUpperCase(), url: String(url || '') };
      return origOpen.apply(this, arguments);
    };

    XMLHttpRequest.prototype.send = function () {
      const startedAt = Date.now();
      const meta = this._trackxMeta || { method: 'GET', url: '' };
      const isTrackX =
        meta.url.includes('/api/track') || meta.url.includes('/api/logs') || meta.url.includes('/api/heartbeat');

      if (!isTrackX) {
        this.addEventListener('loadend', () => {
          try {
            const latencyMs = Date.now() - startedAt;
            addBreadcrumb('http', `XHR ${meta.method} ${meta.url} (${this.status}) - ${latencyMs}ms`);
            if (this.status >= 400 || this.status === 0) {
              safeSend('/api/track', {
                type: 'api_error',
                message: `XHR ${meta.method} ${meta.url} failed with status ${this.status}`,
                stack: `ApiError: XHR ${meta.method} ${meta.url} (${this.status}) - ${latencyMs}ms`,
                breadcrumbs: [..._state.breadcrumbs],
                logs: [..._state.recentLogs],
                metadata: { url: meta.url, method: meta.method, statusCode: this.status, latencyMs },
              });
            } else if (latencyMs > 1000) {
              safeSend('/api/track', {
                type: 'api_error',
                message: `Slow API: ${meta.method} ${meta.url} (${latencyMs}ms)`,
                stack: `SlowApiError: ${meta.method} ${meta.url} took ${latencyMs}ms (>1000ms)`,
                breadcrumbs: [..._state.breadcrumbs],
                logs: [..._state.recentLogs],
                metadata: { issueKind: 'slow_api', url: meta.url, method: meta.method, statusCode: this.status, latencyMs },
              });
            }
          } catch {
            // Ignore
          }
        });
      }
      return origSend.apply(this, arguments);
    };
  } catch {
    // Ignore
  }
}

/**
 * @param {{ apiKey?: string; apiUrl?: string }} [options]
 */
export function initTrackX({ apiKey = '', apiUrl = '' } = {}) {
  try {
    if (typeof window === 'undefined') return { captureError, sendHeartbeat };
    if (!apiKey) return { captureError, sendHeartbeat };
    const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const isDebug = window.location.search.includes('trackx_debug=1');
    if (isLocalhost && !isDebug) return { captureError, sendHeartbeat };

    _state.platform = detectPlatform();
    _state.apiKey = apiKey;
    _state.apiUrl = (apiUrl || window.location.origin).replace(/\/+$/, '');

    if (_state.initialized) return { captureError, sendHeartbeat };
    _state.initialized = true;

    _state.originalFetch = window.fetch.bind(window);
    addBreadcrumb('init', `TrackX initialized on ${_state.platform} (${window.location.pathname})`);

    // Online listener to flush offline queue
    window.addEventListener('online', () => {
      flushOfflineQueue();
    });

    // 1. Global JS errors & unhandled rejections
    if (_state.platform === 'react-native') {
      const g = typeof global !== 'undefined' ? global : window;
      if (g.ErrorUtils && typeof g.ErrorUtils.getGlobalHandler === 'function') {
        const prev = g.ErrorUtils.getGlobalHandler();
        g.ErrorUtils.setGlobalHandler((err, isFatal) => {
          captureError(err, { type: isFatal ? 'native_crash' : 'js_error' });
          if (typeof prev === 'function') prev(err, isFatal);
        });
      }
    } else {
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
        if (typeof prevOnError === 'function') return prevOnError.apply(this, arguments);
        return false;
      };

      const prevOnUnhandled = window.onunhandledrejection;
      window.onunhandledrejection = function (e) {
        try {
          const reason = e?.reason;
          const err = reason instanceof Error ? reason : new Error(reason?.message || String(reason || 'Unhandled Promise'));
          captureError(err, { type: 'js_error' });
        } catch {
          // Ignore
        }
        if (typeof prevOnUnhandled === 'function') return prevOnUnhandled.apply(this, arguments);
      };
    }

    // 2. console.error override
    if (typeof console !== 'undefined' && typeof console.error === 'function') {
      _state.originalConsoleError = console.error;
      console.error = function (...args) {
        try {
          const errArg = args.find((a) => a instanceof Error);
          const msg = args.map((a) => (a instanceof Error ? a.message : String(a))).join(' ');
          addRecentLog('error', msg);
          if (errArg) {
            captureError(errArg, { type: 'js_error', metadata: { source: 'console.error' } });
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

    // 3. Fetch wrapper (>=400 api_error + >1000ms slow_api + breadcrumbs)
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
        if (!isTrackXRequest && res) {
          const latencyMs = Date.now() - startedAt;
          addBreadcrumb('http', `${method} ${url} (${res.status}) - ${latencyMs}ms`);
          if (res.status >= 400) {
            safeSend('/api/track', {
              type: 'api_error',
              message: `API ${method} ${url} failed with status ${res.status}`,
              stack: `ApiError: ${method} ${url} (${res.status}) - ${latencyMs}ms`,
              breadcrumbs: [..._state.breadcrumbs],
              logs: [..._state.recentLogs],
              metadata: { url, method, statusCode: res.status, latencyMs },
            });
          } else if (latencyMs > 1000) {
            safeSend('/api/track', {
              type: 'api_error',
              message: `Slow API: ${method} ${url} (${latencyMs}ms)`,
              stack: `SlowApiError: ${method} ${url} took ${latencyMs}ms (>1000ms)`,
              breadcrumbs: [..._state.breadcrumbs],
              logs: [..._state.recentLogs],
              metadata: { issueKind: 'slow_api', url, method, statusCode: res.status, latencyMs },
            });
          }
        }
        return res;
      } catch (err) {
        if (!isTrackXRequest) {
          const latencyMs = Date.now() - startedAt;
          addBreadcrumb('http', `${method} ${url} FAILED - ${latencyMs}ms`);
          safeSend('/api/track', {
            type: 'api_error',
            message: `API ${method} ${url} network error: ${err?.message || 'Failed to fetch'}`,
            stack: err?.stack || `ApiError: ${method} ${url} network failure`,
            breadcrumbs: [..._state.breadcrumbs],
            logs: [..._state.recentLogs],
            metadata: { url, method, statusCode: 0, latencyMs },
          });
        }
        throw err;
      }
    };

    // 4. XHR wrapper + Navigation breadcrumbs
    setupXhrWrapper();
    setupNavigationBreadcrumbs();

    // 5. Performance page load measurement
    if (typeof window !== 'undefined' && typeof performance !== 'undefined') {
      const reportLoadTime = () => {
        try {
          const nav = performance.getEntriesByType?.('navigation')?.[0];
          const loadTimeMs = nav ? Math.round(nav.loadEventEnd || nav.duration || 0) : 0;
          if (loadTimeMs > 0) {
            safeSend('/api/logs', {
              level: loadTimeMs > 3000 ? 'warn' : 'info',
              message: `Page ${window.location.pathname} loaded in ${loadTimeMs}ms`,
              timestamp: new Date().toISOString(),
              metadata: { loadTimeMs, platform: _state.platform },
            });
            if (loadTimeMs > 3000) {
              safeSend('/api/track', {
                type: 'ui_error',
                message: `Slow page load on ${window.location.pathname}: ${loadTimeMs}ms (>3000ms)`,
                stack: `PerformanceError: slow_api / slow_load (${loadTimeMs}ms)`,
                breadcrumbs: [..._state.breadcrumbs],
                logs: [..._state.recentLogs],
                metadata: { uiIssueType: 'slow_load', issueKind: 'slow_api', loadTimeMs },
              });
            }
          }
        } catch {
          // Ignore
        }
      };
      if (document.readyState === 'complete') reportLoadTime();
      else window.addEventListener('load', reportLoadTime, { once: true });
    }

    // 6. Click breadcrumbs & dead click detection (2s)
    if (typeof document !== 'undefined') {
      document.addEventListener(
        'click',
        (e) => {
          try {
            const target = e.target?.closest?.('button, a, [role="button"], input[type="submit"]');
            if (!target || target.disabled) return;

            const label = (
              target.innerText ||
              target.getAttribute?.('aria-label') ||
              target.tagName ||
              'button'
            )
              .trim()
              .slice(0, 50);

            addBreadcrumb('click', `User clicked "${label}"`);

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
                  safeSend('/api/track', {
                    type: 'ui_error',
                    message: `Dead click on "${label}" at ${window.location.pathname}`,
                    stack: `UIError: dead_click\n    at ${window.location.pathname} (${label})`,
                    breadcrumbs: [..._state.breadcrumbs],
                    logs: [..._state.recentLogs],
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

    // 7. Auto-Heartbeat every 30 seconds
    flushOfflineQueue();
    sendHeartbeat();
    if (_state.heartbeatTimer) clearInterval(_state.heartbeatTimer);
    _state.heartbeatTimer = setInterval(() => {
      sendHeartbeat();
    }, HEARTBEAT_INTERVAL_MS);

    return { captureError, sendHeartbeat };
  } catch {
    return { captureError, sendHeartbeat };
  }
}
