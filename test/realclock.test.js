// -----------------------------------------------------------------------------
// The real clock (performance.now, setTimeout) sped up, and a real local HTTP
// server standing for Bird: the pause after a 5xx lasts 60 s, the daily
// cap frees a slot 24 hours after the send, never sooner; nothing leaves
// after stop. Wide margins: a timer is late under load, never early.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { App } from '../src/app.js';
import { API_BASE, KEY } from './helpers/app.js';
import { createMemoryStore } from '../src/store.js';
import { realClock } from './helpers/clock.js';

async function bench(t, { speed, status = () => 202, config }) {
  const clock = realClock({ speed });
  const requests = [];
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      requests.push({ at: clock.monotonic(), ua: req.headers['user-agent'], body });
      const code = status(requests.length);
      res.writeHead(code, { 'content-type': 'application/json' });
      res.end(
        JSON.stringify(
          code === 202
            ? { id: `sms_${requests.length}abcdefgh`, status: 'accepted', segments: { count: 1 } }
            : {},
        ),
      );
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const gladys = createFakeGladys({ selector: 'bird-sms', config });
  const app = new App({
    gladys,
    logger: { info() {}, warn() {}, error() {}, debug() {} },
    now: clock.now,
    monotonic: clock.monotonic,
    timers: clock.timers,
    store: createMemoryStore(),
    fetchImpl: (url, init) => fetch(String(url).replace(API_BASE, base), init),
  });
  gladys.on('connected', () => app.connected());
  t.after(async () => {
    await app.stop();
    clock.close();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });
  await gladys.connect();
  await app.idle();
  return { app, clock, requests };
}

/** Simulated time a send may wait: far above any real delay of a slow runner at these speeds. */
const BUDGET = 6 * 60 * 60_000;

/** Tries a send every `step` simulated ms until one is accepted; resolves its time. */
async function firstAccepted({ app, clock }, step, limit) {
  const start = clock.monotonic();
  while (clock.monotonic() - start < limit) {
    const at = clock.monotonic();
    const out = await app.send({ text: 'x', budget: BUDGET }).catch(() => undefined);
    if (out?.accepted) return at;
    await clock.sleep(step);
  }
  throw new Error('never accepted');
}

test('real clock: the pause after a 5xx lasts 60 s, never less', async (t) => {
  const b = await bench(t, {
    speed: 100,
    status: (n) => (n === 1 ? 503 : 202),
    config: { api_key: KEY, sender: 'Home', recipients: '+33612345678' },
  });
  const first = await b.app.send({ text: 'x', budget: BUDGET });
  assert.equal(first.accepted + first.notSent + first.uncertain, 1, 'the first send was tried');
  assert.equal(b.requests.length, 1, 'the first request left');
  const failedAt = b.requests[0].at;
  const at = await firstAccepted(b, 2_000, 200_000);
  const gap = at - failedAt;
  assert.ok(gap >= 60_000 && gap <= 90_000, `pause of ${Math.round(gap)} ms`);
  assert.equal(b.requests.length, 2, 'no request during the pause');
  assert.match(b.requests[0].ua, /^gladys-bird-sms\//);
});

test('real clock: the daily cap frees a slot 24 hours after the send; nothing after stop', async (t) => {
  const b = await bench(t, {
    speed: 9600,
    config: {
      api_key: KEY,
      sender: 'Home',
      recipients: '+33612345678',
      max_sms_per_day: 1,
    },
  });
  const first = await b.app.send({ text: 'x', budget: BUDGET });
  assert.equal(first.accepted, 1, JSON.stringify(first));
  assert.equal(b.app.sends.length, 1, 'the first send was reserved');
  // The cap counts a send from the moment it is reserved (before its request
  // leaves), so the gap is measured between the two reservations: the server's
  // receipt times carry the request latencies, sped up 9600 times.
  const sentAt = b.app.sends[0].mono;
  await firstAccepted(b, 24 * 60_000, 3 * 24 * 60 * 60_000);
  const gap = b.app.sends.at(-1).mono - sentAt;
  assert.ok(
    gap >= 24 * 60 * 60_000 && gap <= 36 * 60 * 60_000,
    `slot freed after ${Math.round(gap / 60_000)} min`,
  );
  assert.equal(b.requests.length, 2);
  await b.app.stop();
  const timers = b.clock.timersSet;
  await b.clock.sleep(2 * 24 * 60 * 60_000);
  assert.equal(b.requests.length, 2, 'no request after stop');
  assert.equal(b.clock.timersSet, timers, 'no timer after stop');
});
