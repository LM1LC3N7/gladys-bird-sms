# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [0.1.2] - 2026-12-08

### Changed

- Cover: the official logo of Bird (with its trademark notice)

## [0.1.1] - 2026-12-03

### Added

- The scene action "Send an SMS (Bird)": a text to some or all of the allowed numbers, through the
  Bird platform API (`POST /v1/sms/messages`, region from the `bk_us1_` / `bk_eu1_` key); outputs
  `sent`, `not_sent`, `message_ids` and `truncated`.
- The buttons "Check the key" (no message sent) and "Send a test SMS".
- Allowed numbers (international format, 10 at most): no message goes anywhere else; the list is read
  again before each request.
- A sender or a messaging profile; every message is `transactional`, with `reference: "gladys"` and its
  own `Idempotency-Key`.
- A cap per rolling 24 hours of billed SMS parts (1 to 200, 20 by default), kept in `/data` across a
  restart, with a spare budget of 2 parts while `/data` cannot keep it; a maximum number of parts per
  message (1 to 10, the text cut beyond); GSM 7-bit or Unicode chosen per text, accents kept or
  simplified.
- A message that may have left (a 429 included: Bird does not say it was left unprocessed) is never tried again; one request at a time; a pause after a 429 or a
  5xx; a key refused for sending is not used again by a scene until it changes or a button succeeds.

[Unreleased]: https://github.com/LM1LC3N7/gladys-bird-sms/compare/v0.1.2...HEAD
[0.1.2]: https://github.com/LM1LC3N7/gladys-bird-sms/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/LM1LC3N7/gladys-bird-sms/releases/tag/v0.1.1
