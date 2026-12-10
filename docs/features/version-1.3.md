# Version 1.3: the next native build

Status: planned with Jay (2026-12-10). The native pull request is written; no build yet.

Like 1.1 (`version-1.1.md`): one pull request with every native package, one build, then the
features over the air onto it. Each feature has its own file.

## What is in it

| For                                    | Package                             | Feature file                                |
| -------------------------------------- | ----------------------------------- | ------------------------------------------- |
| Tap to copy                            | `expo-clipboard`                    | `tap-to-copy.md` (built, merged 2026-12-10) |
| My card on the Home and Lock Screens   | `expo-widgets` (exactly 58.0.30)    | `widget.md`                                 |
| Drawn animation: ink, sweeps, confetti | `@shopify/react-native-skia` 2.14.0 | `animation.md`                              |
| Shake for an idea                      | `expo-sensors`                      | `shake-for-an-idea.md`                      |

Version 1.3.0, fingerprint `3397ef9e…`. Main was already 1.3.0 with tap to copy and 1.3.0 is
not on the App Store, so the version stays, through TestFlight builds too (`docs/decisions.md`, 2026-12-10).

## Before the build

1. **Alternate app icons** are not in 1.3: backlogged and the package taken out (Jay,
   2026-12-10, `app-icons.md`).
2. **Signing for the widget** (Jay's, once). The widget is a second extension
   (`com.funkfinger.bingo.widgets`), and the app and the widget share an App Group
   (`group.com.funkfinger.bingo`), a new capability on the app too. EAS can register both, but
   only with an interactive Apple sign-in, so one `npx eas-cli credentials` (or an interactive
   `eas build`) run by Jay, as for the notification extension (`docs/release.md`). **Done
   2026-12-10**: the group created, the widget's bundle id registered, new profiles for the app
   and the widget, all active.
3. **A trial build** on `mac-ai.local`, not uploaded, to see the widget extension compile beside the notification extension.
   **Done 2026-12-10**: build 20 (1.3.0) from `578091b`, 34 MB (build 19 was 25 MB). Read from
   the `.ipa`: the widget (`com.apple.widgetkit-extension`) and the notification extension are
   inside, each signed with its own profile; the app and the widget carry the App Group, the
   notification extension does not; no motion permission sentence. Not uploaded, not tagged,
   never opened.

## Checked so far (2026-12-10)

A clean `expo prebuild` in a scratch copy: three targets (the app, `NotificationService`,
`ExpoWidgetsTarget`), the App Group on the app and the widget only, no motion permission
string, deployment target 16.4. Nothing compiled yet.

## Known risks

- `expo-widgets` and `@bacons/apple-targets` both add extensions. An open apple-targets issue
  (#213) crashes prebuild when apple-targets has its own widget; ours is a notification
  service, and the clean prebuild above worked.
- An open Expo issue (#54914) breaks the widget's built-in starting layout in projects like
  this one, so the widget has no `initialLayout`: in the widget gallery, before the app has
  been opened once with the widget code, it shows empty.
- Skia adds about 6 MB to the app.
