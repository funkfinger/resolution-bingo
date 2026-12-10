import * as ExpoClipboard from 'expo-clipboard';
import type { SupabaseClient } from '@supabase/supabase-js';
import { act, fireEvent, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { Alert, Platform, Share, type AlertButton } from 'react-native';

import { createStarterBoard, setSquareTitle, toggleSquare } from '@/board/board';
import type { Picture } from '@/share/picture';

import {
  loadShare,
  makeShare,
  setSharePhotos,
  stopShare,
  type ShareState,
} from '@/share/share-remote';

import { SHARE_COPY, ShareButton } from './share-button';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));
const setStringAsync = jest.mocked(ExpoClipboard.setStringAsync);

jest.mock('@/share/share-remote', () => ({
  ...jest.requireActual<typeof import('@/share/share-remote')>('@/share/share-remote'),
  loadShare: jest.fn(),
  makeShare: jest.fn(),
  setSharePhotos: jest.fn(),
  stopShare: jest.fn(),
}));

const load = jest.mocked(loadShare);
const make = jest.mocked(makeShare);
const stop = jest.mocked(stopShare);
const setPhotos = jest.mocked(setSharePhotos);
const client = {} as SupabaseClient;

const TITLE = 'My Goals 2027';
const board = toggleSquare(setSquareTitle(createStarterBoard(), 0, 'Try pottery'), 0);
const FILE = 'file:///tmp/card.png';
const picture = { take: jest.fn(), send: jest.fn() } satisfies Picture;
const hidden = { includeHiddenElements: true };

const ID = 'Ab3_dE-6hI9kLmN2pQr5tU';
const NEW_ID = 'Zz9_yX-8wV7uTsR6qPo5nM';
const LINK = `https://bingo.funkfinger.com/${ID}`;
const off: ShareState = { status: 'off', boardId: 'board-1' };
const on: ShareState = { status: 'on', boardId: 'board-1', shareId: ID, photos: false };
const withPhotos: ShareState = { ...on, photos: true };
const photoSwitch = () => screen.getByRole('switch', { name: SHARE_COPY.photos });

let share: jest.SpyInstance;
let alert: jest.SpyInstance;
const user = userEvent.setup();
const press = (name: string) => user.press(screen.getByRole('button', { name }));

beforeEach(() => {
  jest.clearAllMocks();
  share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  picture.take.mockResolvedValue(FILE);
  picture.send.mockResolvedValue(undefined);
});

afterEach(() => {
  share.mockRestore();
  alert.mockRestore();
});

const button = (with_: SupabaseClient | null, userId: string | null) => (
  <ShareButton client={with_} userId={userId} board={board} title={TITLE} picture={picture} />
);

/** Presses the answer with these words on the question the button asked. */
async function answer(text: string) {
  const [, , buttons] = alert.mock.calls[0] as [string, string, AlertButton[]];
  const chosen = buttons.find((each) => each.text === text);
  await act(async () => chosen?.onPress?.());
}

/** Draws the button and opens the link's sheet. */
async function open(state: ShareState | Error, userId: string | null = 'me') {
  if (state instanceof Error) load.mockRejectedValue(state);
  else load.mockResolvedValue(state);
  await render(button(client, userId));
  await press('Share your card');
  await answer(SHARE_COPY.link);
}

/** The card drawn out of sight has been laid out, so its picture can be taken. */
const laidOut = () => fireEvent(screen.getByTestId('card-picture', hidden), 'layout');

describe('ShareButton', () => {
  it('asks the server nothing until it is pressed', async () => {
    await render(button(client, 'me'));
    expect(load).not.toHaveBeenCalled();
    expect(screen.queryByText(SHARE_COPY.title)).toBeNull();
  });

  it('asks which: a picture or a link', async () => {
    await render(button(client, 'me'));
    await press('Share your card');
    const [title, words, buttons] = alert.mock.calls[0] as [string, string, AlertButton[]];
    expect([title, words]).toEqual([SHARE_COPY.title, SHARE_COPY.ask]);
    expect(buttons.map((each) => each.text)).toEqual([
      SHARE_COPY.picture,
      SHARE_COPY.link,
      SHARE_COPY.notNow,
    ]);
    expect(load).not.toHaveBeenCalled();
    expect(picture.take).not.toHaveBeenCalled();
  });

  it('opens the sheet and asks how things stand for my card this board year', async () => {
    await open(off);
    expect(await screen.findByText(SHARE_COPY.off)).toBeOnTheScreen();
    expect(load).toHaveBeenCalledWith(client, 'me', expect.any(Number));
  });
});

