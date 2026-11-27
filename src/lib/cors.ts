import { NextRequest, NextResponse } from 'next/server';

const DEFAULT_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:8081',
  'http://localhost',
  'capacitor://localhost',
  'ionic://localhost',
];

function getAllowedOrigins(): string[] {
  const envOrigins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',')
        .map((o) => o.trim())
        .filter(Boolean)
    : [];
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ? [process.env.NEXT_PUBLIC_APP_URL.trim()] : [];
  return Array.from(new Set([...DEFAULT_ORIGINS, ...appUrl, ...envOrigins]));
}

export function isOriginAllowed(request: NextRequest): boolean {
  const origin = request.headers.get('origin');
  // Non-browser native clients (React Native, Expo, curl) do not send an Origin header
  if (!origin) return true;
  const allowed = getAllowedOrigins();
  if (allowed.includes(origin)) return true;

  // Also allow same-host origin
  const host = request.headers.get('host');
  if (host && (origin === `https://${host}` || origin === `http://${host}`)) {
    return true;
  }

  return false;
}

export function buildCorsHeaders(request: NextRequest): Record<string, string> {
  const origin = request.headers.get('origin');
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-trackx-key',
    Vary: 'Origin',
  };

  if (origin && isOriginAllowed(request)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }

  return headers;
}

export function corsOptionsResponse(request: NextRequest) {
  if (!isOriginAllowed(request)) {
    return new NextResponse(null, { status: 403 });
  }
  return new NextResponse(null, { status: 204, headers: buildCorsHeaders(request) });
}

export function jsonWithCors(
  request: NextRequest,
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {}
) {
  return NextResponse.json(data, {
    status,
    headers: {
      ...buildCorsHeaders(request),
      ...extraHeaders,
    },
  });
}
