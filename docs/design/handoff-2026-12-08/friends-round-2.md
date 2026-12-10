# Friends and Account: round 2

Created with Claude Duet AI, 2026-12-08. Follows `friends-page-spec.md`. Jay looked at the Friends branch (pull request 122) and at trial screenshots, and chose the changes below. Pictures: `friends-round-2.png` and `account-round-2.png`, taken with the `sample-screenshots` skill from local edits to that branch that were not committed. They are a browser's drawing with made-up friends, not a phone's.

## Decided by Jay

| # | What | From | To | Where |
|---|---|---|---|---|
| 1 | Section box rule | 3pt | 2pt `squareBorder` | `section-box.tsx` |
| 2 | Outlined button, not pressed | `background`, the same as the box it sits in | `backgroundDeep`: tan in light, the darker green in dark | `action-button.tsx` |
| 3 | Invite code | Left | Centred in its box | `friends-screen.tsx`, `code` style |
| 4 | Friends table | On the page with its label above (round 1, change 3) | Back in a section box, label inside. Jay: it looks out of place without a container. This reverses round 1 | `friends-screen.tsx` |
| 5 | "Hear the cheers?" card | Shown on Friends to someone with a friend who was never asked | Removed. See "Notifications" below | `friends-screen.tsx`, `notifications-card.tsx` |
| 6 | Account's first box | Body text and "Sign out", no label | A red label first, as every other box has. "Signed in" in the pictures; the wording is a suggestion | `account-screen.tsx` |

Not now: alternating row colours in the friends table. Jay said "not yet".

## Follows from 2, and needs doing with it

- **Pressed state.** In light, `backgroundDeep` (`#E4D5B5`) and `squarePressed` (`#E6D9BC`) are nearly the same, so a press on an outlined button would show nothing. Suggest pressing goes to `background` (lighter), or use the pressed opacity the filled button has.
- **Switch halves: decided.** Jay said yes: the unselected halves of `Segments` (System / Light / Dark, Off / On, Board / List) take `backgroundDeep` too, as the buttons and the empty checkboxes do. `account-round-2.png` shows it on Account. Mind the Board / List switch under the card: it sits straight on the `backgroundDeep` page, so its unselected half will match the page and be held only by its rule. Look at it before shipping; if it reads badly, say so to Jay.
- **Where outlined buttons sit on the page colour.** Anywhere an outlined button is directly on `backgroundDeep` it would now match the page. Check Connect!, the dialogs (which are `background`, so fine) and a friend's card.

## Round 3, the same evening: the table

Jay settled the table's rules and took its header row out. Picture: `friends-round-3.png` (light and dark), which replaces the Friends half of `friends-round-2.png`.

| # | What | From | To | Where |
|---|---|---|---|---|
| 7 | The table's header row ("Friend / Card") | A filled row at the top | Removed. The "Your friends" label above does that job | `friends-table.tsx` |
| 8 | Rule round the table | 4pt | 2pt | `friends-table.tsx` |
| 9 | Rules between rows | 3pt | 2pt. Jay named only the rule round the table; this follows it so the lines inside are not heavier than the one outside. Say if he wants otherwise | `friends-table.tsx` |
| 10 | The three per-friend switches | Three outlined chips in a row, each as wide as its share | Three checkboxes with their labels beside them, in one row | `friends-table.tsx` |
| 11 | A checkbox | (new) | A 24pt square box with the 3pt `squareBorder` rule. Unchecked: `backgroundDeep`, as an outlined button. Checked: filled `accent` with an X in `accentText` (two 3pt bars crossed corner to corner). Square corners. Tap target at least 44pt with the label | `friends-table.tsx`; worth its own small component if a second place needs one |
| 12 | Checkbox labels | "Goals", "Bingos", "Blackouts" | "Square", "Bingo", "Blackout", in the small caps `label` style, in `text` | `NEWS_LABELS` |
| 13 | The line above them | "Tell me:" | "Alert me when my friend completes a:" (Jay's words), so it reads into the three labels | `friends-table.tsx` |

Jay tried a tick, a dauber blot and an X in ink before choosing the filled box with an X. The picture shows a mix of checked and unchecked on purpose; those states are made up.

**Backlog, from Jay, not for now:** he prefers "square" to "goal" as the word for the thing you finish, and thinks it should change elsewhere in the app too. He said that is a backlog item and that this session is about the UI. Add it to the backlog in `docs/product.md`; do not rename anything yet. Until then the two words sit side by side (this row says "Square", the board says "Tap a goal").

And the weights, in his words: sections 2pt, buttons 3pt. Buttons already have 3pt, so `ActionButton` and `Segments` keep their rule; only the box changes (item 1).

One thing to look at when building: the table's 2pt rule sits 16pt inside the box's 2pt rule, so there are two thin frames. Dropping the table's outer rule and keeping only the lines between friends is an alternative; not asked for.

## Notifications: what Jay asked for

Jay's words: the "Hear the cheers" section can go, since once notifications are on they can be turned off per person, and the app can ask for permission when someone selects goals, bingos or blackouts for a friend.

So:

- The three switches under each friend ("Tell me: Goals, Bingos, Blackouts") show whether or not this phone has been asked. Today they show only when notifications are on.
- Before the phone has been asked, they show as off.
- Tapping one when the phone has not been asked brings up Apple's question. After a yes, the switch is on.

The pictures show that state: every switch off.

This changes behaviour, not only looks, so read `docs/features/notifications.md` first and put the answers in `docs/decisions.md`.

Answered by Jay on 2026-12-08:

1. **After a yes, everything is on.** His words: "we default on them getting the alerts, and the user can turn them off as needed." So today's rule stays: a first yes turns on squares, bingos and blackouts for every friend, and the boxes show checked. The person unticks what they do not want.
2. **Cheers and new friends come on with that first yes too.** The switch on Account still turns everything off.

Still for the agent to work out, and to ask Jay about if the answer is not obvious:

3. **After a no.** Apple will not ask twice. A tap then has to say where to turn it on (Settings), as the Account switch does now.
4. **Leftovers.** `NotificationsButton` ("a quiet way back" after "Not now") and the `NotificationsDialog` shown after adding a friend both lead to the same question. With the switches always there, the button has no job; the dialog may still be worth keeping as the one moment the app offers.
5. **Height.** Always-on switches make each friend's row about three times taller. Fine for a handful of friends; worth a look at ten.
