# Reset app

Status: built, not yet on a device.

## User stories

- As someone who wants a clean start, I can put the app back to how it was
  when I first opened it.
- As someone signed in, I know before I do it that my board is still in my
  account afterwards.
- As someone who tapped it by mistake, I'm asked first and can back out.

## What done looks like

- A "Start over" section with a "Reset app" button sits at the bottom of the
  Account screen (signed in) and of the Connect! screen (signed out).
- It says what will happen before anything is pressed, and asks "Reset the
  app?" with "Keep everything" and "Reset".
- Resetting deletes what the app keeps on the device: the board and its
  title, what is waiting to sync, the board / list choice, the light / dark
  choice and whether the introduction has been seen (`DEVICE_KEYS` in
  `src/reset.ts`). The app then starts again, at the introduction.
- Signed in, it also signs this phone out. Other devices stay signed in.
- Nothing on the server is deleted. Signing in again brings the board back.

## Not done

- Deleting the board or the account on the server. Apple requires a way to
  delete an account before App Store release; that needs a server function
  and is its own piece of work. See `../open-questions.md`.
- A reset for someone signed out in a build with no menu (no backend): the
  Connect! screen is not reachable there.
