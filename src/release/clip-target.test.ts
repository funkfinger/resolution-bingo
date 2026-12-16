/**
 * The App Clip is native code jest cannot run (its own checks are
 * `scripts/clip-check.sh`, on a Mac). These hold the wiring around it in place:
 * lose any of it and the build has no clip, the clip can't hand the code over,
 * or Apple turns the build away.
 *
 * Paths are from the repository's root, where jest runs.
 */
/* eslint-disable @typescript-eslint/no-require-imports */
const read = (path: string): string => require('fs').readFileSync(path, 'utf8');
const expo = require('../../app.json').expo;
const target = require('../../targets/clip/expo-target.config.js')(expo);

describe('the App Clip', () => {
  it('is a clip under the app’s own bundle id', () => {
    expect(target.type).toBe('clip');
    expect(target.bundleIdentifier).toBe('.clip');
    expect(target.displayName).toBe(expo.name);
  });

  it('shares the App Group the app has, so the app can take the code', () => {
    const groups = target.entitlements['com.apple.security.application-groups'];
    const widgets = expo.plugins.find(
      (plugin: unknown) => Array.isArray(plugin) && plugin[0] === 'expo-widgets',
    );
    expect(groups).toEqual([widgets[1].groupIdentifier]);
    expect(read('src/clip/app-group.ts')).toContain(`'${groups[0]}'`);
  });

  it('opens from the site the app’s links are on', () => {
    expect(target.entitlements['com.apple.developer.associated-domains']).toEqual(
      expo.ios.associatedDomains.map((domain: string) => domain.replace(/^applinks:/, 'appclips:')),
    );
    const site = JSON.parse(read('site/bingo-share/.well-known/apple-app-site-association'));
    expect(site.appclips.apps).toEqual([
      `4C84FEF592.${expo.ios.bundleIdentifier}${target.bundleIdentifier}`,
    ]);
  });

  it('has an icon of its own and no launch storyboard it lacks', () => {
    const icon = JSON.parse(read('targets/clip/Assets.xcassets/AppIcon.appiconset/Contents.json'));
    expect(icon.images).toEqual([
      expect.objectContaining({ filename: 'icon.png', size: '1024x1024' }),
    ]);
    const plist = read('targets/clip/Info.plist');
    expect(plist).toContain('<key>NSAppClip</key>');
    expect(plist).not.toContain('UILaunchStoryboardName');
    // EAS puts the app's version and build number on every target, the clip too.
    expect(plist).toContain('<string>$(MARKETING_VERSION)</string>');
    expect(plist).toContain('<string>$(CURRENT_PROJECT_VERSION)</string>');
  });

  it('is plain Swift with no network and no React Native', () => {
    const swift = read('targets/clip/ClipApp.swift') + read('targets/clip/InviteCode.swift');
    expect(swift).not.toMatch(/URLSession|React|fetch/);
    // The plugin bundles the app's JavaScript into a clip unless told not to.
    expect(target.exportJs).toBe(false);
  });

  it('is part of the fingerprint, so a change to it asks for a new build', () => {
    const config = require('../../fingerprint.config.js');
    expect(config.extraSources).toContainEqual(
      expect.objectContaining({ type: 'dir', filePath: 'targets' }),
    );
  });
});