describe('a picture of the card', () => {
  it('draws the card out of sight, takes its picture and opens the share sheet', async () => {
    await render(button(client, 'me'));
    await press('Share your card');
    expect(screen.queryByTestId('card-picture', hidden)).toBeNull();
    await answer(SHARE_COPY.picture);
    expect(screen.getByText(TITLE, hidden)).toBeOnTheScreen();
    // Not until there is something to take a picture of.
    expect(picture.take).not.toHaveBeenCalled();
    await laidOut();
    await waitFor(() => expect(picture.send).toHaveBeenCalledWith(FILE));
    expect(picture.take).toHaveBeenCalledTimes(1);
    // And the card is put away again.
    await waitFor(() => expect(screen.queryByTestId('card-picture', hidden)).toBeNull());
    expect(load).not.toHaveBeenCalled();
  });

  it('takes one picture however often the card is laid out', async () => {
    await render(button(client, 'me'));
    await press('Share your card');
    await answer(SHARE_COPY.picture);
    // The first picture is still being taken when the card is laid out again.
    let taken: (uri: string) => void = () => {};
    picture.take.mockReturnValue(new Promise<string>((resolve) => (taken = resolve)));
    await laidOut();
    await laidOut();
    await act(async () => taken(FILE));
    await waitFor(() => expect(picture.send).toHaveBeenCalledTimes(1));
    expect(picture.take).toHaveBeenCalledTimes(1);
  });

  it('needs no server and no sign-in: with neither it is the only thing to share', async () => {
    await render(button(null, null));
    await press('Share your card');
    expect(alert).not.toHaveBeenCalled();
    await laidOut();
    await waitFor(() => expect(picture.send).toHaveBeenCalledWith(FILE));
  });

  it('says so when the picture could not be made, and sends nothing', async () => {
    picture.take.mockRejectedValue(new Error('no picture'));
    await render(button(client, 'me'));
    await press('Share your card');
    await answer(SHARE_COPY.picture);
    await laidOut();
    await waitFor(() =>
      expect(alert).toHaveBeenLastCalledWith(SHARE_COPY.title, SHARE_COPY.pictureFailed),
    );
    expect(picture.send).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByTestId('card-picture', hidden)).toBeNull());
  });

  it('says nothing when the share sheet is closed without sending', async () => {
    picture.send.mockRejectedValue(new Error('closed'));
    await render(button(client, 'me'));
    await press('Share your card');
    await answer(SHARE_COPY.picture);
    await laidOut();
    await waitFor(() => expect(screen.queryByTestId('card-picture', hidden)).toBeNull());
    expect(alert).toHaveBeenCalledTimes(1); // the question, and nothing after it
  });
});

describe('in a browser', () => {
  const real = Platform.OS;
  beforeEach(() => {
    Platform.OS = 'web';
  });
  afterEach(() => {
    Platform.OS = real;
  });

  it('goes straight to the link: a browser cannot take the picture', async () => {
    load.mockResolvedValue(off);
    await render(button(client, 'me'));
    await press('Share your card');
    expect(alert).not.toHaveBeenCalled();
    expect(await screen.findByText(SHARE_COPY.off)).toBeOnTheScreen();
  });

  it('is not there without a server', async () => {
    await render(button(null, null));
    expect(screen.queryByRole('button', { name: 'Share your card' })).toBeNull();
  });
});

describe('not signed in', () => {
  it('says where to sign in, and asks the server nothing', async () => {
    await open(off, null);
    expect(screen.getByText(SHARE_COPY.signedOut)).toBeOnTheScreen();
    expect(load).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: SHARE_COPY.make })).toBeNull();
  });

  it('closes', async () => {
    await open(off, null);
    await press(SHARE_COPY.close);
    expect(screen.queryByText(SHARE_COPY.signedOut)).toBeNull();
  });
});

describe('a card that is not shared', () => {
  it('says what a link shows and hides before making one', async () => {
    await open(off);
    expect(await screen.findByText(SHARE_COPY.off)).toBeOnTheScreen();
    expect(screen.getByText(SHARE_COPY.offMore)).toBeOnTheScreen();
    expect(make).not.toHaveBeenCalled();
  });

  it('makes a link and shows it', async () => {
    make.mockResolvedValue(ID);
    setPhotos.mockResolvedValue(true);
    await open(off);
    await press(SHARE_COPY.make);
    expect(make).toHaveBeenCalledWith(client, 'board-1');
    expect(await screen.findByText(LINK)).toBeOnTheScreen();
    expect(screen.getByText(SHARE_COPY.on)).toBeOnTheScreen();
  });

  it('makes nothing on "Not now"', async () => {
    await open(off);
    await press(SHARE_COPY.notNow);
    expect(make).not.toHaveBeenCalled();
    expect(screen.queryByText(SHARE_COPY.off)).toBeNull();
  });

  it('says so when the link could not be made, and offers it again', async () => {
    make.mockRejectedValue(new Error('offline'));
    await open(off);
    await press(SHARE_COPY.make);
    expect(await screen.findByText(SHARE_COPY.failed)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: SHARE_COPY.make })).toBeOnTheScreen();
  });
});

