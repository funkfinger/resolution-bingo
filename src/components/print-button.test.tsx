import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import * as Print from 'expo-print';
import { Alert, Platform, type AlertButton } from 'react-native';

import { createBoard, setSquareTitle, toggleSquare, type Board } from '@/board/board';
import { boardPrintHtml } from '@/board/board-print';

import type { ShownPhotos } from '@/photo/photo-sync';

import { PRINT_COPY, PrintButton, photosForPrint, printBoard } from './print-button';

jest.mock('@/photo/camera', () => ({ printPicture: jest.fn() }));

jest.mock('expo-print', () => ({ printAsync: jest.fn() }));

const printAsync = jest.mocked(Print.printAsync);
let alert: jest.SpyInstance;

const TITLE = 'My Goals 2027';
const goals: Board = setSquareTitle(
  setSquareTitle(createBoard(), 0, 'Try pottery'),
  1,
  'See a play',
);
const daubed: Board = toggleSquare(goals, 0);

beforeEach(() => {
  jest.clearAllMocks();
  printAsync.mockResolvedValue();
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

afterEach(() => {
  alert.mockRestore();
});

async function pressPrint(board: Board) {
  await render(<PrintButton board={board} title={TITLE} />);
  await userEvent.setup().press(screen.getByRole('button', { name: 'Print your board' }));
}

/** The answers offered by the question, by their text. */
function answers(): Record<string, AlertButton> {
  const [, , buttons] = alert.mock.calls[0] as [string, string, AlertButton[]];
  return Object.fromEntries(buttons.map((button) => [button.text, button]));
}

describe('PrintButton', () => {
  it('asks only colour or black and white when nothing is done yet', async () => {
    await pressPrint(goals);
    expect(alert).toHaveBeenCalledWith(PRINT_COPY.title, PRINT_COPY.askLook, expect.any(Array));
    expect(Object.keys(answers())).toEqual([
      PRINT_COPY.colour,
      PRINT_COPY.black,
      PRINT_COPY.cancel,
    ]);
    expect(printAsync).not.toHaveBeenCalled();
    answers()[PRINT_COPY.black].onPress?.();
    await waitFor(() =>
      expect(printAsync).toHaveBeenCalledWith({
        html: boardPrintHtml(goals, TITLE, { daubed: false, colour: false, ios: true }),
      }),
    );
  });

  it('asks colour or black and white, with daubs or clean, when a goal is done', async () => {
    await pressPrint(daubed);
    expect(alert).toHaveBeenCalledWith(PRINT_COPY.title, PRINT_COPY.ask, expect.any(Array));
    expect(Object.keys(answers())).toEqual([
      PRINT_COPY.colourDaubed,
      PRINT_COPY.colourClean,
      PRINT_COPY.blackDaubed,
      PRINT_COPY.blackClean,
      PRINT_COPY.cancel,
    ]);
    expect(printAsync).not.toHaveBeenCalled();
  });

  it.each([
    [PRINT_COPY.colourDaubed, { daubed: true, colour: true }],
    [PRINT_COPY.colourClean, { daubed: false, colour: true }],
    [PRINT_COPY.blackDaubed, { daubed: true, colour: false }],
    [PRINT_COPY.blackClean, { daubed: false, colour: false }],
  ])('prints "%s" as chosen', async (answer, look) => {
    await pressPrint(daubed);
    answers()[answer].onPress?.();
    const html = boardPrintHtml(daubed, TITLE, { ...look, ios: true });
    expect(html.includes('class="blot"')).toBe(look.daubed);
    await waitFor(() => expect(printAsync).toHaveBeenCalledWith({ html }));
  });

  it('prints nothing on "Not now"', async () => {
    await pressPrint(daubed);
    const cancel = answers()[PRINT_COPY.cancel];
    expect(cancel.style).toBe('cancel');
    expect(cancel.onPress).toBeUndefined();
    expect(printAsync).not.toHaveBeenCalled();
  });

  it('is not shown on the web, where printing would print the screen', async () => {
    const os = jest.replaceProperty(Platform, 'OS', 'web');
    await render(<PrintButton board={goals} title={TITLE} />);
    expect(screen.queryByRole('button')).toBeNull();
    os.restore();
  });
});

const colourClean = { daubed: false, colour: true };
const colourDaubed = { daubed: true, colour: true };

describe('printBoard', () => {
  it('lays the page out for iOS on an iPhone, and for a browser elsewhere', async () => {
    await printBoard(goals, TITLE, colourClean);
    expect(printAsync).toHaveBeenLastCalledWith({
      html: boardPrintHtml(goals, TITLE, { ...colourClean, ios: true }),
    });
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    await printBoard(goals, TITLE, colourClean);
    expect(printAsync).toHaveBeenLastCalledWith({
      html: boardPrintHtml(goals, TITLE, colourClean),
    });
    os.restore();
  });

  it('says nothing when the dialog is closed without printing', async () => {
    printAsync.mockRejectedValue(new Error('Printing did not complete'));
    await expect(printBoard(goals, TITLE, colourClean)).resolves.toBeUndefined();
  });

  it('says nothing when a photo cannot be made ready either', async () => {
    const picture = jest.fn(async () => {
      throw new Error('no');
    });
    await expect(printBoard(daubed, TITLE, colourDaubed, photos, picture)).resolves.toBeUndefined();
    expect(printAsync).toHaveBeenCalledWith({
      html: boardPrintHtml(daubed, TITLE, { ...colourDaubed, ios: true }),
    });
  });
});

const kite = { uri: 'file:///kite.jpg', width: 1600, height: 1200 };
/** Square 0 is done and has a photo; square 1 is not done and still has one, hidden. */
const photos: ShownPhotos = { 0: kite, 1: { uri: 'file:///play.jpg', width: 1, height: 1 } };
const made = (uri: string) => `data:image/jpeg;base64,${uri}`;

describe('photos on the printed card', () => {
  it('are on a daubed card, made small first, on done goals only', async () => {
    const picture = jest.fn(async (uri: string) => made(uri));
    await render(<PrintButton board={daubed} title={TITLE} photos={photos} picture={picture} />);
    await userEvent.setup().press(screen.getByRole('button', { name: 'Print your board' }));
    answers()[PRINT_COPY.colourDaubed].onPress?.();

    const html = boardPrintHtml(daubed, TITLE, {
      ...colourDaubed,
      photos: { 0: made(kite.uri) },
      ios: true,
    });
    await waitFor(() => expect(printAsync).toHaveBeenCalledWith({ html }));
    expect(html).toContain('class="photo"');
    expect(picture).toHaveBeenCalledTimes(1);
    expect(picture).toHaveBeenCalledWith(kite.uri);
  });

  it('are not on a clean card, and are not even made ready', async () => {
    const picture = jest.fn(async (uri: string) => made(uri));
    await printBoard(daubed, TITLE, colourClean, photos, picture);
    expect(picture).not.toHaveBeenCalled();
    expect(printAsync).toHaveBeenCalledWith({
      html: boardPrintHtml(daubed, TITLE, { ...colourClean, ios: true }),
    });
  });

  it("fall back to the account's copy when the phone's has gone", async () => {
    const spare = { uri: 'https://files.test/0.jpg', cacheKey: '0@1' };
    const picture = jest.fn(async (uri: string) => {
      if (uri === kite.uri) throw new Error('No such file');
      return made(uri);
    });
    expect(await photosForPrint(daubed, { 0: { ...kite, spare } }, picture)).toEqual({
      0: made(spare.uri),
    });
  });

  it('leave out a photo that cannot be made ready, and one for a square that is not there', async () => {
    const picture = jest.fn(async (uri: string) => {
      if (uri === kite.uri) throw new Error('no');
      return made(uri);
    });
    expect(await photosForPrint(daubed, { 0: kite, 99: kite }, picture)).toEqual({});
  });
});
