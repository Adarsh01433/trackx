/**
 * TrackX Universal SDK
 * Supports Web (Vanilla JS / React / Next.js), Capacitor (Ionic), and React Native / Expo
 * with automatic platform detection, offline queue, 3x retry, and crash-safe isolation.
 */

const DEFAULT_HEARTBEAT_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_BREADCRUMBS = 25;
const MAX_LOGS = 50;
const MAX_QUEUE_SIZE = 100;
const MAX_RETRIES = 3;
const QUEUE_STORAGE_KEY = 'trackx_offline_queue_v1';

let _config = {
  apiKey: '',
  dsn: '',
  baseUrl: '',
  appVersion: '1.0.0',
  userId: null,
  heartbeatIntervalMs: DEFAULT_HEARTBEAT_INTERVAL_MS,
  enableInDev: true,
  enabled: true,
};

let _platform = 'web'; // 'web' | 'capacitor' | 'react-native'
let _cachedDevice = { device: 'Unknown Device', os: 'Unknown OS' };
let _currentScreen = 'Unknown';
let _breadcrumbs = [];
let _recentLogs = [];
let _memoryQueue = [];
let _isFlushing = false;
let _heartbeatTimer = null;
let _initialized = false;
let _originalConsoleError = null;
let _originalErrorHandler = null;
let _lastDeadClickAt = 0;

function isDevEnvironment() {
  try {
    if (typeof __DEV__ !== 'undefined' && __DEV__) return true;
    if (typeof process !== 'undefined' && process.env && process.env.NODE_ENV === 'development') return true;
    if (typeof window !== 'undefined' && window.location) {
      const host = window.location.hostname;
      if (host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0') return true;
    }
  } catch {
    // Ignore
  }
  return false;
}

function resolveBaseUrl(dsn, baseUrl) {
  try {
    if (baseUrl) return String(baseUrl).replace(/\/+$/, '');
    if (dsn) {
      try {
        const url = new URL(dsn);
        return `${url.protocol}//${url.host}`;
      } catch {
        return String(dsn).replace(/\/api\/track.*$/, '').replace(/\/+$/, '');
      }
    }
    if (
      typeof window !== 'undefined' &&
      window.location &&
      window.location.origin &&
      !window.location.origin.startsWith('capacitor://') &&
      !window.location.origin.startsWith('ionic://')
    ) {
      return window.location.origin;
    }
  } catch {
    // Ignore
  }
  return '';
}

function detectPlatform() {
  try {
    const capGlobal = typeof window !== 'undefined' ? window.Capacitor : null;
    if (capGlobal && typeof capGlobal.isNativePlatform === 'function' && capGlobal.isNativePlatform()) {
      return 'capacitor';
    }
    const capCore = require('@capacitor/core');
    if (capCore && capCore.Capacitor && typeof capCore.Capacitor.isNativePlatform === 'function' && capCore.Capacitor.isNativePlatform()) {
      return 'capacitor';
    }
  } catch {
    // Not Capacitor
  }

  try {
    const globalObj = typeof global !== 'undefined' ? global : typeof window !== 'undefined' ? window : {};
    if (
      (typeof navigator !== 'undefined' && navigator.product === 'ReactNative') ||
      (globalObj.ErrorUtils && typeof globalObj.ErrorUtils.setGlobalHandler === 'function')
    ) {
      return 'react-native';
    }
    const RN = require('react-native');
    if (RN && RN.Platform) return 'react-native';
  } catch {
    // Not React Native
  }

  return 'web';
}

async function hydrateDeviceContext() {
  try {
    if (_platform === 'capacitor') {
      try {
        const { Device } = require('@capacitor/device');
        if (Device && typeof Device.getInfo === 'function') {
          const info = await Device.getInfo();
          _cachedDevice = {
            device: info.model || info.manufacturer || info.name || 'Capacitor Device',
            os: `${info.operatingSystem || info.platform || 'mobile'} ${info.osVersion || ''}`.trim(),
          };
        }
      } catch {
        _cachedDevice = { device: 'Capacitor Device', os: 'Mobile' };
      }

      try {
        const { App } = require('@capacitor/app');
        if (App && typeof App.getInfo === 'function') {
          const appInfo = await App.getInfo();
          if (appInfo && appInfo.version) {
            _config.appVersion = appInfo.version;
          }
        }
      } catch {
        // @capacitor/app not installed
      }
      return;
    }

    if (_platform === 'react-native') {
      try {
        const RN = require('react-native');
        if (RN && RN.Platform) {
          const constants = RN.Platform.constants || {};
          _cachedDevice = {
            device:
              constants.Model ||
              constants.Brand ||
              (RN.Platform.OS === 'ios' ? 'iPhone / iPad' : RN.Platform.OS === 'android' ? 'Android Device' : 'Mobile'),
            os: `${RN.Platform.OS} ${RN.Platform.Version || ''}`.trim(),
          };
        }
      } catch {
        _cachedDevice = { device: 'React Native Device', os: 'Mobile' };
      }
      return;
    }

    if (typeof navigator !== 'undefined') {
      _cachedDevice = {
        device: navigator.userAgent ? navigator.userAgent.slice(0, 80) : 'Web Browser',
        os: navigator.platform || 'Web',
      };
    }
  } catch {
    // Never crash host app
  }
}

function getDeviceContext() {
  return _cachedDevice;
}

// ============================================================================
// OFFLINE STORAGE QUEUE (localStorage / AsyncStorage / Memory Fallback)
// ============================================================================

function getAsyncStorage() {
  try {
    const mod = require('@react-native-async-storage/async-storage');
    return mod && (mod.default || mod);
  } catch {
    return null;
  }
}

async function readQueue() {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(QUEUE_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
      return [];
    }
    const asyncStorage = getAsyncStorage();
    if (asyncStorage && typeof asyncStorage.getItem === 'function') {
      const raw = await asyncStorage.getItem(QUEUE_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
      return [];
    }
  } catch {
    // Fallback to memory queue
  }
  return [..._memoryQueue];
}

async function writeQueue(items) {
  const trimmed = Array.isArray(items) ? items.slice(-MAX_QUEUE_SIZE) : [];
  _memoryQueue = trimmed;
  try {
    const serialized = JSON.stringify(trimmed);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(QUEUE_STORAGE_KEY, serialized);
      return;
    }
    const asyncStorage = getAsyncStorage();
    if (asyncStorage && typeof asyncStorage.setItem === 'function') {
      await asyncStorage.setItem(QUEUE_STORAGE_KEY, serialized);
    }
  } catch {
    // Memory fallback already updated
  }
}

