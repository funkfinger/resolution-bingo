---
# The privacy policy: the only copy. The page at /bingo/privacy/ is built from
# this file, and that address is on the App Store listing, so it never moves.
# Its words were checked against what the app and server do: change them only
# when the app changes or to correct them, with Jay's yes on the wording.
layout: page.njk
title: Funkfinger Bingo privacy policy
description: What Funkfinger Bingo keeps, where, and how to delete it.
updated: January 1, 2027
---

Funkfinger Bingo is a bingo card of fun things you want to do this year. This page says
what the app keeps, where, and how to get rid of it.

## The short version

- You can use the app without an account. Then your card stays on your phone.
- If you sign in, your board is kept on our server so you don’t lose it, and so friends
  you choose can see it.
- A photo you add to a goal is kept with your board. Only you and your friends can see
  it, unless you make a share link: a share link shows them until you switch that off.
- Your card is never public unless you make a share link for it. You can turn the link
  off whenever you like.
- No ads, no tracking, no analytics. We don’t sell or share your data.
- If the app crashes, a report about the crash is sent so we can fix it. It doesn’t say
  who you are or what is on your card.
- You can delete your account, and everything in it, from inside the app.

## If you don’t sign in

Your board, its goals, any photos you add and your settings are stored on your phone
only. We never see them. Deleting the app deletes them.

The one thing that can leave your phone is a crash report, described under “If the app
crashes” below.

## If you sign in

Signing in uses Sign in with Apple. We never see your Apple password. When you sign in,
our server keeps:

- **Your screen name.** It is the name friends see. It starts as the name Apple shares,
  if you let it, and you can change it on the Account screen to anything you like. We
  don’t ask Apple for your email address and we don’t keep one.
- **Your account id and invite code.** The id is how the server knows which board is
  yours. The invite code is what you give someone to become friends.
- **Your board.** Its title, your goals, which squares are free, whether you have sealed
  it, and when you marked each one done.
- **Photos you add.** When you’ve done a goal you can add a photo to it. Nobody has to.
  If you do, the photo is kept with your board, one per goal, made smaller first. Photos
  you added before signing in are sent when you sign in. A photo is removed when you
  remove it, when you clear the goal, or when you delete your account. If you mark a
  goal not done, its photo is kept but not shown. You can write a short caption under a
  photo; it is kept and removed with the photo, and your friends can read it.
- **Your friends and cheers.** Who you are friends with in the app, and the cheers you
  give and get.
- **A token from Apple.** It lets us tell Apple to forget the app if you delete your
  account. It is used for that and nothing else.
- **A notification token, if you turn notifications on.** It is how a notification finds
  your phone. One is kept per phone, with a scrambled code that stands for that phone, so
  nobody else can take over its notifications. Both are removed when you turn
  notifications off, sign out or delete your account.
- **What you want to hear about each friend.** If you switch off a friend’s finished
  goals, bingos or blackouts, we keep that choice so the server knows not to send them.
  It is removed if either of you deletes your account or you stop being friends.
- **Reports.** If you report a friend, we keep your report: the reason you chose, a copy
  of that friend’s name and goals as they were, which goals had a photo, and each photo’s
  caption. The photos themselves aren’t copied.
- **A share link, if you make one.** A long random code kept with your board, and
  whether it shares your photos. The code is what makes your link yours. It is replaced
  when you make a new link, and removed when you stop sharing or delete your account.
- **Wrong invite codes.** When a code you type doesn’t match anyone, we keep the time
  for an hour, to stop codes being guessed.

## Who can see it

- You.
- People you have become friends with in the app, by swapping an invite code. They can
  see your name, your board and the photos on it. If a friend has notifications on,
  their phone tells them when you finish a goal, with its photo if you added one, get a
  bingo or fill your card, unless they have switched that off.
- **Anyone who has your share link, if you make one.** In the app you can make a link
  that shows your card in a web browser, to people who don’t have the app. Nothing is
  shared until you make one. Anyone who has the link can see your card’s title, your
  goals, which ones are done, and your free squares, with no account. They see the card
  as it is when they look, so goals you add later show too. The link doesn’t show your
  name (unless you put it in the title), when you did each goal, your friends, or their
  cheers. The link can’t be guessed, but anyone it is passed on to can open it. Stop
  sharing, or make a new link, and the old one stops working at once.
- **Your photos on a share link, unless you switch them off.** A share link shows the
  photos on goals you’ve done unless you turn off **Share my photos** for it. It starts
  on, and the app says so before you make the link. With it on, anyone who has the link
  can also see those photos. A link made before December 8, 2026 keeps the setting it
  had. Your photos stay in private storage: our server hands them to the page one at a
  time, and only while the link works and the switch is on. Turn it off and the photos
  stop showing at once; when a link stops working, so do its photos. A browser that
  already has a picture may keep it for up to five minutes.
- Us, the people who run the app, when we need to in order to keep it working.
- Nobody else.

## If you open someone’s share link

The page that shows a shared card is at bingo.funkfinger.com. It has no ads, no tracking
and no analytics, sets no cookies and keeps nothing on your device. It doesn’t ask who
you are, and the person who shared the card isn’t told that you looked. To show the
page, the services that host it and the card (Amazon Web Services and Supabase, below)
receive what any website receives: your internet address and what kind of browser you
use. We don’t use that to work out who you are. Photos on a card, when its owner shows
them, are fetched from the same server.

Under the card is a link to report it. That opens an email to us; we get what you choose
to send.

## If the app crashes

If the app crashes or hits an error, it sends a report so we can find the problem and
fix it. This happens whether or not you are signed in. A report holds:

