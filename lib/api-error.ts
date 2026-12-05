export interface ApiError {
  message: string;
  statusCode?: number;
  code?: string;
  requestId?: string;
  method?: string;
  path?: string;
  retryAfter?: number;
  errors?: Record<string, string[]> | Array<{ field: string; message: string }>;
}

type RecordValue = Record<string, unknown>;
const record = (value: unknown): RecordValue =>
  value && typeof value === 'object' ? value as RecordValue : {};
const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined;

const REQUEST_FAILED = 'Something went wrong. Please try again.';
const UNAVAILABLE = 'This service is temporarily unavailable. Please try again later.';
const TECHNICAL_DETAILS = [
  /^(an? )?(unexpected |internal |unknown )?(server )?error( occurred)?[.!]?$/i,
  /^(?:(?:route|cannot)\s+)?(?:GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS)\s+(?:\/|https?:)/i,
  /^(?:route|endpoint)\b.*\bnot found\b/i,
  /^(?:no (?:access |refresh )?token provided|(?:invalid|expired|missing) (?:access |refresh )?token|missing authorization header|jwt (?:expired|malformed))\b/i,
  /^(?:HTTP(?:\/\d+(?:\.\d+)?)?\s+\d{3}\b|request failed with status code\b|network (?:error|request failed)\b|failed to fetch\b|timeout of \d+\s*ms\b)/i,
  /^(?:internal server error|bad gateway|service unavailable|gateway timeout|unexpected token|invalid input: expected|invalid response format|[\w]*error:|[<\[{])/i,
  /(?:https?:\/\/|\b(?:SQLSTATE|ECONN\w+|ENOTFOUND|ETIMEDOUT|EAI_AGAIN)\b|\r|\n)/i,
];

function safeMessage(value: unknown): string | undefined {
  const message = text(value);
  return message && !TECHNICAL_DETAILS.some((pattern) => pattern.test(message))
    ? message
    : undefined;
}

function fieldMessage(value: unknown): string | undefined {
  const message = text(value);
  if (!message) return;
  if (/^invalid input: expected .+, received undefined$/i.test(message)) return 'Required';
  return safeMessage(message) || 'Check this field';
}

function fieldIssues(value: unknown): ApiError['errors'] {
  if (Array.isArray(value)) {
    return value.flatMap((item) => {
      const issue = record(item);
      const field = text(issue.field);
      const message = fieldMessage(issue.message);
      return field && message ? [{ field, message }] : [];
    });
  }

  if (!value || typeof value !== 'object') return;
  return Object.fromEntries(Object.entries(record(value)).flatMap(([field, values]) => {
    const messages = (Array.isArray(values) ? values : [values]).flatMap((value) => {
      const message = fieldMessage(value);
      return message ? [message] : [];
    });
    return messages.length ? [[field, messages]] : [];
  }));
}

function validationMessage(errors: ApiError['errors']): string {
  const issues = Array.isArray(errors)
    ? errors
    : Object.entries(errors ?? {}).flatMap(([field, messages]) =>
        messages.map((message) => ({ field, message }))
      );
  return issues.slice(0, 2).map(({ field, message }) => {
    const name = field.split('.').filter(segment => /[a-z]/i.test(segment)).pop() || '';
    const words = name.replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/_/g, ' ').toLowerCase();
    const label = words === 'lga' ? 'LGA' : words.charAt(0).toUpperCase() + words.slice(1);
    const detail = message.replace(/\.$/, '');
    if (!label || detail.toLowerCase().startsWith(label.toLowerCase() + ' ')) return detail;
    return /^required$/i.test(detail) ? `${label} is required` : `${label}: ${detail}`;
  }).join('. ');
}

export function normalizeApiError(
  error: unknown,
  offline = false,
  fallback = REQUEST_FAILED
): ApiError {
  const source = record(error);
  const response = record(source.response);
  const data = record(response.data);
  const nested = record(data.error);
  const config = record(source.config);
  const headers = record(response.headers);
  const statusCode = typeof response.status === 'number' ? response.status
    : typeof source.statusCode === 'number' ? source.statusCode : undefined;
  const code = text(data.code) || text(nested.code) || text(source.code);
  const serverMessage = [data.message, nested.message, data.error, source.message, error]
    .map(safeMessage)
    .find(Boolean);
  const requestId = text(headers['x-request-id']) || text(headers['x-correlation-id']) || text(data.requestId) || text(source.requestId);
  let path: string | undefined;
  try {
    const url = text(config.url) || text(source.path);
    if (url) path = new URL(url, 'https://local.invalid').pathname;
  } catch {
    path = undefined;
  }
  const details: ApiError = {
    message: '', statusCode, code, requestId, path,
    method: (text(config.method) || text(source.method))?.toUpperCase(),
  };
  if (statusCode === undefined || statusCode < 500) {
    details.errors = fieldIssues(data.errors ?? source.errors);
  }
  const retrySeconds = Number.parseInt(String(headers['retry-after']), 10);
  const retryDate = Date.parse(String(headers['retry-after']));
  if (statusCode === 429) details.retryAfter = Number.isFinite(retrySeconds)
    ? Math.max(0, retrySeconds)
    : Number.isFinite(retryDate) ? Math.max(0, Math.ceil((retryDate - Date.now()) / 1000))
      : typeof source.retryAfter === 'number' ? source.retryAfter : undefined;

  if (statusCode && statusCode >= 500) {
    details.message = UNAVAILABLE;
  } else if (statusCode === 400 || statusCode === 422) {
    details.message = validationMessage(details.errors) || serverMessage
      || 'Check the details you entered and try again.';
  } else if (statusCode === 429) {
    details.message = details.retryAfter
      ? `Too many attempts. Try again in ${details.retryAfter} seconds.`
      : serverMessage || 'Too many attempts. Wait a moment and try again.';
  } else if (statusCode) {
    if (serverMessage) details.message = serverMessage;
    else if (statusCode === 401) {
      details.message = path === '/auth/login'
        ? 'Check your email and password and try again.'
        : 'Your session has expired. Please sign in again.';
    } else if (statusCode === 403) {
      details.message = 'Your account doesn’t have access to this.';
    } else if (statusCode === 404) {
      details.message = UNAVAILABLE;
    } else if (statusCode === 409) {
      details.message = 'This request couldn’t be completed. Refresh and try again.';
    } else {
      details.message = fallback;
    }
  } else if (offline) {
    details.code = 'OFFLINE';
    details.message = 'Your device is offline. Reconnect to the internet and try again.';
  } else if (code === 'ECONNABORTED' || code === 'ETIMEDOUT') {
    details.message = 'The request timed out. Check whether it went through before trying again.';
  } else if (code === 'ERR_NETWORK' || code === 'NO_RESPONSE' || source.request) {
    details.code = code || 'NO_RESPONSE';
    details.message = 'We couldn’t reach EkivaMart. Check your connection and try again.';
  } else {
    details.code = code || 'CLIENT_REQUEST_FAILED';
    details.message = serverMessage || fallback;
  }
  return details;
}