async function enqueueOffline(endpoint, payload) {
  try {
    const queue = await readQueue();
    queue.push({ endpoint, payload, queuedAt: new Date().toISOString() });
    await writeQueue(queue);
  } catch {
    // Ignore
  }
}

function isOnline() {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return navigator.onLine;
    }
  } catch {
    // Ignore
  }
  return true;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(endpoint, payload) {
  if (!_config.baseUrl || !_config.apiKey) return { ok: false, retryable: false };

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      const res = await fetch(`${_config.baseUrl}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-trackx-key': _config.apiKey,
        },
        body: JSON.stringify({
          apiKey: _config.apiKey,
          platform: _platform,
          ...payload,
        }),
      });

      if (res.ok) {
        const data = await res.json().catch(() => ({ success: true }));
        return { ok: true, data };
      }

      // Do not retry 4xx client/auth/validation/rate-limit errors
      if (res.status >= 400 && res.status < 500) {
        return { ok: false, retryable: false };
      }
    } catch {
      // Network error: retry with exponential backoff
    }

    if (attempt < MAX_RETRIES - 1) {
      await sleep(500 * Math.pow(2, attempt));
    }
  }

  return { ok: false, retryable: true };
}

export async function flushQueue() {
  try {
    if (!_config.enabled || !_config.apiKey || !_config.baseUrl || _isFlushing || !isOnline()) return;
    _isFlushing = true;

    const queue = await readQueue();
    if (!queue.length) {
      _isFlushing = false;
      return;
    }

    const remaining = [];
    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      const result = await fetchWithRetry(item.endpoint, item.payload);
      if (!result.ok && result.retryable) {
        remaining.push(...queue.slice(i));
        break;
      }
    }

    await writeQueue(remaining);
  } catch {
    // Ignore
  } finally {
    _isFlushing = false;
  }
}

async function postJson(endpoint, payload) {
  try {
    if (!_config.enabled || !_config.apiKey || !_config.baseUrl) return null;

    if (!isOnline()) {
      await enqueueOffline(endpoint, payload);
      return null;
    }

    const result = await fetchWithRetry(endpoint, payload);
    if (result.ok) {
      flushQueue();
      return result.data;
    }

    if (result.retryable) {
      await enqueueOffline(endpoint, payload);
    }
    return null;
  } catch {
    return null;
  }
}

function pushBreadcrumb(category, message, data = {}) {
  try {
    _breadcrumbs.push({
      category,
      message,
      data,
      screen: _currentScreen,
      timestamp: new Date().toISOString(),
    });
    if (_breadcrumbs.length > MAX_BREADCRUMBS) {
      _breadcrumbs = _breadcrumbs.slice(-MAX_BREADCRUMBS);
    }
  } catch {
    // Ignore
  }
}

function pushRecentLog(level, message, metadata = {}) {
  try {
    _recentLogs.push({
      level,
      message: String(message),
      screen: _currentScreen,
      metadata,
      timestamp: new Date().toISOString(),
    });
    if (_recentLogs.length > MAX_LOGS) {
      _recentLogs = _recentLogs.slice(-MAX_LOGS);
    }
  } catch {
    // Ignore
  }
}

function setupWebAndCapacitorHooks() {
  try {
    if (typeof window === 'undefined') return;

    if (window.location && window.location.pathname) {
      _currentScreen = window.location.pathname;
    }

    window.addEventListener('online', () => {
      flushQueue();
    });

    const prevOnError = window.onerror;
    window.onerror = function (message, source, lineno, colno, error) {
      try {
        const err = error instanceof Error ? error : new Error(String(message || 'Window Error'));
        if (!err.stack && source) {
          err.stack = `Error: ${message}\n    at ${source}:${lineno || 0}:${colno || 0}`;
        }
        captureError(err, { type: 'js_error', source: 'window.onerror' });
      } catch {
        // Ignore
      }
      if (typeof prevOnError === 'function') {
        return prevOnError.apply(this, arguments);
      }
      return false;
    };

    window.addEventListener('unhandledrejection', (event) => {
      try {
        const reason = event && event.reason;
        const err =
          reason instanceof Error
            ? reason
            : new Error(typeof reason === 'string' ? reason : JSON.stringify(reason || 'Unhandled Promise Rejection'));
        captureError(err, { type: 'js_error', source: 'unhandledrejection' });
      } catch {
        // Ignore
      }
    });

    const checkPerformanceAndBlank = () => {
      try {
        const navEntries =
          typeof performance !== 'undefined' && performance.getEntriesByType
            ? performance.getEntriesByType('navigation')
            : [];
        if (navEntries && navEntries.length > 0) {
          const loadTimeMs = Math.round(navEntries[0].loadEventEnd || navEntries[0].duration || 0);
          if (loadTimeMs > 0) {
            log('info', `Page ${_currentScreen} loaded in ${loadTimeMs}ms`, { loadTimeMs });
            if (loadTimeMs > 2000) {
              trackUIError('slow_load', {
                screen: _currentScreen,
                loadTimeMs,
                message: `Slow page load on ${_currentScreen}: ${loadTimeMs}ms (>2000ms)`,
              });
            }
          }
        }
      } catch {
        // Ignore
      }

      setTimeout(() => {
        try {
          if (typeof document !== 'undefined' && document.body) {
            const textLen = (document.body.innerText || '').trim().length;
            const hasMedia = document.querySelector('img, svg, canvas, video, iframe');
            if (textLen === 0 && !hasMedia) {
              trackUIError('blank_screen', {
                screen: _currentScreen,
                message: `Blank screen detected on ${_currentScreen}`,
              });
            }
          }
        } catch {
          // Ignore
        }
      }, 1500);
    };

    if (typeof document !== 'undefined') {
      if (document.readyState === 'complete') {
        checkPerformanceAndBlank();
      } else {
        window.addEventListener('load', checkPerformanceAndBlank, { once: true });
      }

      document.addEventListener(
        'click',
        (e) => {
          try {
            const target =
              e.target && e.target.closest
                ? e.target.closest('button, a, [role="button"], input[type="submit"]')
                : null;
            if (!target || target.disabled) return;

            const startUrl = window.location.href;
            let domMutated = false;

            const observer =
              typeof MutationObserver !== 'undefined'
                ? new MutationObserver(() => {
                    domMutated = true;
                  })
                : null;

            if (observer && document.body) {
              observer.observe(document.body, { childList: true, subtree: true, attributes: true });
            }

            setTimeout(() => {
              try {
                if (observer) observer.disconnect();
                const urlChanged = window.location.href !== startUrl;
                const now = Date.now();
                if (!domMutated && !urlChanged && now - _lastDeadClickAt > 5000) {
                  _lastDeadClickAt = now;
                  const label = (
                    target.innerText ||
                    target.getAttribute('aria-label') ||
                    target.tagName ||
                    'element'
                  )
                    .trim()
                    .slice(0, 40);
                  trackUIError('dead_click', {
                    screen: _currentScreen,
                    component: label,
                    message: `Dead click detected on "${label}" at ${_currentScreen}`,
                  });
                }
              } catch {
                // Ignore
              }
            }, 600);
          } catch {
            // Ignore
          }
        },
        true
      );
    }
  } catch {
    // Ignore
  }
}

/**
 * Initialize TrackX Universal SDK.
 * @param {Object} options
 * @param {string} options.apiKey - Project API Key from TrackX dashboard
 * @param {string} [options.dsn] - Optional Project DSN URL
 * @param {string} [options.baseUrl] - Optional TrackX server URL
 * @param {string} [options.appVersion] - App version string (e.g. "1.0.0")
 * @param {string} [options.userId] - Optional initial user identifier
 * @param {number} [options.heartbeatIntervalMs] - Heartbeat interval (default 5 min)
 * @param {boolean} [options.enableInDev] - Enable tracking in dev mode (default true)
 */
export function initTrackX({
  apiKey,
  dsn = '',
  baseUrl = '',
  appVersion = '1.0.0',
  userId = null,
  heartbeatIntervalMs = DEFAULT_HEARTBEAT_INTERVAL_MS,
  enableInDev = true,
} = {}) {
  try {
    if (!apiKey) return;
    if (!enableInDev && isDevEnvironment()) {
      _config.enabled = false;
      return;
    }

    _platform = detectPlatform();
    _config = {
      apiKey,
      dsn,
      baseUrl: resolveBaseUrl(dsn, baseUrl),
      appVersion,
      userId,
      heartbeatIntervalMs,
      enableInDev,
      enabled: true,
    };

    hydrateDeviceContext();

    if (!_initialized) {
      _initialized = true;

      if (_platform === 'react-native') {
        const globalObj = typeof global !== 'undefined' ? global : typeof window !== 'undefined' ? window : {};
        if (globalObj.ErrorUtils && typeof globalObj.ErrorUtils.getGlobalHandler === 'function') {
          _originalErrorHandler = globalObj.ErrorUtils.getGlobalHandler();
          globalObj.ErrorUtils.setGlobalHandler((error, isFatal) => {
            try {
              captureError(error, {
                type: isFatal ? 'native_crash' : 'js_error',
                isFatal: Boolean(isFatal),
              });
            } catch {
              // Ignore
            }
            if (typeof _originalErrorHandler === 'function') {
              _originalErrorHandler(error, isFatal);
            }
          });
        }
      } else {
        setupWebAndCapacitorHooks();
      }

      if (typeof console !== 'undefined' && typeof console.error === 'function') {
        _originalConsoleError = console.error;
        console.error = (...args) => {
          try {
            const msg = args
              .map((a) =>
                a instanceof Error ? `${a.message}\n${a.stack}` : typeof a === 'object' ? JSON.stringify(a) : String(a)
              )
              .join(' ');
            pushRecentLog('error', msg);
            if (args[0] instanceof Error) {
              captureError(args[0], { type: 'js_error', source: 'console.error' });
            } else {
              log('error', msg);
            }
          } catch {
            // Ignore
          }
          if (typeof _originalConsoleError === 'function') {
            _originalConsoleError.apply(console, args);
          }
        };
      }
    }

    flushQueue();
    sendHeartbeat();
    if (_heartbeatTimer) clearInterval(_heartbeatTimer);
    _heartbeatTimer = setInterval(() => {
      sendHeartbeat();
    }, _config.heartbeatIntervalMs);
  } catch {
    // Never crash host app
  }
}

export function getPlatform() {
  return _platform;
}

export function closeTrackX() {
  try {
    if (_heartbeatTimer) {
      clearInterval(_heartbeatTimer);
      _heartbeatTimer = null;
    }
    _config.enabled = false;
  } catch {
    // Ignore
  }
}

export function setUser(userId) {
  try {
    _config.userId = userId ? String(userId) : null;
    pushBreadcrumb('auth', `User set to ${_config.userId || 'anonymous'}`);
  } catch {
    // Ignore
  }
}

export function setScreen(screenName, loadTimeMs) {
  try {
    const prev = _currentScreen;
    _currentScreen = screenName || 'Unknown';
    pushBreadcrumb('navigation', `Navigated from ${prev} to ${_currentScreen}`, {
      from: prev,
      to: _currentScreen,
      loadTimeMs,
    });

    if (typeof loadTimeMs === 'number') {
      log('info', `Screen ${_currentScreen} loaded in ${loadTimeMs}ms`, { loadTimeMs });
      if (loadTimeMs > 2000) {
        trackUIError('slow_load', {
          screen: _currentScreen,
          loadTimeMs,
          message: `Slow screen load on ${_currentScreen}: ${loadTimeMs}ms (>2000ms)`,
        });
      }
    }
  } catch {
    // Ignore
  }
}

export function addBreadcrumb(category, message, data = {}) {
  pushBreadcrumb(category, message, data);
}

export function captureError(error, context = {}) {
  try {
    const errObj = error instanceof Error ? error : new Error(String(error || 'Unknown error'));
    const { device, os } = getDeviceContext();

    return postJson('/api/track', {
      platform: _platform,
      type: context.type || 'js_error',
      message: (errObj.message || 'Unknown error').slice(0, 5000),
      stack: (errObj.stack || '').slice(0, 20000),
      screen: context.screen || _currentScreen,
      device: context.device || device,
      os: context.os || os,
      appVersion: context.appVersion || _config.appVersion,
      userId: context.userId || _config.userId,
      breadcrumbs: [..._breadcrumbs],
      logs: [..._recentLogs],
      metadata: context.metadata || {},
    });
  } catch {
    return Promise.resolve(null);
  }
}

export function captureMessage(message, level = 'info', context = {}) {
  try {
    if (level === 'error') {
      return captureError(new Error(String(message || 'Error')), context);
    }
    return log(level, message, context);
  } catch {
    return Promise.resolve(null);
  }
}

export function log(level = 'info', message = '', metadata = {}) {
  try {
    const normalizedLevel = ['info', 'warn', 'error', 'debug'].includes(level) ? level : 'info';
    const text = String(message || '').slice(0, 5000);
    pushRecentLog(normalizedLevel, text, metadata);
    return postJson('/api/logs', {
      level: normalizedLevel,
      message: text,
      screen: metadata.screen || _currentScreen,
      timestamp: new Date().toISOString(),
      metadata: { platform: _platform, ...metadata },
    });
  } catch {
    return Promise.resolve(null);
  }
}

export function trackUIError(uiIssueType, details = {}) {
  try {
    const { device, os } = getDeviceContext();
    const screen = details.screen || _currentScreen;
    const message = String(details.message || `UI Issue (${uiIssueType}) on ${screen}`).slice(0, 5000);

    pushBreadcrumb('ui_error', message, { uiIssueType, ...details });

    return postJson('/api/track', {
      platform: _platform,
      type: 'ui_error',
      message,
      stack: String(details.stack || `UIError: ${uiIssueType}\n    at ${screen} (${_platform} UI Monitor)`).slice(0, 20000),
      screen,
      device,
      os,
      appVersion: _config.appVersion,
      userId: _config.userId,
      breadcrumbs: [..._breadcrumbs],
      logs: [..._recentLogs],
      metadata: {
        uiIssueType,
        loadTimeMs: details.loadTimeMs,
        component: details.component,
        ...details,
      },
    });
  } catch {
    return Promise.resolve(null);
  }
}

export function trackApiCall(url, method = 'GET', latencyMs = 0, statusCode = 200, errorMessage = null) {
  try {
    if (statusCode >= 400 || errorMessage) {
      const { device, os } = getDeviceContext();
      return postJson('/api/track', {
        platform: _platform,
        type: 'api_error',
        message: String(errorMessage || `API ${method} ${url} failed with status ${statusCode}`).slice(0, 5000),
        stack: `ApiError: ${method} ${url} (${statusCode}) - ${latencyMs}ms`,
        screen: _currentScreen,
        device,
        os,
        appVersion: _config.appVersion,
        userId: _config.userId,
        breadcrumbs: [..._breadcrumbs],
        logs: [..._recentLogs],
        metadata: { url, method, latencyMs, statusCode },
      });
    }

    return log(latencyMs > 1000 ? 'warn' : 'info', `API ${method} ${url} (${statusCode}) in ${latencyMs}ms`, {
      url,
      method,
      latencyMs,
      statusCode,
    });
  } catch {
    return Promise.resolve(null);
  }
}

export function sendHeartbeat(latencyMs = 0) {
  try {
    return postJson('/api/heartbeat', {
      appVersion: _config.appVersion,
      isAlive: true,
      latencyMs,
    });
  } catch {
    return Promise.resolve(null);
  }
}

const TrackX = {
  initTrackX,
  getPlatform,
  closeTrackX,
  setUser,
  setScreen,
  addBreadcrumb,
  captureError,
  captureMessage,
  log,
  trackUIError,
  trackApiCall,
  sendHeartbeat,
  flushQueue,
};

export default TrackX;
