/**
 * The notification service extension is native code jest cannot run (its own
 * checks are `scripts/notification-service-check.sh`, on a Mac). These hold the
 * wiring around it in place: lose any of it and the build has no extension, or
 * a change to it goes unnoticed.
 *
 * Paths are from the repository's root, where jest runs.
 */
/* eslint-disable @typescript-eslint/no-require-imports */
const read = (path: string): string => require('fs').readFileSync(path, 'utf8');
const expo = require('../../app.json').expo;

describe('the notification service extension', () => {
  it('is added to the build by the targets plugin', () => {
    expect(expo.plugins).toContain('@bacons/apple-targets');
  });

  it('keeps the Apple team id out of the repository', () => {
    // EAS gives each target its team and profile when it signs the build.
    expect(expo.ios.appleTeamId).toBeUndefined();
    expect(JSON.stringify(expo.plugins)).not.toMatch(/appleTeamId/);
  });

  it('is a notification service under the app’s own bundle id', () => {
    const target = require('../../targets/notification-service/expo-target.config.js')(expo);
    expect(target.type).toBe('notification-service');
    expect(target.bundleIdentifier).toBe('.notifications');
  });

  it('names the class the Swift file defines', () => {
    expect(read('targets/notification-service/Info.plist')).toContain(
      '$(PRODUCT_MODULE_NAME).NotificationService',
    );
    expect(read('targets/notification-service/NotificationService.swift')).toContain(
      'class NotificationService: UNNotificationServiceExtension',
    );
  });

  it('only ever fetches over https', () => {
    expect(read('targets/notification-service/NotificationService.swift')).toContain(
      'address.scheme?.lowercased() == "https"',
    );
  });

  it('is part of the fingerprint, so a change to it asks for a new build', () => {
    const config = require('../../fingerprint.config.js');
    expect(config.extraSources).toContainEqual(
      expect.objectContaining({ type: 'dir', filePath: 'targets' }),
    );
  });
});
