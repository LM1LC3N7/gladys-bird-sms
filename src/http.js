// -----------------------------------------------------------------------------
// The only network code: one HTTPS request to the Bird platform API, to the
// host of the key's region, with a timeout, the module's User-Agent,
// `Accept: application/json`, the key as a Bearer token, no redirect
// followed, and an answer read up to a bound.
//
// Every failure says whether the message may have left (`sent`):
//   - 'no'    : nothing was taken: a status Bird documents as a refusal at
//               request time (400, 401, 402, 403, 404, 421, 422), a
//               redirect, a name or connection refused before the request
//               left;
//   - 'maybe' : the request may have reached Bird (a timeout, a connection
//               cut, a 5xx, a 429 (the rate-limit guide does not say the
//               request was left unprocessed: an abuse protection answers it
//               too), any other 4xx (408, 409, 413, a relay's 499...),
//               a 2xx that does not read or carries a status this module does
//               not know). Such a send is never tried again: a second try
//               could be a second paid message.
// The key travels in the Authorization header only; no message here ever
// contains it, nor a phone number, nor what Bird answered word for word (only
// its error code `E01001` and error name, fixed words of its documentation).
// -----------------------------------------------------------------------------

import { HTTP_TIMEOUT, MAX_ANSWER_BYTES, REGIONS, USER_AGENT } from './constants.js';

export class SendError extends Error {
  /**
   * `code`: 'refused' (401), 'credit' (402), 'forbidden' (403), 'invalid'
   * (400, 422), 'country', 'spend_limit', 'region' (421), 'rate_limited'
   * (429), 'server' (5xx), 'http' (other status), 'redirect', 'timeout',
   * 'network', 'too_large', 'unreadable', 'unknown_status'.
   */
  constructor(code, { status, sent = 'no', retryAfter, detail } = {}) {
    super(status ? `Bird answered ${status} (${code})` : `Bird request failed (${code})`);
    this.name = 'SendError';
    this.code = code;
    this.status = status;
    this.sent = sent;
    this.retryAfter = retryAfter;
    this.detail = detail;
  }
}

/**
 * Error names Bird documents for an SMS refused at request time (422, nothing
 * charged), with the reason this module gives.
 */
export const REFUSED_NAMES = {
  SMSDestinationNotEnabled: 'country',
  SMSDestinationDailySpendExceeded: 'spend_limit',
  SMSUnsupportedFeature: 'invalid',
};

/** Statuses Bird documents as refused before anything is processed. */
const REFUSED_STATUS = {
  400: 'invalid',
  401: 'refused',
  402: 'credit',
  403: 'forbidden',
  404: 'http',
  421: 'region',
  422: 'invalid',
};

/** Connection failures that happen before the request is written: nothing left. */
const BEFORE_SENDING =
  /^(ENOTFOUND|EAI_AGAIN|ECONNREFUSED|EHOSTUNREACH|ENETUNREACH|EADDRNOTAVAIL|UND_ERR_CONNECT_TIMEOUT|ERR_TLS_|CERT_|DEPTH_ZERO|SELF_SIGNED|UNABLE_TO_|ERR_SSL_)/;

/** Retry-After (seconds or an HTTP date) -> milliseconds, undefined when absent or invalid. */
export function retryAfterMs(value, now) {
  if (typeof value !== 'string' || value.length > 64) return undefined;
  if (/^\d+$/.test(value.trim())) return Number(value) * 1000;
  if (!/^[A-Za-z]{3}, /.test(value)) return undefined;
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - now) : undefined;
}

/** The body as text, refused past `limit` bytes (read in chunks, never whole). */
export async function readBounded(response, limit) {
  const tooLarge = () => new SendError('too_large', { status: response.status });
  const declared = Number(response.headers?.get?.('content-length'));
  if (Number.isFinite(declared) && declared > limit) {
    await response.body?.cancel?.().catch(() => {});
    throw tooLarge();
  }
  if (!response.body?.getReader) {
    const text = await response.text();
    if (Buffer.byteLength(text) > limit) throw tooLarge();
    return text;
  }
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel().catch(() => {});
      throw tooLarge();
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** An error name of Bird ("SMSDestinationNotEnabled"), never free text. */
export const errorName = (value) =>
  typeof value === 'string' && /^[A-Za-z][A-Za-z0-9_]{2,59}$/.test(value) ? value : undefined;

/** An error code of Bird ("E01001"), never free text. */
export const errorCode = (value) =>
  typeof value === 'string' && /^E\d{5}$/.test(value) ? value : undefined;

function parse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function failure(err, sentIfUnknown) {
  if (err instanceof SendError) return err;
  if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
    return new SendError('timeout', { sent: sentIfUnknown });
  }
  const code = String(err?.cause?.code ?? err?.code ?? '');
  return new SendError('network', { sent: BEFORE_SENDING.test(code) ? 'no' : sentIfUnknown });
}

