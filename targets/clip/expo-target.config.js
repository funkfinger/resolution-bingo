// The App Clip: a small SwiftUI program that opens from a friend's invite link
// without installing the app (docs/features/app-clip.md). Plain Swift, no React
// Native: a clip with React Native in it cannot have expo-updates, and has to stay small.
//
// Read by @bacons/apple-targets when the Xcode project is generated. A change
// here, or to anything else in this folder, needs a new build: none of it can
// arrive over the air. The icon is a finished asset catalog in this folder, so
// generating the project writes nothing here (the folder is in the fingerprint).

/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = () => ({
  type: 'clip',
  name: 'Clip',
  displayName: 'Funkfinger Bingo',
  bundleIdentifier: '.clip',
  deploymentTarget: '16.4',
  // The plugin assumes a clip runs React Native and bundles the app's JavaScript into it. Ours doesn't.
  exportJs: false,
  entitlements: {
    // The site that opens the clip; the association file there names it (`appclips`).
    'com.apple.developer.associated-domains': ['appclips:bingo.funkfinger.com'],
    // Shared with the app, so the code is waiting when the app is installed.
    'com.apple.security.application-groups': ['group.com.funkfinger.bingo'],
  },
});
