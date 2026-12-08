# TODO

## Before announcing

- [ ] Test with a real Bird workspace (eu1 and us1 if possible): "Check the key" with a send-only key
      (403) and with the read scope, a test SMS, a scene with two allowed numbers, an alphanumeric
      sender, a messaging profile alone, a country not enabled (422), an empty wallet (402), a
      revoked key (401).
- [ ] Test on a real Gladys 5.1+: install, status, the scene action and its outputs read by the next
      action, the two buttons.
- [ ] Turn on "Private vulnerability reporting" (SECURITY.md points there).
- [ ] Add the `gladys-assistant-integration` topic to publish in the store (after the first release:
      the store validator needs the GHCR image).
- [ ] Store field left out of the manifest: `keywords` (SMS, Bird, MessageBird, text, notification,
      alert).

## Decisions

- 2026-12-08 — Logo: permitted; https://bird.com/legal/website-terms-of-use has only a general content clause, https://bird.com/company/brand asks to use the original artwork; logo from the site header https://bird.com/images/bird-logotype-navigation.svg
- **API chosen (2026-12-03)**: the current Bird platform (`{us1,eu1}.platform.bird.com/v1/sms/messages`,
  `bk_<region>_` keys as `Authorization: Bearer`), the only one a new account can get. Bird's own page
  "Coming from MessageBird" says new sign-ups on app.bird.com (the Channels API, `api.bird.com`) are
  disabled and that a bird.com key works neither on `api.bird.com` nor on `rest.messagebird.com`; the
  Channels API SMS guide now redirects to the new platform guide. The MessageBird REST API
  (`rest.messagebird.com/messages`, "AccessKey") still answers for older accounts but is not offered to
  new ones: not supported here.
- Version 0.1.0 set by hand (package.json, lock, manifest, `docker_image`) when leaving the template.
- Built on gladys-clicksend (approved, same author): queue, /data, cap, spare budget, pause, refusal,
  "may have left", allowed numbers. Differences below. No voice calls (Bird's voice is another
  product).
- Region from the key prefix only (`us1`, `eu1`, the published ones); any other region is refused
  before a request (`bad_region`), never turned into a host name.
- Sender: `from` (alphanumeric 3 to 11 with a letter, or E.164) or `messaging_profile_id`; one of the two
  is required (Bird needs a sender for a free text). Both are sent when both are set.
- `category: "transactional"` fixed (alerts of a home), `reference: "gladys"` fixed.
- One request per recipient: a timeout leaves one message uncertain, not all of them; the cap is
  counted message by message. Each request carries a fresh `Idempotency-Key` (UUID); it is never used
  to send a message again.
- A 2xx is "taken" with `status` in accepted / queued / scheduled / sending / sent / delivered; any other
  status (`rejected`, `failed`, unknown) or an answer that does not read is "may have left": counted,
  never sent again.
- Certain refusals (slot given back): 400, 401, 402, 403, 404, 421 and 422, from Bird's error
  table ("rejected at request time") or deduced (400, 401, 404, 421 happen before any processing).
  Any other 4xx (408, 409 `RequestInProgress`, 413, 418, 499…) and a 429 are "may have left": counted,
  never sent again (the 429 still pauses, `Retry-After` followed). A 503 `E01033 IdempotencyUnavailable`
  is documented as not run but treated as "may have left" (the safe side, on purpose).
- Error names read from the documented 422s: `SMSDestinationNotEnabled` (country),
  `SMSDestinationDailySpendExceeded` (spend limit, stops the next recipients), `SMSUnsupportedFeature`.
  Logs carry `error.code` (`E\d{5}`) and `error.name` only, never `message`.
- Refused key: two 8-bit salted fingerprints (labels a and b); during a run, any change of the key
  lifts the refusal (compared in memory).
- Check button: `GET /v1/sms/messages?limit=1` (needs `sms` read). A 403 there means the key is good
  but without the read scope; a 401 there is not a refusal for sending (secondary route).
- /data unreadable, too slow, or a save that fails: a spare budget counted in memory, 2 SMS parts per
  rolling 24 hours (fiche § 5). A restart in that state starts it again (memory only).
- Statuses name UTC times (every country), scene errors are English first.
- No `countries` (worldwide), so `gladys_version: ">=5.1.0"`.
- CI: `timeout-minutes: 30` added to both jobs of `.github/workflows/ci.yml` (as in gladys-clicksend).

## To confirm

- [ ] The exact JSON of the 202 answer of `POST /v1/sms/messages` (the guide shows `id`, `status:
"accepted"`, `segments.count`); whether some statuses other than `accepted` can come back at once.
- [ ] The error names of a 401, 402, 403 and 422 of a send (only the three 422 names above are read).
- [ ] Whether `GET /v1/sms/messages` takes `limit` (the guide names `reference` and other filters, not
      the page size): an unknown parameter could be a 400, shown as "refused by Bird".
- [ ] Whether a 429 of a send can be treated as unprocessed (the guide says abuse or supplier
      protections can answer it too: kept as "may have left" for now).
- [ ] 400, 401, 404 and 421 are deduced as refused before processing (the errors page gives their
      meaning, not whether the request was processed).
- [ ] The numeric `sms_send` limit of the pay-as-you-go plan (not published in the guide).
- [ ] Whether Bird cuts a text in its own way (12 segments at most, `smart_encoding` off here): the cap
      is raised only by Bird's `segments.count`.

## Next patch

- [ ] Short codes (`24680`, digits only) are accepted by Bird as `from` but refused here (`bad_sender`,
      "at least one letter"): a prudent choice, to open if asked.
- [ ] A mutant on the 24 h window measured with the real clock (`realclock.test.js` is outside the
      mutants because of its duration; mutant 1 already kills a halved window).

- Review r2 minor (`_lots/lot27/reviews/bird-sms-r2.md`): `prepareText` (`src/text.js:140-162`) cuts at 153 × maxParts without simulating the split, so a long text with €, [ ], { } or an emoji at a boundary can be counted `max_parts` + 1; cut while `partsOf(cut + "...") > maxParts`, with a test.

## Ideas

- A `communication` channel (send-only, `contact_schema` per user) once the core lets a channel refuse
  the system messages.
- Delivery reports (`callback_url`, needs an inbound webhook, Gladys Plus).
