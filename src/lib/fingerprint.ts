import crypto from 'crypto';

/**
 * Normalize dynamic values (UUIDs, numbers, timestamps) in error messages
 * so identical errors group reliably into a single Issue.
 */
function normalizeMessage(message: string): string {
  return message
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<uuid>')
    .replace(/\b\d{4,}\b/g, '<num>')
    .trim()
    .slice(0, 300);
}

/**
 * Extract the top meaningful stack frame (file + line) if available.
 */
function extractTopStackFrame(stack?: string | null): string {
  if (!stack) return '';
  const lines = stack
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('at ') || l.includes('.js:') || l.includes('.tsx:') || l.includes('.ts:'));
  return lines[0] ? lines[0].slice(0, 200) : stack.split('\n')[0]?.trim().slice(0, 200) || '';
}

export function generateErrorFingerprint(type: string, message: string, stack?: string | null): string {
  const normalizedMsg = normalizeMessage(message || 'Unknown error');
  const topFrame = extractTopStackFrame(stack);
  const raw = `${type}::${normalizedMsg}::${topFrame}`;
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 32);
}

export function extractIssueTitle(message: string, type: string): string {
  const firstLine = (message || 'Unknown Error').split('\n')[0].trim();
  if (firstLine.length > 0) {
    return firstLine.length > 100 ? `${firstLine.slice(0, 97)}...` : firstLine;
  }
  return `${type.toUpperCase()} Error`;
}