describe('a shared card', () => {
  it('shows its link', async () => {
    await open(on);
    expect(await screen.findByText(LINK)).toBeOnTheScreen();
  });

  it('copies the link when it is tapped', async () => {
    await open(on);
    await userEvent.setup().press(await screen.findByRole('button', { name: "Your card's link" }));
    expect(setStringAsync).toHaveBeenCalledWith(LINK);
    expect(await screen.findByText('Copied!')).toBeOnTheScreen();
  });

  it('sends the link with the share sheet', async () => {
    await open(on);
    await press(SHARE_COPY.send);
    expect(share).toHaveBeenCalledWith({ message: `Here's my bingo card: ${LINK}` });
  });

  it('is not bothered when the share sheet is closed without sending', async () => {
    share.mockRejectedValue(new Error('dismissed'));
    await open(on);
    await press(SHARE_COPY.send);
    expect(screen.getByText(LINK)).toBeOnTheScreen();
  });

  it('asks before making a new link, and says the old one stops working', async () => {
    await open(on);
    await press(SHARE_COPY.renew);
    expect(screen.getByText(SHARE_COPY.askRenew)).toBeOnTheScreen();
    expect(make).not.toHaveBeenCalled();
  });

  it('keeps the link on "Keep this one"', async () => {
    await open(on);
    await press(SHARE_COPY.renew);
    await press(SHARE_COPY.keepLink);
    expect(make).not.toHaveBeenCalled();
    expect(screen.getByText(LINK)).toBeOnTheScreen();
  });

  it('makes a new link once agreed, and shows it instead of the old one', async () => {
    make.mockResolvedValue(NEW_ID);
    await open(on);
    await press(SHARE_COPY.renew);
    await press(SHARE_COPY.renew);
    expect(make).toHaveBeenCalledWith(client, 'board-1');
    expect(await screen.findByText(`https://bingo.funkfinger.com/${NEW_ID}`)).toBeOnTheScreen();
    expect(screen.queryByText(LINK)).toBeNull();
  });

  it('asks before it stops sharing', async () => {
    await open(on);
    await press(SHARE_COPY.stop);
    expect(screen.getByText(SHARE_COPY.askStop)).toBeOnTheScreen();
    expect(stop).not.toHaveBeenCalled();
  });

  it('keeps sharing on "Keep sharing"', async () => {
    await open(on);
    await press(SHARE_COPY.stop);
    await press(SHARE_COPY.keepSharing);
    expect(stop).not.toHaveBeenCalled();
    expect(screen.getByText(LINK)).toBeOnTheScreen();
  });

  it('stops sharing once agreed, and goes back to offering a link', async () => {
    stop.mockResolvedValue();
    await open(on);
    await press(SHARE_COPY.stop);
    await press(SHARE_COPY.stop);
    expect(stop).toHaveBeenCalledWith(client, 'board-1');
    expect(await screen.findByText(SHARE_COPY.off)).toBeOnTheScreen();
    expect(screen.queryByText(LINK)).toBeNull();
  });

  it('keeps showing the link when stopping did not get through', async () => {
    stop.mockRejectedValue(new Error('offline'));
    await open(on);
    await press(SHARE_COPY.stop);
    await press(SHARE_COPY.stop);
    expect(await screen.findByText(SHARE_COPY.failed)).toBeOnTheScreen();
    expect(screen.getByText(LINK)).toBeOnTheScreen();
  });

  it('closes', async () => {
    await open(on);
    await press(SHARE_COPY.close);
    expect(screen.queryByText(LINK)).toBeNull();
  });
});

