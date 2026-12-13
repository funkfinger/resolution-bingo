# Shake for an idea

Status: built 2026-12-12 (Jay asked for it before the next build) and published over the air to
build 21 the same night. On Jay's phone shaking filled in an idea, and iOS's "Undo Typing" alert
did not appear over a typed goal.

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

## As built

- `src/shake/motion.ts` is the only file that talks to `expo-sensors` (read every 50 ms, only
  while the editor is open for a goal; nothing on the web, which would ask permission).
- `src/shake/shake.ts`: a shake is three pushes of more than 2.2 g (1.2 g over a still phone)
  within 0.8 s; after one, the phone is left alone for a second, so one shake gives one idea.
  The numbers are a first guess, to be tuned on a phone.
- The idea button's spoken hint says shaking does it too.
