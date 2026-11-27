import { z } from 'zod';

const HTML_OR_SCRIPT_REGEX =
  /<\s*\/?\s*(script|iframe|object|embed|svg|img|style|link|meta|body|html|div|span|form|input|a)\b[^>]*>|javascript\s*:|on(?:error|load|click|mouseover|focus)\s*=/i;

export function containsHtmlOrScript(value: string): boolean {
  return HTML_OR_SCRIPT_REGEX.test(value);
}

const safeText = (maxLen: number, fieldName: string) =>
  z
    .string()
    .max(maxLen, `${fieldName} exceeds maximum length of ${maxLen} characters`)
    .refine((val) => !containsHtmlOrScript(val), {
      message: `${fieldName} contains disallowed HTML or script tags`,
    });

export const trackPayloadSchema = z.object({
  apiKey: z.string().min(1).max(200).optional(),
  type: z.enum(['js_error', 'native_crash', 'api_error', 'ui_error']).default('js_error'),
  platform: z.enum(['web', 'capacitor', 'react-native', 'unknown']).default('unknown'),
  message: safeText(5000, 'message').min(1, 'message is required'),
  stack: safeText(20000, 'stack').nullable().optional(),
  screen: safeText(200, 'screen').nullable().optional(),
  device: safeText(300, 'device').nullable().optional(),
  os: safeText(200, 'os').nullable().optional(),
  appVersion: safeText(100, 'appVersion').nullable().optional(),
  userId: safeText(200, 'userId').nullable().optional(),
  breadcrumbs: z.array(z.record(z.string(), z.unknown())).max(50).optional(),
  logs: z.array(z.record(z.string(), z.unknown())).max(100).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const logsPayloadSchema = z.object({
  apiKey: z.string().min(1).max(200).optional(),
  level: z.enum(['info', 'warn', 'error', 'debug']).default('info'),
  message: safeText(5000, 'message'),
  screen: safeText(200, 'screen').nullable().optional(),
  timestamp: z.string().max(100).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const heartbeatPayloadSchema = z.object({
  apiKey: z.string().min(1).max(200).optional(),
  appVersion: safeText(100, 'appVersion').nullable().optional(),
  status: z.enum(['alive', 'up', 'down']).optional(),
  isAlive: z.boolean().optional().default(true),
  latencyMs: z.number().min(0).max(600000).optional(),
  latency_ms: z.number().min(0).max(600000).optional(),
  screen: safeText(200, 'screen').nullable().optional(),
});

