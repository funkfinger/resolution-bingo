// Checks for the App Clip's reading of invite links (scripts/clip-check.sh),
// against the table the app's own tests use: src/clip/invite-links.json.
import Foundation

struct Row: Decodable {
  let link: String
  let code: String?
}

struct Table: Decodable {
  let links: [Row]
}

var failures = 0
func check(_ ok: Bool, _ what: String) {
  if ok {
    print("ok    \(what)")
  } else {
    print("FAIL  \(what)")
    failures += 1
  }
}

let data = try Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1]))
let table = try JSONDecoder().decode(Table.self, from: data)
for row in table.links {
  guard let link = URL(string: row.link) else {
    check(false, "\(row.link) is an address")
    continue
  }
  let code = InviteCode.from(link)
  check(code == row.code, "\(row.link) -> \(row.code ?? "none") (got \(code ?? "none"))")
}

check(InviteCode.formatted("AB12CD34EF") == "AB12C D34EF", "groups of five")
check(InviteCode.formatted("AB12CD34EF12") == "AB12C D34EF 12", "a short last group")

let suite = "clip-check-\(UUID().uuidString)"
let defaults = UserDefaults(suiteName: suite)!
Handover.keep("AB12CD34EF", in: defaults)
check(defaults.string(forKey: "clipInvite") == "AB12CD34EF", "keeps the code for the app")
defaults.removePersistentDomain(forName: suite)

if failures > 0 {
  print("\(failures) failed")
  exit(1)
}
