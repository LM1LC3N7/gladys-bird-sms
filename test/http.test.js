import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SendError, readBounded, readSendAnswer, request, retryAfterMs } from '../src/http.js';
import { USER_AGENT } from '../src/constants.js';
import { KEY, birdError, fetchError, json } from './helpers/app.js';

const call = (out, { get = false, seen, region = 'eu1' } = {}) =>
  request('/v1/sms/messages', {
    region,
    apiKey: KEY,
    body: get ? undefined : { x: 1 },
    idempotencyKey: get ? undefined : 'idem-1',
    fetchImpl: async (url, init) => {
      seen?.push({ url, init });
      if (typeof out === 'string') throw fetchError(out);
      return out;
    },
    now: () => Date.parse('2026-11-14T09:00:00Z'),
  });

test('Retry-After: seconds or an HTTP date, nothing else', () => {
  const now = Date.parse('2026-11-14T09:00:00Z');
  assert.equal(retryAfterMs('120', now), 120_000);
  assert.equal(retryAfterMs('Sat, 14 Nov 2026 09:05:00 GMT', now), 300_000);
  assert.equal(retryAfterMs('Sat, 14 Nov 2026 08:00:00 GMT', now), 0);
  for (const bad of [undefined, '', '-5', '1.5', '2026-11-14', 'x'.repeat(100)]) {
    assert.equal(retryAfterMs(bad, now), undefined, String(bad));
  }
});

test('a body larger than the bound is cut before being read whole', async () => {
  const declared = new Response('x', { headers: { 'content-length': '999999' } });
  await assert.rejects(readBounded(declared, 100), { code: 'too_large' });
  let pulled = 0;
  const stream = new ReadableStream({
    pull(controller) {
      pulled += 1;
      controller.enqueue(new Uint8Array(1000));
      if (pulled > 1000) controller.close();
    },
  });
  await assert.rejects(readBounded(new Response(stream), 5000), { code: 'too_large' });
  assert.ok(pulled < 20, `stopped early (${pulled} chunks)`);
  assert.equal(await readBounded(new Response('{"a":1}'), 100), '{"a":1}');
});

test('each status says whether the message may have left', async () => {
  for (const [out, code, sent] of [
    ['timeout', 'timeout', 'maybe'],
    ['ECONNRESET', 'network', 'maybe'],
    ['ENOTFOUND', 'network', 'no'],
    ['ECONNREFUSED', 'network', 'no'],
    ['CERT_HAS_EXPIRED', 'network', 'no'],
    [json({}, 500), 'server', 'maybe'],
    [json({}, 503), 'server', 'maybe'],
    [json({}, 401), 'refused', 'no'],
    [json({}, 402), 'credit', 'no'],
    [json({}, 403), 'forbidden', 'no'],
    [json({}, 400), 'invalid', 'no'],
    [json({}, 404), 'http', 'no'],
    [json({}, 421), 'region', 'no'],
    [json({}, 422), 'invalid', 'no'],
    [json({}, 429), 'rate_limited', 'maybe'],
    [birdError(422, 'SMSDestinationNotEnabled'), 'country', 'no'],
    [birdError(422, 'SMSDestinationDailySpendExceeded'), 'spend_limit', 'no'],
    [birdError(422, 'SMSUnsupportedFeature'), 'invalid', 'no'],
    [birdError(422, 'SomethingNew'), 'invalid', 'no'],
    // Not documented as a refusal: may have left.
    [birdError(409, 'RequestInProgress', 'E01004'), 'http', 'maybe'],
    [json({}, 408), 'http', 'maybe'],
    [json({}, 413), 'http', 'maybe'],
    [json({}, 499), 'http', 'maybe'],
    [json({}, 418), 'http', 'maybe'],
    [new Response(null, { status: 301, headers: { location: 'https://x' } }), 'redirect', 'no'],
  ]) {
    await assert.rejects(call(out), (err) => {
      assert.ok(err instanceof SendError);
      assert.equal(err.code, code, String(out?.status ?? out));
      assert.equal(err.sent, sent, String(out?.status ?? out));
      return true;
    });
  }
  // A GET never "may have left".
  await assert.rejects(call('timeout', { get: true }), { code: 'timeout', sent: 'no' });
  await assert.rejects(call(json({}, 502), { get: true }), { code: 'server', sent: 'no' });
});

test('a 2xx resolves even when its body does not read', async () => {
  assert.deepEqual(await call(json({ a: 1 })), { status: 200, json: { a: 1 } });
  assert.deepEqual(await call(new Response('{', { status: 200 })), {
    status: 200,
    json: undefined,
  });
  const big = new Response('x'.repeat(100_000), { status: 200 });
  assert.deepEqual(await call(big), { status: 200, json: undefined });
});