/**
 * One request to the host of `region`. Resolves `{ status, json }` (json
 * undefined when a 2xx body does not read); throws a SendError otherwise.
 * `body` marks a send: a failure whose outcome is unknown is then
 * `sent: 'maybe'`. `idempotencyKey` goes with a send: Bird answers a replay of
 * the same key with the first outcome (never used to send again here, only
 * so a request doubled by a relay is not billed twice).
 */
export async function request(
  path,
  {
    region,
    apiKey,
    body,
    idempotencyKey,
    fetchImpl = globalThis.fetch,
    now = Date.now,
    timeout = HTTP_TIMEOUT,
    limit = MAX_ANSWER_BYTES,
  },
) {
  const post = body !== undefined;
  const unknown = post ? 'maybe' : 'no';
  const base = Object.hasOwn(REGIONS, region ?? '') ? REGIONS[region] : undefined;
  if (!base) throw new SendError('region');
  const headers = {
    'User-Agent': USER_AGENT,
    Accept: 'application/json',
    Authorization: `Bearer ${apiKey}`,
  };
  if (post) headers['Content-Type'] = 'application/json';
  if (post && idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  const signal = AbortSignal.timeout(Math.max(1, timeout));
  let response;
  try {
    response = await fetchImpl(`${base}${path}`, {
      method: post ? 'POST' : 'GET',
      headers,
      body: post ? JSON.stringify(body) : undefined,
      signal,
      redirect: 'manual',
    });
  } catch (err) {
    throw failure(err, unknown);
  }
  const { status } = response;
  if (status >= 200 && status < 300) {
    // Taken: an answer that does not read never turns it into "not sent".
    let json;
    try {
      json = parse(await readBounded(response, limit));
    } catch (err) {
      if (!(err instanceof SendError)) throw failure(err, unknown);
      json = undefined;
    }
    return { status, json };
  }
  let text = '';
  try {
    if (status >= 400 && status < 500) text = await readBounded(response, 4096);
    else await response.body?.cancel?.().catch(() => {});
  } catch {
    text = '';
  }
  const error = parse(text)?.error;
  const name = errorName(error?.name);
  const detail = [errorCode(error?.code), name].filter(Boolean).join(' ') || undefined;
  if (status >= 300 && status < 400) throw new SendError('redirect', { status });
  if (status === 429) {
    const served = Date.parse(response.headers?.get?.('date') ?? '');
    // Not documented as a refusal of the message: counted, never sent again,
    // but the pause and Retry-After still apply (onFailure reads the code).
    throw new SendError('rate_limited', {
      status,
      sent: unknown,
      retryAfter: retryAfterMs(
        response.headers?.get?.('retry-after'),
        Number.isFinite(served) ? served : now(),
      ),
    });
  }
  // A 5xx to a send: Bird may have taken it before failing.
  if (status >= 500) throw new SendError('server', { status, sent: unknown, detail });
  if (status === 422 && name && Object.hasOwn(REFUSED_NAMES, name)) {
    throw new SendError(REFUSED_NAMES[name], { status, detail });
  }
  if (Object.hasOwn(REFUSED_STATUS, status)) {
    throw new SendError(REFUSED_STATUS[status], { status, detail });
  }
  // Any other 4xx (408, 409 of a request still in flight, 413, a relay's
  // 499...) is not documented as a refusal: the message may have left.
  throw new SendError('http', { status, detail, sent: unknown });
}

/** Statuses of a message Bird has taken (the answer of a send says `accepted`). */
const TAKEN = new Set(['accepted', 'queued', 'scheduled', 'sending', 'sent', 'delivered']);

/**
 * The outcome of a 2xx answer to a send of ONE message: `{ id, parts }` when
 * Bird took it, else a SendError `sent: 'maybe'` (an answer that does not
 * read, or a status this module does not know: never "not sent").
 */
export function readSendAnswer(json) {
  const message = json && typeof json === 'object' && !Array.isArray(json) ? json : undefined;
  const status = typeof message?.status === 'string' ? message.status : undefined;
  if (status && TAKEN.has(status)) {
    const id =
      typeof message.id === 'string' && /^[A-Za-z0-9_-]{8,80}$/.test(message.id)
        ? message.id
        : undefined;
    const parts = Number(message.segments?.count);
    return { id, parts: Number.isInteger(parts) && parts >= 1 && parts <= 20 ? parts : undefined };
  }
  throw new SendError(json === undefined ? 'unreadable' : 'unknown_status', {
    sent: 'maybe',
    detail: errorName(status),
  });
}
