# Shake for an idea

Status: the package is in the 1.3 pull request (2026-12-10); not built.

Jay, 2026-12-10: "shake for an idea is a good idea."

## For the person

In the goal editor, shaking the phone does what "Give me an idea" does: an idea fills in,
with a light tap. The button stays.

## How it works

- `expo-sensors`' accelerometer, listened to only while the editor is open. Reading it needs
  no permission. Its plugin would add a motion permission sentence by default; `app.json`
  turns that off (`motionPermission: false`), since the app never asks.
- A file of its own talks to `expo-sensors`; everything else takes a fake in tests, as with
  the other native pieces.
- iOS's own "shake to undo" can show its alert in a text field; check on a phone.
