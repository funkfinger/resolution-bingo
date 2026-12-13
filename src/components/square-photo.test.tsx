import { fireEvent, render, screen } from '@testing-library/react-native';

import { PHOTO_COPY } from '@/photo/photo';
import type { ShownPhoto } from '@/photo/photo-sync';

import { SquarePhoto } from './square-photo';

const nothing = () => {};
const draw = (photo: ShownPhoto | undefined) =>
  render(
    <SquarePhoto
      photo={photo}
      busy={false}
      problem={null}
      onTake={nothing}
      onChoose={nothing}
      onRemove={nothing}
    />,
  );
const picture = () => screen.getByTestId('square-photo-picture');
/** What the picture is drawn from. The native view is handed a list of one. */
const source = () => [picture().props.source].flat()[0];
const ratio = () => {
  const styles = [picture().props.style].flat(3) as ({ aspectRatio?: number } | undefined)[];
  return styles.find((style) => style?.aspectRatio !== undefined)?.aspectRatio;
};

const kite: ShownPhoto = { uri: 'file:///kite.jpg', width: 1600, height: 1200 };
const spare = { uri: 'https://files.test/3.jpg', cacheKey: '3@1' };

describe('SquarePhoto', () => {
  it("draws the phone's photo at its own shape", async () => {
    await draw(kite);
    expect(source()).toEqual({ uri: kite.uri });
    expect(picture().props.accessibilityLabel).toBe(PHOTO_COPY.label);
    expect(ratio()).toBeCloseTo(4 / 3);
  });

  it('never draws a tall photo taller than nearly square', async () => {
    await draw({ uri: 'file:///tall.jpg', width: 900, height: 1600 });
    expect(ratio()).toBe(0.9);
  });

  it('draws a photo from the account by its link, and takes its shape once it has loaded', async () => {
    await draw({ ...spare, width: 0, height: 0 });
    expect(source()).toEqual(spare);
    expect(ratio()).toBeCloseTo(4 / 3);

    await fireEvent(picture(), 'load', {
      nativeEvent: { source: { url: spare.uri, width: 1600, height: 1000 } },
    });
    expect(ratio()).toBeCloseTo(1.6);
  });

  it('ignores a loaded picture that says it has no height', async () => {
    await draw({ ...spare, width: 0, height: 0 });
    await fireEvent(picture(), 'load', {
      nativeEvent: { source: { url: spare.uri, width: 0, height: 0 } },
    });
    expect(ratio()).toBeCloseTo(4 / 3);
  });

  it("falls back to the account's copy when the phone's is gone", async () => {
    await draw({ ...kite, spare });
    expect(source()).toEqual({ uri: kite.uri });

    await fireEvent(picture(), 'error', { nativeEvent: { error: 'No such file' } });
    expect(source()).toEqual(spare);
  });

  it("keeps the phone's photo when it fails and there is nothing to fall back on", async () => {
    await draw(kite);
    await fireEvent(picture(), 'error', { nativeEvent: { error: 'No such file' } });
    expect(source()).toEqual({ uri: kite.uri });
  });

  it('offers two ways to add one when there is none', async () => {
    await draw(undefined);
    expect(screen.getByText('Add photographic evidence?')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: PHOTO_COPY.take })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: PHOTO_COPY.choose })).toBeOnTheScreen();
  });

  it('leaves room either side of the buttons\' words', async () => {
    await draw(undefined);
    expect(screen.getByRole('button', { name: PHOTO_COPY.take })).toHaveStyle({
      paddingHorizontal: 12,
    });
  });

  describe('the caption', () => {
    it('is a line to write on under my photo, as the strip of its frame', async () => {
      const onCaption = jest.fn();
      await render(<SquarePhoto photo={kite} caption="" onCaption={onCaption} />);
      const field = screen.getByLabelText(PHOTO_COPY.captionLabel);
      expect(field).toHaveProp('placeholder', 'Add a caption');
      expect(field).toHaveProp('maxLength', 80);
      expect(screen.getByTestId('square-photo-frame')).toContainElement(field);
      fireEvent.changeText(field, 'still warm!');
      expect(onCaption).toHaveBeenCalledWith('still warm!');
    });

    it('is not offered before there is a photo', async () => {
      await render(<SquarePhoto photo={undefined} caption="" onCaption={nothing} />);
      expect(screen.queryByLabelText(PHOTO_COPY.captionLabel)).toBeNull();
    });

    it("is only read under a friend's photo, and not drawn when there is none", async () => {
      await render(<SquarePhoto friend photo={kite} caption="still warm!" onCaption={nothing} />);
      expect(screen.getByTestId('square-photo-caption')).toHaveTextContent('still warm!');
      expect(screen.queryByLabelText(PHOTO_COPY.captionLabel)).toBeNull();
      await render(<SquarePhoto friend photo={kite} caption="" />);
      expect(screen.queryByTestId('square-photo-caption')).toBeNull();
    });
  });

  describe("on a friend's goal", () => {
    it('is the picture alone: nothing to take it off with', async () => {
      await render(<SquarePhoto friend photo={{ ...spare, width: 0, height: 0 }} />);
      expect(source()).toEqual(spare);
      expect(screen.queryByRole('button', { name: PHOTO_COPY.remove })).toBeNull();
    });

    it('is nothing at all when there is no photo', async () => {
      await render(<SquarePhoto friend photo={undefined} />);
      expect(screen.queryByTestId('square-photo')).toBeNull();
      expect(screen.queryByRole('button', { name: PHOTO_COPY.take })).toBeNull();
    });
  });
});
