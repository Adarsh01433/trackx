'use client';

export function initTrackX({ apiKey, apiUrl }) {
    if (typeof window === 'undefined') return;
    if (window.location.hostname === 'localhost') return;

    const sendError = (message, stack) => {
        fetch(`${apiUrl}/api/track`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                apiKey,
                type: 'js_error',
                message: String(message),
                stack: stack || '',
                screen: window.location.pathname,
                device: navigator.userAgent,
                os: navigator.platform,
                appVersion: '1.0.0',
                platform: 'web'
            })
        }).catch(() => { });
    };

    window.onerror = function (msg, url, line, col, error) {
        sendError(msg, error?.stack || `${url}:${line}:${col}`);
    };

    window.onunhandledrejection = function (e) {
        sendError(e.reason?.message || 'Unhandled Promise', e.reason?.stack);
    };
}