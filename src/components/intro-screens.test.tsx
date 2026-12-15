import { fireEvent, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, Animated, StyleSheet } from 'react-native';

import { IntroScreens } from './intro-screens';

async function renderIntro(offerConnect = true) {
  const onDone = jest.fn();
  const onConnect = jest.fn();
  await render(<IntroScreens offerConnect={offerConnect} onDone={onDone} onConnect={onConnect} />);
  return { user: userEvent.setup(), onDone, onConnect };
}

// The pictures are hidden from screen readers, so they have to be asked for.
const hidden = { includeHiddenElements: true };
const next = () => screen.getByRole('button', { name: 'Next' });

beforeEach(() => {
  // Still letters, so nothing is left running between tests.
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('the splash', () => {
  it('opens on the name and the five letters', async () => {
    await renderIntro();
    expect(screen.getByTestId('intro-splash')).toBeOnTheScreen();
    expect(screen.getByText('Funkfinger’s Resolution')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Bingo' })).toBeOnTheScreen();
    expect(screen.getAllByTestId('floating-letter')).toHaveLength(5);
  });

  it('carries the Funkfinger logo', async () => {
    await renderIntro();
    expect(screen.getByTestId('funkfinger-logo')).toBeOnTheScreen();
    expect(screen.getByLabelText('Funkfinger')).toBeOnTheScreen();
  });

  it('has no Skip, only Next', async () => {
    await renderIntro();
    expect(screen.queryByText('Skip')).not.toBeOnTheScreen();
    expect(next()).toBeOnTheScreen();
  });

  it('keeps the letters still when motion is reduced', async () => {
    const loop = jest.spyOn(Animated, 'loop');
    await renderIntro();
    await waitFor(() => expect(AccessibilityInfo.isReduceMotionEnabled).toHaveBeenCalled());
    expect(loop).not.toHaveBeenCalled();
  });

  it('floats each letter otherwise, one after another', async () => {
    jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(false);
    // Stand-ins: a real loop never finishes, which a test cannot wait for.
    const start = jest.fn();
    const stop = jest.fn();
    const stub = { start, stop } as unknown as Animated.CompositeAnimation;
    const loop = jest.spyOn(Animated, 'loop').mockReturnValue(stub);
    const delay = jest.spyOn(Animated, 'delay').mockReturnValue(stub);
    jest.spyOn(Animated, 'sequence').mockReturnValue(stub);
    jest.spyOn(Animated, 'timing').mockReturnValue(stub);

    await renderIntro();
    await waitFor(() => expect(loop).toHaveBeenCalledTimes(5));
    expect(delay.mock.calls.map(([ms]) => ms)).toEqual([0, 180, 360, 540, 720]);
    expect(start).toHaveBeenCalledTimes(5);

    await screen.unmount();
    expect(stop).toHaveBeenCalledTimes(5);
  });
});

describe('the screens', () => {
  it('walks through five screens, each with its picture', async () => {
    const { user } = await renderIntro();
    await user.press(next());
    expect(screen.getByRole('header', { name: 'Fill your card' })).toBeOnTheScreen();
    expect(screen.getByTestId('intro-picture-fill', hidden)).toBeOnTheScreen();
    expect(screen.getByLabelText('Step 1 of 5')).toBeOnTheScreen();

    await user.press(next());
    expect(screen.getByRole('header', { name: 'All set? Seal it.' })).toBeOnTheScreen();
    expect(screen.getByTestId('intro-picture-seal', hidden)).toBeOnTheScreen();
    // The board's own sign, as sealing shows it.
    expect(screen.getAllByText('SEALED!', hidden).length).toBeGreaterThan(0);

    await user.press(next());
    expect(screen.getByRole('header', { name: 'Did the thing? Daub it.' })).toBeOnTheScreen();
    expect(screen.getByTestId('intro-picture-daub', hidden)).toBeOnTheScreen();

    await user.press(next());
    expect(screen.getByRole('header', { name: 'Five in a row is a bingo' })).toBeOnTheScreen();
    expect(screen.getByTestId('intro-picture-bingo', hidden)).toBeOnTheScreen();
    expect(screen.getByLabelText('Step 4 of 5')).toBeOnTheScreen();

    await user.press(next());
    expect(screen.getByRole('header', { name: 'Better with friends' })).toBeOnTheScreen();
    expect(screen.getByTestId('intro-picture-friends', hidden)).toBeOnTheScreen();
    expect(screen.getByTestId('cheer-pill', hidden)).toBeOnTheScreen();
  });

  it('draws its pictures with pieces of the real card', async () => {
    const { user } = await renderIntro();
    await user.press(next());
    expect(screen.getByTestId('card-piece', hidden)).toBeOnTheScreen();
    // A goal, and a free square with the board's own star.
    expect(screen.getByText('Try a pottery class', hidden)).toBeOnTheScreen();
    expect(screen.getByTestId('nautical-star', hidden)).toBeOnTheScreen();
  });

  it('keeps its pictures away from screen readers', async () => {
    const { user } = await renderIntro();
    await user.press(next());
    expect(screen.getByTestId('intro-picture-fill', hidden)).toHaveProp(
      'importantForAccessibility',
      'no-hide-descendants',
    );
  });

  it.each([1, 2, 3, 4])('can be skipped from screen %i', async (presses) => {
    const { user, onDone, onConnect } = await renderIntro();
    for (let i = 0; i < presses; i += 1) await user.press(next());
    await user.press(screen.getByRole('button', { name: 'Skip' }));
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onConnect).not.toHaveBeenCalled();
  });

  it('ends on two equal choices, with no Skip', async () => {
    const { user, onDone, onConnect } = await renderIntro();
    for (let i = 0; i < 5; i += 1) await user.press(next());
    expect(screen.queryByText('Skip')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'Connect!' }));
    expect(onConnect).toHaveBeenCalledTimes(1);
    await user.press(screen.getByRole('button', { name: 'Not now' }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});

describe('when the words need more room (larger text, a short phone)', () => {
  const styleOf = (testID: string) =>
    StyleSheet.flatten(screen.getByTestId(testID, hidden).props.style);

  it('shrinks the picture, not the words', async () => {
    const { user } = await renderIntro();
    await user.press(next());
    const panel = styleOf('intro-picture-fill');
    const words = styleOf('intro-words');
    // The words are as tall as they are; the panel gives way long before they do.
    expect(words.flexBasis).toBe('auto');
    expect(panel.flexShrink).toBeGreaterThan(words.flexShrink * 100);
    expect(panel.minHeight).toBeGreaterThan(0);
  });

  it('scales the picture down to fit a panel that came out short', async () => {
    const { user } = await renderIntro();
    await user.press(next());
    expect(styleOf('intro-picture-scale').transform).toEqual([{ scale: 1 }]);

    await fireEvent(screen.getByTestId('intro-picture-fill', hidden), 'layout', {
      nativeEvent: { layout: { height: 105 } },
    });
    expect(styleOf('intro-picture-scale').transform).toEqual([{ scale: 0.5 }]);
  });
});

describe('with nothing to connect to', () => {
  it('has four screens and ends by starting the card', async () => {
    const { user, onDone } = await renderIntro(false);
    await user.press(next());
    expect(screen.getByLabelText('Step 1 of 4')).toBeOnTheScreen();
    await user.press(next());
    await user.press(next());
    await user.press(next());
    expect(screen.getByRole('header', { name: 'Five in a row is a bingo' })).toBeOnTheScreen();
    expect(screen.queryByText('Skip')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Connect!' })).not.toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Start my card' }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('stays on the last screen if the friends screen goes away under it', async () => {
    const { user } = await renderIntro(true);
    for (let i = 0; i < 5; i += 1) await user.press(next());
    await screen.rerender(
      <IntroScreens offerConnect={false} onDone={jest.fn()} onConnect={jest.fn()} />,
    );
    expect(screen.getByRole('header', { name: 'Five in a row is a bingo' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Start my card' })).toBeOnTheScreen();
  });
});

describe('swiping', () => {
  /** A finger dragged across `testID` from one point to another. */
  async function drag(testID: string, dx: number, dy = 0) {
    const target = screen.getByTestId(testID);
    await fireEvent(target, 'touchStart', { nativeEvent: { pageX: 200, pageY: 400 } });
    await fireEvent(target, 'touchEnd', { nativeEvent: { pageX: 200 + dx, pageY: 400 + dy } });
  }
  const headline = (name: string) => screen.getByRole('header', { name });

  it('goes on with a swipe to the left, from the splash too, and back with one to the right', async () => {
    await renderIntro();
    await drag('intro-splash', -120);
    expect(headline('Fill your card')).toBeOnTheScreen();
    await drag('intro-screen', -120);
    expect(headline('All set? Seal it.')).toBeOnTheScreen();
    await drag('intro-screen', 120);
    expect(headline('Fill your card')).toBeOnTheScreen();
    await drag('intro-screen', 120);
    expect(screen.getByTestId('intro-splash')).toBeOnTheScreen();
    // The splash has nowhere to go back to.
    await drag('intro-splash', 120);
    expect(screen.getByTestId('intro-splash')).toBeOnTheScreen();
  });

  it('keeps the Next button', async () => {
    const { user } = await renderIntro();
    await drag('intro-splash', -120);
    await user.press(next());
    expect(headline('All set? Seal it.')).toBeOnTheScreen();
  });

  it('ignores a short drag and an up-and-down scroll', async () => {
    await renderIntro();
    await drag('intro-splash', -120);
    await drag('intro-screen', -30);
    await drag('intro-screen', -80, 200);
    expect(headline('Fill your card')).toBeOnTheScreen();
  });

  it('leaves the last choice to a tap: a swipe only goes back from it', async () => {
    const { onDone, onConnect } = await renderIntro();
    await drag('intro-splash', -120);
    for (let screens = 0; screens < 4; screens += 1) await drag('intro-screen', -120);
    expect(headline('Better with friends')).toBeOnTheScreen();
    await drag('intro-screen', -120);
    expect(headline('Better with friends')).toBeOnTheScreen();
    expect(onDone).not.toHaveBeenCalled();
    expect(onConnect).not.toHaveBeenCalled();
    await drag('intro-screen', 120);
    expect(headline('Five in a row is a bingo')).toBeOnTheScreen();
  });
});
