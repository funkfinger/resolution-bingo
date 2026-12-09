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
- **Other unselected surfaces.** The unselected halves of `Segments` (System / Light / Dark, Off / On) and the off chips in the friends table are still `background`. On Account a tan "Sign out" now sits above cream switch halves. Ask Jay whether they change with the buttons.
- **Where outlined buttons sit on the page colour.** Anywhere an outlined button is directly on `backgroundDeep` it would now match the page. Check Connect!, the dialogs (which are `background`, so fine) and a friend's card.

## Round 3, the same evening: the table

Jay settled the table's rules and took its header row out. Picture: `friends-round-3.png` (light and dark), which replaces the Friends half of `friends-round-2.png`.

| # | What | From | To | Where |
|---|---|---|---|---|
| 7 | The table's header row ("Friend / Card") | A filled row at the top | Removed. The "Your friends" label above does that job | `friends-table.tsx` |
| 8 | Rule round the table | 4pt | 2pt | `friends-table.tsx` |
| 9 | Rules between rows | 3pt | 2pt. Jay named only the rule round the table; this follows it so the lines inside are not heavier than the one outside. Say if he wants otherwise | `friends-table.tsx` |
| 10 | Rule round the Goals, Bingos and Blackouts switches | 2pt | 3pt, as a button | `friends-table.tsx`, `chip` |
| 11 | The line above the switches | "Tell me:" | "Alert me when my friend completes:" (Jay's words) | `friends-table.tsx` |

And the weights, in his words: sections 2pt, buttons 3pt. Buttons already have 3pt, so `ActionButton` and `Segments` keep their rule; only the box changes (item 1).

One thing to look at when building: the table's 2pt rule sits 16pt inside the box's 2pt rule, so there are two thin frames. Dropping the table's outer rule and keeping only the lines between friends is an alternative; not asked for.

## Notifications: what Jay asked for

Jay's words: the "Hear the cheers" section can go, since once notifications are on they can be turned off per person, and the app can ask for permission when someone selects goals, bingos or blackouts for a friend.

So:

- The three switches under each friend ("Tell me: Goals, Bingos, Blackouts") show whether or not this phone has been asked. Today they show only when notifications are on.
- Before the phone has been asked, they show as off.
- Tapping one when the phone has not been asked brings up Apple's question. After a yes, the switch is on.

The pictures show that state: every switch off.

This changes behaviour, not only looks, so read `docs/features/notifications.md` first and put the answers in `docs/decisions.md`. Questions the request leaves open, for Jay:

1. **After a yes, what is on?** Today's rule is that everything is on for every friend until switched off. Someone who tapped "Bingos" for one friend would then get goals, bingos and blackouts for all of them. The other reading is that only the tapped switch comes on, which means writing "off" for everything else.
2. **Cheers and new friends.** The card also covered "a friend cheers you on" and "joins you", which have no per-friend switch. Do they come on with the first yes? The switch on Account already covers turning everything off.
3. **After a no.** Apple will not ask twice. A tap then has to say where to turn it on (Settings), as the Account switch does now.
4. **Leftovers.** `NotificationsButton` ("a quiet way back" after "Not now") and the `NotificationsDialog` shown after adding a friend both lead to the same question. With the switches always there, the button has no job; the dialog may still be worth keeping as the one moment the app offers.
5. **Height.** Always-on switches make each friend's row about three times taller. Fine for a handful of friends; worth a look at ten.
