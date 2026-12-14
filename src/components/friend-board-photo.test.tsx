import type { SupabaseClient } from '@supabase/supabase-js';
import { render, screen, userEvent } from '@testing-library/react-native';

import {
  createBoard,
  setSquareCaption,
  setSquareTitle,
  toggleSquare,
  type Board,
} from '@/board/board';
import { loadCheers } from '@/friends/cheers-remote';
import { loadFriendBoard } from '@/friends/friend-board';
import { PHOTO_COPY } from '@/photo/photo';
import type { KeptPhotos } from '@/photo/photo-store';

import { FriendBoard } from './friend-board';

jest.mock('@/notifications/notifications', () => ({ announce: jest.fn(async () => {}) }));
jest.mock('@/friends/friend-board', () => ({ loadFriendBoard: jest.fn() }));
jest.mock('@/friends/cheers-remote', () => ({
  ...jest.requireActual<typeof import('@/friends/cheers-remote')>('@/friends/cheers-remote'),
  loadCheers: jest.fn(),
}));

const client = {} as SupabaseClient;
const ada = { id: 'ada', name: 'Ada' };
const link = (index: number) => ({
  uri: `https://files.test/${index}.jpg`,
  cacheKey: `${index}@1`,
});

/** "Fly a kite" is done, with a caption; "Go bowling" is not. */
function adasBoard(): Board {
  let board = setSquareTitle(createBoard(), 0, 'Fly a kite');
  board = setSquareCaption(toggleSquare(board, 0), 0, 'so windy');
  return { ...setSquareTitle(board, 1, 'Go bowling'), sealed: true };
}

async function renderBoard(loadPhotos: () => Promise<KeptPhotos>) {
  jest.mocked(loadFriendBoard).mockResolvedValue({ id: 'b1', board: adasBoard() });
  jest.mocked(loadCheers).mockResolvedValue([]);
  const asked = jest.fn(loadPhotos);
  await render(
    <FriendBoard
      client={client}
      userId="me"
      friend={ada}
      onBack={jest.fn()}
      onRemoved={jest.fn()}
      loadPhotos={asked}
    />,
  );
  await screen.findByTestId('board-card');
  return { user: userEvent.setup(), asked };
}

describe("a photo on a friend's goal", () => {
  it('is asked for by that friend and that card', async () => {
    const { asked } = await renderBoard(async () => ({}));
    expect(asked).toHaveBeenCalledWith(client, 'ada', 'b1');
  });

  it('shows on a goal that is done, to look at only', async () => {
    const { user } = await renderBoard(async () => ({ 0: link(0) }));
    await user.press(screen.getByLabelText(/Fly a kite/));

    expect(await screen.findByLabelText(PHOTO_COPY.label)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: PHOTO_COPY.remove })).toBeNull();
    expect(screen.queryByRole('button', { name: PHOTO_COPY.take })).toBeNull();
    // Its caption under it, to read, not to change.
    expect(screen.getByTestId('square-photo-caption')).toHaveTextContent('so windy');
    expect(screen.queryByLabelText(PHOTO_COPY.captionLabel)).toBeNull();
  });

  it('stays hidden on a goal that is not done, even if the account still has one', async () => {
    const { user } = await renderBoard(async () => ({ 0: link(0), 1: link(1) }));
    await user.press(screen.getByLabelText(/Go bowling/));
    expect(screen.queryByTestId('square-photo')).toBeNull();
  });

  it('is simply not there on a done goal without one', async () => {
    const { user } = await renderBoard(async () => ({}));
    await user.press(screen.getByLabelText(/Fly a kite/));
    expect(screen.queryByTestId('square-photo')).toBeNull();
    expect(screen.queryByRole('button', { name: PHOTO_COPY.take })).toBeNull();
  });

  it('leaves the card as it is when the photos cannot be had', async () => {
    const { user } = await renderBoard(async () => {
      throw new Error('offline');
    });
    await user.press(screen.getByLabelText(/Fly a kite/));
    expect(screen.queryByTestId('square-photo')).toBeNull();
    expect(screen.getByRole('button', { name: 'Close' })).toBeOnTheScreen();
  });
});
