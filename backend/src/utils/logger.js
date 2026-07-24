export function logInfo(scope, message, meta = {}) {
  console.log(formatLogLine('info', scope, message, meta));
}

export function logWarn(scope, message, meta = {}) {
  console.warn(formatLogLine('warn', scope, message, meta));
}

export function logError(scope, message, meta = {}) {
  console.error(formatLogLine('error', scope, message, meta));
}

export function maskText(value) {
  if (!value) return '';
  return `[text:${String(value).length} chars]`;
}

function formatLogLine(level, scope, message, meta) {
  const timestamp = new Date().toISOString();
  const serializedMeta = Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : '';

  return `[${timestamp}] [${level.toUpperCase()}] [${scope}] ${message}${serializedMeta}`;
}
