# Device input

## Planned capabilities

- shake detection
- accelerometer
- gyroscope
- device orientation
- tilt
- touch and multi-touch
- camera and QR scanning
- microphone
- audio playback
- synchronised multiplayer interactions

## Current implementation

`packages/device-input` reports browser capability information only. Shake It! currently accepts touchscreen buzzes. The buzzer helper also accepts a `motion` source so Phase 5 can trigger the same server action after trusted HTTPS exists.

Rules:

- Touch support may be inferred from `maxTouchPoints`.
- Motion, camera, and microphone stay `unknown` when the API exists, because API presence is not hardware proof.
- A missing API is reported as unavailable.
- Secure-context status is recorded.

## HTTPS

Safari exposes motion, camera, and microphone only in a secure context. Local HTTP is not enough for those APIs. Do not attempt to bypass that restriction.

## Hardware validation

No physical iPhone or iPad sensor test has been recorded yet. Compatibility claims are forbidden until those tests exist.
