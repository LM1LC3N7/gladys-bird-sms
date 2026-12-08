# Bird SMS for Gladys Assistant

**Unofficial**, not affiliated with Bird. Never tested with a real Bird account yet: the API format
comes from the public Bird platform documentation (`bird.com/docs`, read on 2026-12-03); the tests run
against a fake server built from it.

A Gladys Assistant external integration that sends SMS from your scenes through your own
[Bird](https://bird.com/) workspace (formerly MessageBird), paid from your Bird wallet. Send only:
nothing is received.

- One scene action, "Send an SMS (Bird)": a text, some of the allowed numbers (or all), and the outputs
  `sent`, `not_sent`, `message_ids`, `truncated`.
- Two buttons: "Check the key" (no message) and "Send a test SMS".
- Messages only to the numbers listed in the configuration (international format, 10 at most), read
  again before each request.
- No message at any other time. A cap per rolling 24 hours of billed SMS parts (1 to 200), kept across
  a restart while `/data` reads and writes (otherwise 2 SMS parts per 24 hours at most); never a second
  try of a message that may have left; one request at a time; a pause after a 429 or a 5xx; a key refused for sending not used again by a scene until it changes or a button succeeds.
- Numbers masked in the logs; GSM 7-bit or Unicode chosen per text, with an optional "simplify accents"
  mode and a maximum number of parts per message.

API: the current Bird platform, the one new accounts get: `POST /v1/sms/messages` on
`https://us1.platform.bird.com` or `https://eu1.platform.bird.com` (chosen by the key's `bk_us1_` /
`bk_eu1_` prefix), `Authorization: Bearer`, documented on [bird.com/docs](https://bird.com/docs/guides/sms/sending-sms).
The MessageBird API (`rest.messagebird.com`) and the previous Channels API (`api.bird.com`) are not
used: new sign-ups there are closed.

Guides: [English](docs/en.md) · [Français](docs/fr.md).

## Development

```bash
npm install
npm test                 # node --test, virtual clock and a scripted API
npm run lint && npm run format:check
node scripts/mutants.mjs # mutation check of the guards (use memcap)
```

Requires Gladys 5.1.0 or later. Licence: Apache-2.0 (`LICENSE`); notices in `THIRD_PARTY_NOTICES.md`.

Bird and its logo are trademarks of Bird B.V. This integration is unofficial and is not affiliated with, endorsed or sponsored by Bird B.V.