- What went wrong, and where in the app’s code.
- The model of your phone or iPad, its version of iOS, and things like how much memory
  and storage were free at the time.
- Which version of the app you have.
- A random id for this copy of the app, made by the crash reporting software, so that
  several reports from one phone can be told from reports from many. It isn’t your
  account id and isn’t tied to it.

A report doesn’t hold your name, your account, your goals, your photos or your friends.
The app is set not to send a record of what you tapped or which pages it fetched, and
the service is told not to keep your internet address.

Reports go to Sentry (see below), which keeps each one for up to 90 days. They aren’t
tied to your account, so deleting your account doesn’t remove them, and we can’t pick
out yours.

## Who else is involved

We use a few services to run the app. They handle data only to do that job.

- **Apple**, for Sign in with Apple.
- **Supabase**, which hosts the server, database and file storage where signed-in boards
  and their photos are kept. A shared card is fetched from there when someone opens its
  link, and so are its photos unless you’ve switched them off.
- **Expo**, which delivers app updates and passes notifications on to Apple. A
  notification carries your friend’s name and the goal it is about. If that goal has a
  photo, it also carries a private link to the photo, which works for one day. Your
  friend’s phone uses it to show the photo on the notification. Checking for an update
  is not tied to your account.
- **Amazon Web Services**, which sends us an email when someone is reported. The email
  carries what the report holds: both people’s names, and the reported person’s goals as
  they were and which had a photo. It also hosts this website and the page that shows a
  shared card.
- **Sentry**, which receives crash reports (see “If the app crashes” above). Its servers
  are in the United States.

We don’t use advertising or analytics services, and we don’t sell, rent or trade your
data with anyone.

## What the app doesn’t collect

Your location, contacts, health data, browsing history, or anything about how you use
other apps. The app has no ads and doesn’t track you across apps or websites.

The app uses the camera only when you tap Take a photo. From your photo library it gets
only the one picture you choose; it can’t look through the rest. It doesn’t record video
or sound.

Printing your board happens on your phone. The printed page isn’t sent to us.

## How long we keep it

Until you delete it. There’s no automatic expiry. Crash reports are the exception: they
are gone after 90 days at most.

## Deleting your data

- **Delete your account:** in the app, open the menu, go to Account, and tap Delete my
  account. Your account, name, invite code, board, photos, friends list and cheers are
  removed from our server for good, and the phone is cleared. A share link stops working
  at the same moment. We also tell Apple to take the app off your Sign in with Apple
  list. One thing stays: if a friend reported you, the copy of your name and goals in
  their report is kept until we have dealt with it.
- **Can’t get into the app?** Write to us at the address below and we’ll delete your
  account for you.

## Children

The app isn’t aimed at children under 13, and we don’t knowingly collect data from them.
If you think a child has made an account, write to us and we’ll delete it.

## Changes

If this policy changes, we’ll update this page and the date at the top. If the change is
a big one, we’ll say so in the app.

<!-- Every change to this policy gets a line here, newest first: the date,
     then what changed, in plain words. Change `updated` at the top too. -->

What has changed so far:

- **January 1, 2027:** if you turn notifications on, a scrambled code that stands for your
  phone is now kept beside its notification token, so nobody else can take over your
  notifications.
- **December 14, 2026:** added sealing. Your board now keeps whether you have sealed it
  (a yes or no, not when), and friends can see whether it is sealed.
- **December 13, 2026:** added captions. You can write a short caption under a photo on
  your goal; it is kept with the photo, friends can read it, and a report about a friend
  copies their captions along with their goals.
- **December 8, 2026:** you can change your screen name, the name friends see, on the
  Account screen. Before, it was only the name Apple shared.
- **December 8, 2026:** a new share link now shows the photos on goals you’ve done
  unless you switch them off; before, it showed none until you switched them on. The
  switch is now called Share my photos. Links made earlier keep the setting they had.
- **December 7, 2026:** added that a notification about a finished goal can show its
  photo, and that a link to the photo, which works for one day, passes through Expo and
  Apple to reach your friend’s phone.
- **December 6, 2026:** added crash reports. If the app crashes it now sends a report to
  Sentry, whether or not you are signed in. Said what a report holds and doesn’t, and
  how long it is kept. “Nothing leaves your phone” without an account became “your card
  stays on your phone”.
- **December 6, 2026:** added that a share link can show your photos, if you turn on
  Show my photos for it. Said that it starts off, who can see the photos when it is on,
  and how to take them away again.
- **December 6, 2026:** added that a report about a friend also keeps which of their
  goals had a photo.
- **December 6, 2026:** corrected what happens to a photo when you mark its goal not
  done: it is kept but not shown, not removed.
- **December 6, 2026:** added photos: if you add one to a goal you’ve done while signed
  in, it is kept with your board, and you and your friends can see it. Said when it is
  removed, and that the app uses the camera and your photo library only when you ask it
  to.
- **December 5, 2026:** added share links: if you make one, anyone who has it can see
  your card in a web browser. Said what the link shows and doesn’t, how to turn it off,
  and what the page that shows a shared card receives.
- **December 4, 2026:** added that friends can be told when you finish a goal, and that
  the choices you make about what to hear from each friend are kept. Took out “Reset
  app”, which the app no longer has.
- **December 4, 2026:** added notifications (a token per phone, and Expo passing them to
  Apple), reports about a friend, and the times of wrong invite codes.
- **December 2, 2026:** first version.

## Contact

Questions, or want something deleted? Write to
[info@funkfinger.com](mailto:info@funkfinger.com).

Funkfinger Bingo is made by [@funkfinger](https://github.com/funkfinger).
