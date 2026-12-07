import UserNotifications

// Puts a picture on a notification that carries the address of one.
//
// iOS runs this when a notification marked "mutable-content" arrives, and gives it
// about thirty seconds. Expo's push service puts the address at body._richContent.image
// when the sender set `richContent: { image }`. Whatever goes wrong (no address, not
// https, too slow, not a picture), the notification is shown as it came, in words.
//
// It keeps nothing and sends nothing: one download, handed to iOS, which owns the
// file from then on.
class NotificationService: UNNotificationServiceExtension {
  private var show: ((UNNotificationContent) -> Void)?
  private var content: UNMutableNotificationContent?
  private var download: URLSessionDownloadTask?

  override func didReceive(
    _ request: UNNotificationRequest,
    withContentHandler contentHandler: @escaping (UNNotificationContent) -> Void
  ) {
    show = contentHandler
    guard let content = request.content.mutableCopy() as? UNMutableNotificationContent else {
      contentHandler(request.content)
      return
    }
    self.content = content

    guard let address = Self.pictureAddress(in: request.content.userInfo) else {
      finish()
      return
    }

    let task = URLSession.shared.downloadTask(with: address) { [weak self] file, response, _ in
      guard let self = self else { return }
      if let file = file,
        let http = response as? HTTPURLResponse, http.statusCode == 200,
        let attachment = Self.attachment(from: file, type: http.mimeType)
      {
        content.attachments = [attachment]
      }
      self.finish()
    }
    download = task
    task.resume()
  }

  // Out of time: show the words alone.
  override func serviceExtensionTimeWillExpire() {
    download?.cancel()
    finish()
  }

  private func finish() {
    guard let show = show, let content = content else { return }
    self.show = nil
    show(content)
  }

  // The picture's address, if the notification has one and it is https.
  static func pictureAddress(in userInfo: [AnyHashable: Any]) -> URL? {
    guard let body = userInfo["body"] as? [String: Any],
      let rich = body["_richContent"] as? [String: Any],
      let text = rich["image"] as? String,
      let address = URL(string: text),
      address.scheme?.lowercased() == "https"
    else { return nil }
    return address
  }

  // iOS tells what a file is from its name, so the download is moved to one
  // that ends the right way. Anything that is not a JPEG or a PNG is left out.
  static func attachment(from file: URL, type: String?) -> UNNotificationAttachment? {
    let ending: String
    switch type {
    case "image/jpeg": ending = "jpg"
    case "image/png": ending = "png"
    default: return nil
    }
    let named = FileManager.default.temporaryDirectory
      .appendingPathComponent(UUID().uuidString)
      .appendingPathExtension(ending)
    do {
      try FileManager.default.moveItem(at: file, to: named)
      return try UNNotificationAttachment(identifier: "picture", url: named, options: nil)
    } catch {
      return nil
    }
  }
}
