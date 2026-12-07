// The notification service extension: a small second program inside the build that
// iOS runs when a notification arrives, before showing it. Ours puts a picture on
// the notification when the notification carries the address of one
// (docs/features/notifications.md, "A picture in the notification").
//
// Read by @bacons/apple-targets when the Xcode project is generated. A change
// here, or to anything else in this folder, needs a new build: none of it can
// arrive over the air.

/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = () => ({
  type: 'notification-service',
  name: 'NotificationService',
  bundleIdentifier: '.notifications',
  deploymentTarget: '16.4',
});