test('readSendAnswer: accepted (and later states) taken; anything else may have left', () => {
  const one = (status, extra = {}) => ({
    id: 'sms_01ky7qmwgpfkybj9ecrnwjx714',
    status,
    segments: { count: 2, encoding: 'GSM_7BIT', characters: 200 },
    ...extra,
  });
  assert.deepEqual(readSendAnswer(one('accepted')), {
    id: 'sms_01ky7qmwgpfkybj9ecrnwjx714',
    parts: 2,
  });
  for (const st of ['queued', 'scheduled', 'sending', 'sent', 'delivered']) {
    assert.equal(readSendAnswer(one(st)).parts, 2, st);
  }
  assert.deepEqual(readSendAnswer(one('accepted', { id: 'a b<', segments: { count: '99' } })), {
    id: undefined,
    parts: undefined,
  });
  assert.deepEqual(readSendAnswer(one('accepted', { segments: { count: 21 } })).parts, undefined);
  for (const body of [
    one('rejected'),
    one('failed'),
    one('ACCEPTED'),
    one(undefined),
    { data: one('accepted') },
    [],
    {},
    'accepted',
  ]) {
    assert.throws(() => readSendAnswer(body), { code: 'unknown_status', sent: 'maybe' });
  }
  assert.throws(() => readSendAnswer(undefined), { code: 'unreadable', sent: 'maybe' });
});

test('a 4xx gives its error code and name only, never its free text', async () => {
  await assert.rejects(call(birdError(422, 'SMSDestinationNotEnabled', 'E04002')), (err) => {
    assert.equal(err.code, 'country');
    assert.equal(err.detail, 'E04002 SMSDestinationNotEnabled');
    assert.doesNotMatch(`${err.message} ${err.detail}`, /3361/);
    return true;
  });
  await assert.rejects(call(birdError(400, 'free text here', 'not a code')), (err) => {
    assert.equal(err.detail, undefined);
    return true;
  });
});

test('a 429 carries Retry-After, read against the server date', async () => {
  await assert.rejects(call(json({}, 429, { 'retry-after': '90' })), { retryAfter: 90_000 });
  await assert.rejects(
    call(
      json({}, 429, {
        'retry-after': 'Sat, 14 Nov 2026 10:02:00 GMT',
        date: 'Sat, 14 Nov 2026 10:00:00 GMT',
      }),
    ),
    { retryAfter: 120_000 },
  );
});

test('headers: Bearer key, region host, JSON both ways, User-Agent, idempotency; GET without a body', async () => {
  const seen = [];
  await call(json({}), { seen });
  await call(json({}), { seen, get: true });
  await call(json({}), { seen, region: 'us1' });
  const [post, get, us] = seen;
  assert.equal(post.url, 'https://eu1.platform.bird.com/v1/sms/messages');
  assert.equal(us.url, 'https://us1.platform.bird.com/v1/sms/messages');
  assert.equal(post.init.method, 'POST');
  assert.equal(post.init.headers.Authorization, `Bearer ${KEY}`);
  assert.equal(post.init.headers['User-Agent'], USER_AGENT);
  assert.equal(post.init.headers.Accept, 'application/json');
  assert.equal(post.init.headers['Content-Type'], 'application/json');
  assert.equal(post.init.headers['Idempotency-Key'], 'idem-1');
  assert.equal(post.init.body, '{"x":1}');
  assert.equal(post.init.redirect, 'manual');
  assert.equal(get.init.method, 'GET');
  assert.equal(get.init.body, undefined);
  assert.equal(get.init.headers['Content-Type'], undefined);
  assert.equal(get.init.headers['Idempotency-Key'], undefined);
});

test('an unknown region sends nothing at all', async () => {
  for (const region of ['ap1', '__proto__', null]) {
    const seen = [];
    await assert.rejects(call(json({}), { seen, region }), { code: 'region', sent: 'no' });
    assert.equal(seen.length, 0);
  }
});

test('a 4xx body is read up to 4 KB only', async () => {
  let pulled = 0;
  const stream = new ReadableStream({
    pull(controller) {
      pulled += 1;
      controller.enqueue(new TextEncoder().encode('{"error":{"name":"X",' + ' '.repeat(1000)));
      if (pulled > 10_000) controller.close();
    },
  });
  await assert.rejects(call(new Response(stream, { status: 400 })), { code: 'invalid' });
  assert.ok(pulled < 20, `stopped early (${pulled} chunks)`);
});
