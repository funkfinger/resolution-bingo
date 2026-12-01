# App Store material

## Screenshots

`screenshots/` holds the iPhone screenshots for the product page: 1320 × 2868
(the 6.9-inch size App Store Connect asks for), PNG with no alpha channel.

| File | Shows |
|---|---|
| `01-splash.png` | The introduction's splash |
| `02-fill-your-card.png` | Introduction: "Fill your card" |
| `03-board.png` | The board with a bingo |
| `04-bingo.png` | The BINGO! sign and confetti |
| `05-list.png` | The list view |
| `06-goal-editor.png` | Adding a goal, with "Give me an idea" |
| `07-board-dark.png` | The board in dark |

Suggested order on the product page: 03, 04, 02, 05, 06, 07, 01.

## How they were taken

On the iPhone 17 Pro Max simulator, in Expo Go with its "Tools button" turned
off (the gear's menu, then Tools button), the status bar set with
`xcrun simctl status_bar <device> override --time 9:41 ...`, and saved with
`xcrun simctl io <device> screenshot <file>`. The sample board was written
straight into the simulator's app storage; nothing in the app seeds it. The
alpha channel was then removed, since App Store Connect rejects it.

Retake them when the look of the board changes.