describe('photos on a shared card', () => {
  it('are on for a link just made, and the sheet says who sees them', async () => {
    make.mockResolvedValue(ID);
    setPhotos.mockResolvedValue(true);
    await open(off);
    await press(SHARE_COPY.make);
    await screen.findByText(LINK);
    expect(make).toHaveBeenCalledWith(client, 'board-1');
    expect(setPhotos).toHaveBeenCalledWith(client, 'board-1', true);
    expect(photoSwitch()).toBeChecked();
    expect(screen.getByText(SHARE_COPY.photosOn)).toBeOnTheScreen();
    expect(screen.getByText(SHARE_COPY.photosNote)).toBeOnTheScreen();
  });

  it('says so before the link is made, and how to switch them off', async () => {
    await open(off);
    await screen.findByText(SHARE_COPY.off);
    expect(SHARE_COPY.offMore).toContain('with the photos on goals you’ve done');
    expect(SHARE_COPY.offMore).toContain('switch the photos off');
    expect(screen.getByText(SHARE_COPY.offMore)).toBeOnTheScreen();
    expect(SHARE_COPY.photos).toBe('Share my photos');
  });

  it('are shown as off, with the link still made, when turning them on did not get through', async () => {
    make.mockResolvedValue(ID);
    setPhotos.mockRejectedValue(new Error('offline'));
    await open(off);
    await press(SHARE_COPY.make);
    await screen.findByText(LINK);
    expect(photoSwitch()).not.toBeChecked();
    expect(screen.getByText(SHARE_COPY.photosOff)).toBeOnTheScreen();
  });

  it('are not turned on when the link could not be made', async () => {
    make.mockRejectedValue(new Error('offline'));
    await open(off);
    await press(SHARE_COPY.make);
    await screen.findByText(SHARE_COPY.failed);
    expect(setPhotos).not.toHaveBeenCalled();
  });

  it('are not offered before there is a link', async () => {
    await open(off);
    await screen.findByText(SHARE_COPY.off);
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('show as on when the server says so', async () => {
    await open(withPhotos);
    await screen.findByText(LINK);
    expect(photoSwitch()).toBeChecked();
    expect(screen.getByText(SHARE_COPY.photosOn)).toBeOnTheScreen();
  });

  it('turn on when the switch is pressed', async () => {
    setPhotos.mockResolvedValue(true);
    await open(on);
    await screen.findByText(LINK);
    await user.press(photoSwitch());
    expect(setPhotos).toHaveBeenCalledWith(client, 'board-1', true);
    await screen.findByText(SHARE_COPY.photosOn);
    expect(photoSwitch()).toBeChecked();
    expect(screen.getByText(LINK)).toBeOnTheScreen();
  });

  it('turn off again', async () => {
    setPhotos.mockResolvedValue(false);
    await open(withPhotos);
    await screen.findByText(LINK);
    await user.press(photoSwitch());
    expect(setPhotos).toHaveBeenCalledWith(client, 'board-1', false);
    await screen.findByText(SHARE_COPY.photosOff);
    expect(photoSwitch()).not.toBeChecked();
  });

  it('stay as they were, and the sheet says so, when the change did not get through', async () => {
    setPhotos.mockRejectedValue(new Error('offline'));
    await open(on);
    await screen.findByText(LINK);
    await user.press(photoSwitch());
    expect(await screen.findByText(SHARE_COPY.failed)).toBeOnTheScreen();
    expect(photoSwitch()).not.toBeChecked();
  });

  it('keep their choice when a new link is made', async () => {
    make.mockResolvedValue(NEW_ID);
    await open(withPhotos);
    await screen.findByText(LINK);
    await press(SHARE_COPY.renew);
    await press(SHARE_COPY.renew);
    await screen.findByText(`https://bingo.funkfinger.com/${NEW_ID}`);
    expect(photoSwitch()).toBeChecked();
  });

  it('are on again for a link made after sharing was stopped, whatever they were', async () => {
    stop.mockResolvedValue();
    make.mockResolvedValue(NEW_ID);
    setPhotos.mockResolvedValue(true);
    await open(on);
    await screen.findByText(LINK);
    await press(SHARE_COPY.stop);
    await press(SHARE_COPY.stop);
    await screen.findByText(SHARE_COPY.off);
    await press(SHARE_COPY.make);
    await screen.findByText(`https://bingo.funkfinger.com/${NEW_ID}`);
    expect(setPhotos).toHaveBeenCalledWith(client, 'board-1', true);
    expect(photoSwitch()).toBeChecked();
  });
});

describe('when things are not ready', () => {
  it('says the card has not reached the server yet', async () => {
    await open({ status: 'no-board' });
    expect(await screen.findByText(SHARE_COPY.noBoard)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: SHARE_COPY.make })).toBeNull();
  });

  it('says the server could not be reached, and tries again when asked', async () => {
    await open(new Error('offline'));
    expect(await screen.findByText(SHARE_COPY.failed)).toBeOnTheScreen();
    load.mockResolvedValue(on);
    await press(SHARE_COPY.retry);
    expect(await screen.findByText(LINK)).toBeOnTheScreen();
    expect(load).toHaveBeenCalledTimes(2);
  });
});
