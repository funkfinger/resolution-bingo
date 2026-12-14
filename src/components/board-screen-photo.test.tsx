import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import {
  createBoard,
  setSquareCaption,
  setSquareFree,
  setSquareTitle,
  toggleSquare,
} from '@/board/board';
import { loadBoard, saveBoard } from '@/board/board-storage';
import { type Camera, type Taken } from '@/photo/camera';
import { PHOTO_COPY, loadPhotos, savePhotos, type Photo } from '@/photo/photo';

import { BoardScreen } from './board-screen';

jest.mock('expo-print', () => ({ printAsync: jest.fn(() => Promise.resolve()) }));

const kite: Photo = { uri: 'file:///kite.jpg', width: 1600, height: 1200 };
const other: Photo = { uri: 'file:///other.jpg', width: 1200, height: 1600 };

function fakeCamera(taken: Taken | Error = { kind: 'photo', photo: kite }): Camera {
  const answer = () => (taken instanceof Error ? Promise.reject(taken) : Promise.resolve(taken));
  return { take: jest.fn(answer), choose: jest.fn(answer), copy: jest.fn(async () => kite) };
}

/** "Fly a kite" is done, "Go bowling" is not, and the third square is free. */
async function renderBoard(camera: Camera) {
  let board = setSquareTitle(createBoard(), 0, 'Fly a kite');
  board = toggleSquare(board, 0);
  board = setSquareTitle(board, 1, 'Go bowling');
  board = setSquareFree(board, 2, true);
  await saveBoard({ ...board, sealed: true });
  await render(<BoardScreen camera={camera} />);
  await screen.findByLabelText('My bingo board');
  return userEvent.setup();
}

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('a photo on a goal', () => {
  it('is offered on a goal that is done, two ways', async () => {
    const user = await renderBoard(fakeCamera());
    await user.press(screen.getByLabelText(/Fly a kite/));

    expect(screen.getByRole('button', { name: PHOTO_COPY.take })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: PHOTO_COPY.choose })).toBeOnTheScreen();
    expect(screen.queryByTestId('square-photo-picture')).toBeNull();
  });

  it('is not offered on a goal that is not done, or on a free square', async () => {
    const user = await renderBoard(fakeCamera());

    await user.press(screen.getByLabelText(/Go bowling/));
    expect(screen.queryByTestId('square-photo')).toBeNull();
    await user.press(screen.getByRole('button', { name: 'Cancel' }));

    await user.press(screen.getByLabelText('Square 3, free'));
    expect(screen.queryByTestId('square-photo')).toBeNull();
  });

  it('shows the photo once taken, and keeps it on the phone', async () => {
    const camera = fakeCamera();
    const user = await renderBoard(camera);
    await user.press(screen.getByLabelText(/Fly a kite/));
    await user.press(screen.getByRole('button', { name: PHOTO_COPY.take }));

    expect(await screen.findByLabelText(PHOTO_COPY.label)).toBeOnTheScreen();
    expect(camera.take).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: PHOTO_COPY.take })).toBeNull();
    await waitFor(async () => expect(await loadPhotos()).toEqual({ 0: kite }));
  });

  it('sits in the middle when it is narrower than the page', async () => {
    const user = await renderBoard(fakeCamera({ kind: 'photo', photo: other }));
    await user.press(screen.getByLabelText(/Fly a kite/));
    await user.press(screen.getByRole('button', { name: PHOTO_COPY.take }));

    const picture = await screen.findByTestId('square-photo-picture');
    expect(StyleSheet.flatten(picture.props.style).alignSelf).toBe('center');
  });

  it('shows one chosen from the library the same way', async () => {
    const camera = fakeCamera();
    const user = await renderBoard(camera);
    await user.press(screen.getByLabelText(/Fly a kite/));
    await user.press(screen.getByRole('button', { name: PHOTO_COPY.choose }));

    expect(await screen.findByLabelText(PHOTO_COPY.label)).toBeOnTheScreen();
    expect(camera.choose).toHaveBeenCalledTimes(1);
  });

  it('is there again the next time the app opens', async () => {
    await savePhotos({ 0: kite });
    const user = await renderBoard(fakeCamera());
    await user.press(screen.getByLabelText(/Fly a kite/));

    expect(await screen.findByLabelText(PHOTO_COPY.label)).toBeOnTheScreen();
  });

  it('can be taken off, which offers the two ways again', async () => {
    await savePhotos({ 0: kite, 5: other });
    const user = await renderBoard(fakeCamera());
    await user.press(screen.getByLabelText(/Fly a kite/));
    await user.press(await screen.findByRole('button', { name: PHOTO_COPY.remove }));

    expect(screen.queryByLabelText(PHOTO_COPY.label)).toBeNull();
    expect(screen.getByRole('button', { name: PHOTO_COPY.take })).toBeOnTheScreen();
    await waitFor(async () => expect(await loadPhotos()).toEqual({ 5: other }));
  });

  it('says nothing when the person backs out', async () => {
    const user = await renderBoard(fakeCamera({ kind: 'cancelled' }));
    await user.press(screen.getByLabelText(/Fly a kite/));
    await user.press(screen.getByRole('button', { name: PHOTO_COPY.take }));

    expect(await screen.findByRole('button', { name: PHOTO_COPY.take })).toBeOnTheScreen();
    expect(screen.queryByText(PHOTO_COPY.noCamera)).toBeNull();
    expect(screen.queryByText(PHOTO_COPY.problem)).toBeNull();
  });

  it('says how to carry on when the camera is not allowed', async () => {
    const user = await renderBoard(fakeCamera({ kind: 'denied' }));
    await user.press(screen.getByLabelText(/Fly a kite/));
    await user.press(screen.getByRole('button', { name: PHOTO_COPY.take }));

    expect(await screen.findByText(PHOTO_COPY.noCamera)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: PHOTO_COPY.choose })).toBeOnTheScreen();
  });

  it('says so kindly when a photo does not work, and can be tried again', async () => {
    const user = await renderBoard(fakeCamera(new Error('no memory')));
    await user.press(screen.getByLabelText(/Fly a kite/));
    await user.press(screen.getByRole('button', { name: PHOTO_COPY.choose }));

    expect(await screen.findByText(PHOTO_COPY.problem)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: PHOTO_COPY.choose })).toBeOnTheScreen();
  });

  it('is kept when the goal is marked not done, hidden, and back when it is done again', async () => {
    await savePhotos({ 0: kite });
    const user = await renderBoard(fakeCamera());
    await user.press(screen.getByLabelText(/Fly a kite/));
    expect(await screen.findByLabelText(PHOTO_COPY.label)).toBeOnTheScreen();
    await user.press(screen.getByRole('checkbox', { name: 'Done' }));
    await user.press(screen.getByRole('button', { name: 'Save' }));

    // Not done: its details show no photo and no way to add one.
    await user.press(screen.getByLabelText(/Fly a kite/));
    expect(screen.queryByTestId('square-photo')).toBeNull();
    expect(await loadPhotos()).toEqual({ 0: kite });

    // Ticking Done brings it back at once, and it is there after Save.
    await user.press(screen.getByRole('checkbox', { name: 'Done' }));
    expect(await screen.findByLabelText(PHOTO_COPY.label)).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Save' }));
    await user.press(screen.getByLabelText(/Fly a kite/));
    expect(await screen.findByLabelText(PHOTO_COPY.label)).toBeOnTheScreen();
    expect(await loadPhotos()).toEqual({ 0: kite });
  });

  describe('its caption', () => {
    const field = () => screen.getByLabelText(PHOTO_COPY.captionLabel);

    it('is kept with the goal on Save, and not on Cancel', async () => {
      await savePhotos({ 0: kite });
      const user = await renderBoard(fakeCamera());
      await user.press(screen.getByLabelText(/Fly a kite/));
      await user.type(field(), 'windy!');
      await user.press(screen.getByRole('button', { name: 'Cancel' }));
      expect((await loadBoard()).squares[0]).not.toHaveProperty('caption');

      await user.press(screen.getByLabelText(/Fly a kite/));
      await user.type(field(), 'windy!');
      await user.press(screen.getByRole('button', { name: 'Save' }));
      expect((await loadBoard()).squares[0].caption).toBe('windy!');

      await user.press(screen.getByLabelText(/Fly a kite/));
      expect(field()).toHaveProp('value', 'windy!');
    });

    it('goes with the photo when it is taken off', async () => {
      await savePhotos({ 0: kite });
      let board = setSquareTitle(createBoard(), 0, 'Fly a kite');
      board = setSquareCaption(toggleSquare(board, 0), 0, 'windy!');
      await saveBoard({ ...board, sealed: true });
      await render(<BoardScreen camera={fakeCamera()} />);
      await screen.findByLabelText('My bingo board');
      const user = userEvent.setup();
      await user.press(screen.getByLabelText(/Fly a kite/));
      await user.press(screen.getByRole('button', { name: PHOTO_COPY.remove }));
      expect(screen.queryByLabelText(PHOTO_COPY.captionLabel)).toBeNull();
      await waitFor(async () =>
        expect((await loadBoard()).squares[0]).not.toHaveProperty('caption'),
      );
      // Saved without a photo, there is no caption to put back either.
      await user.press(screen.getByRole('button', { name: 'Save' }));
      expect((await loadBoard()).squares[0]).not.toHaveProperty('caption');
    });
  });
});
