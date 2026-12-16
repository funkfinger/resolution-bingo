import StoreKit
import SwiftUI

/// The App Clip (`docs/features/app-clip.md`): what someone without the app
/// sees when they tap a friend's invite link. It says who sent them, shows the
/// code, offers the full app, and leaves the code for the app to pick up once
/// it is installed. No network, no sign-in, nothing else kept.
@main
struct ClipApp: App {
  @State private var code: String?
  @State private var showStore = false

  private func open(_ link: URL) {
    code = InviteCode.from(link)
    if let code { Handover.keep(code) }
    showStore = true
  }

  var body: some Scene {
    WindowGroup {
      InviteView(code: code) { showStore = true }
        .appStoreOverlay(isPresented: $showStore) {
          SKOverlay.AppClipConfiguration(position: .bottom)
        }
        .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
          if let link = activity.webpageURL { open(link) }
        }
        .onAppear {
          // Only set when testing: Xcode's scheme, or `simctl launch` with
          // SIMCTL_CHILD__XCAppClipURL (the app-clip-card skill). A real tap
          // arrives as the activity above.
          if let test = ProcessInfo.processInfo.environment["_XCAppClipURL"],
            let link = URL(string: test)
          {
            open(link)
          }
          showStore = true
        }
    }
  }
}

/// The card's colours (`src/theme.ts`, "Vintage card"), light and dark.
private enum Card {
  static let background = dynamic(light: 0xF3E9D2, dark: 0x12332B)
  static let text = dynamic(light: 0x2A1A14, dark: 0xF0E2C4)
  static let muted = dynamic(light: 0x6B4A3F, dark: 0xC4CDB4)
  static let accent = dynamic(light: 0xB3261E, dark: 0xFF6A4D)
  static let accentText = dynamic(light: 0xF3E9D2, dark: 0x0B241E)

  private static func dynamic(light: UInt32, dark: UInt32) -> Color {
    Color(
      UIColor { traits in
        let hex = traits.userInterfaceStyle == .dark ? dark : light
        return UIColor(
          red: CGFloat((hex >> 16) & 0xFF) / 255,
          green: CGFloat((hex >> 8) & 0xFF) / 255,
          blue: CGFloat(hex & 0xFF) / 255,
          alpha: 1)
      })
  }
}

struct InviteView: View {
  let code: String?
  let getApp: () -> Void

  var body: some View {
    ZStack {
      Card.background.ignoresSafeArea()
      VStack(spacing: 20) {
        Text("BINGO")
          .font(.system(size: 56, weight: .black, design: .serif))
          .foregroundStyle(Card.accent)
        if let code {
          Text("A friend invited you!")
            .font(.system(.title, design: .serif).weight(.bold))
            .foregroundStyle(Card.text)
          Text(InviteCode.formatted(code))
            .font(.system(size: 34, weight: .bold, design: .monospaced))
            .foregroundStyle(Card.accent)
            .padding(.vertical, 10)
            .padding(.horizontal, 18)
            .overlay(RoundedRectangle(cornerRadius: 10).stroke(Card.accent, lineWidth: 2))
            .accessibilityLabel("Invite code \(code)")
          Text("Get Funkfinger Bingo and your friend’s invite will be waiting when you open it.")
            .font(.body)
            .foregroundStyle(Card.muted)
            .multilineTextAlignment(.center)
        } else {
          Text("Funkfinger Bingo")
            .font(.system(.title, design: .serif).weight(.bold))
            .foregroundStyle(Card.text)
          Text("A bingo card of fun things to do this year, with friends cheering you on.")
            .font(.body)
            .foregroundStyle(Card.muted)
            .multilineTextAlignment(.center)
        }
        Button(action: getApp) {
          Text("Get Funkfinger Bingo")
            .font(.headline)
            .foregroundStyle(Card.accentText)
            .padding(.vertical, 14)
            .padding(.horizontal, 28)
            .background(Card.accent, in: Capsule())
        }
        .padding(.top, 8)
      }
      .padding(32)
      .frame(maxWidth: 420)
    }
  }
}
