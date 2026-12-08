# Third-party notices

This integration is licensed under the Apache License 2.0 (see `LICENSE`). Its code is its own: no
third-party code is copied or ported.

## Bird platform API

At run time the integration calls the Bird platform API: `POST /v1/sms/messages` to send an SMS and
`GET /v1/sms/messages?limit=1` to check the key, on `https://us1.platform.bird.com` or
`https://eu1.platform.bird.com` (the region of the key), with the API key of the user's own Bird
workspace. The request and answer formats come from the public Bird documentation
(`https://bird.com/docs`, guides "Sending SMS", "Authentication", "Errors", "Idempotency" and "Rate
limits"), read on 2026-12-03 to learn the field names only; nothing of it is shipped in this repository
nor in the Docker image. Using the API is subject to the Bird terms of the user's workspace. "Bird" and
"MessageBird" are names of their owner, used here only to say which service is called.

## Runtime dependency

- `@gladysassistant/integration-sdk` (Apache-2.0), the Gladys SDK.

Bird and its logo are trademarks of Bird B.V. This integration is unofficial and is not affiliated with, endorsed or sponsored by Bird B.V.
