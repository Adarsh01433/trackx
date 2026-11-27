import { NextRequest, NextResponse } from 'next/server';

export function isOriginAllowed(request: NextRequest): boolean {
  // Allow all origins for /api/* SDK ingestion endpoints
  void request;
  return true;
}

export function buildCorsHeaders(request: NextRequest): Record<string, string> {
  const origin = request.headers.get('origin') || '*';
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-trackx-key',
    Vary: 'Origin',
  };
}

export function corsOptionsResponse(request: NextRequest) {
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
