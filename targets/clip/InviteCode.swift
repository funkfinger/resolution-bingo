import Foundation

/// The invite code an invite link carries, read the way the app reads it
/// (`src/friends/invite-link.ts`). Both are checked against the same table of
/// links, `src/clip/invite-links.json` (`scripts/clip-check.sh`).
enum InviteCode {
  /// Longer than any code the server makes; anything past it isn't one.
  static let longest = 20

  private static let invitePath = try! NSRegularExpression(
    pattern: "^/invite(?:/([^/]*))?/?$", options: [.caseInsensitive])

  /// The code in `link`, as the server stores codes, or nil when it isn't an
  /// invite link of ours. The code is after the `#` (`/invite#AB12CD34EF`);
  /// a code in the path (`/invite/AB12CD34EF`) is read too.
  static func from(_ link: URL) -> String? {
    guard let parts = URLComponents(url: link, resolvingAgainstBaseURL: false),
      let scheme = parts.scheme?.lowercased(), scheme == "https" || scheme == "http",
      parts.host?.lowercased() == "bingo.funkfinger.com"
    else { return nil }
    let path = parts.percentEncodedPath.isEmpty ? "/" : parts.percentEncodedPath
    let whole = NSRange(path.startIndex..., in: path)
    guard let match = invitePath.firstMatch(in: path, range: whole) else { return nil }
    var inPath = ""
    if let range = Range(match.range(at: 1), in: path) { inPath = String(path[range]) }
    let hash = parts.percentEncodedFragment ?? ""
    let code = normalized(hash.isEmpty ? inPath : hash)
    return !code.isEmpty && code.count <= longest ? code : nil
  }

  /// Letters and digits only, in capitals: what the server compares.
  static func normalized(_ typed: String) -> String {
    String(typed.unicodeScalars.filter { $0.isASCII && CharacterSet.alphanumerics.contains($0) })
      .uppercased()
  }

  /// A code in groups of five, easier to read out: "AB12C D34EF".
  static func formatted(_ code: String) -> String {
    var groups: [String] = []
    var rest = Substring(code)
    while !rest.isEmpty {
      groups.append(String(rest.prefix(5)))
      rest = rest.dropFirst(5)
    }
    return groups.joined(separator: " ")
  }
}

/// Where the clip leaves the code for the full app: the App Group the app and
/// its widget share. The app takes it once, when it next starts
/// (`src/clip/clip-invite.ts`). Nothing else is kept.
enum Handover {
  static let group = "group.com.funkfinger.bingo"
  static let key = "clipInvite"

  static func keep(_ code: String, in defaults: UserDefaults? = UserDefaults(suiteName: group)) {
    defaults?.set(code, forKey: key)
  }
}
