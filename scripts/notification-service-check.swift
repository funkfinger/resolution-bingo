// Checks the notification service extension's two decisions on a Mac:
//
//   scripts/notification-service-check.sh
//
// CI runs on Linux, which has no UserNotifications, so this is run by hand
// when targets/notification-service/NotificationService.swift changes.
import Foundation
import UserNotifications

var failures = 0
func check(_ what: String, _ ok: Bool) {
  print("\(ok ? "ok  " : "FAIL")  \(what)")
  if !ok { failures += 1 }
}

func info(_ image: Any?) -> [AnyHashable: Any] {
  var rich: [String: Any] = [:]
  if let image = image { rich["image"] = image }
  return ["body": ["_richContent": rich]]
}

let address = NotificationService.pictureAddress
check("an https address is taken", address(info("https://example.com/a.jpg"))?.host == "example.com")
check("http is refused", address(info("http://example.com/a.jpg")) == nil)
check("a file address is refused", address(info("file:///etc/hosts")) == nil)
check("no address, no picture", address(info(nil)) == nil)
check("an address that is not text is refused", address(info(42)) == nil)
check("a notification with no body is left alone", address(["aps": ["alert": "hi"]]) == nil)
check("an empty notification is left alone", address([:]) == nil)

func download(_ bytes: [UInt8]) -> URL {
  let file = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
  try! Data(bytes).write(to: file)
  return file
}
// The smallest PNG there is: one clear pixel.
let png: [UInt8] = [
  0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4,
  0x89, 0x00, 0x00, 0x00, 0x0D, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE,
  0x42, 0x60, 0x82,
]
let attachment = NotificationService.attachment
check("a PNG becomes a picture", attachment(download(png), "image/png")?.url.pathExtension == "png")
check("a web page is not a picture", attachment(download(Array("<html>".utf8)), "text/html") == nil)
check("a file of no known kind is not a picture", attachment(download(png), nil) == nil)

exit(failures == 0 ? 0 : 1)
