// What counts as "the native side" beyond what Expo works out for itself.
//
// The notification service extension's Swift is compiled into the build and can
// never arrive over the air, but Expo's fingerprint does not look in targets/
// (checked 2026-12-06: editing the Swift left the hash as it was). Naming the
// folder here means a change to it changes the fingerprint, so
// scripts/native-line.mjs asks for a new version and a new build.

/** @type {import('@expo/fingerprint').Config} */
module.exports = {
  extraSources: [{ type: 'dir', filePath: 'targets', reasons: ['notification-service-extension'] }],
};
