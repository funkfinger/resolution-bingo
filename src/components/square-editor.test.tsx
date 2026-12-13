import { act, render, screen, userEvent } from '@testing-library/react-native';

import { SAMPLE_GOALS } from '@/board/sample-goals';

import { type Reading } from '@/shake/motion';
import { JOLTS } from '@/shake/shake';

import { SquareEditor } from './square-editor';

/** A phone that can be shaken by the test, and says whether anything is listening. */
function fakePhone() {
  let listener: ((reading: Reading) => void) | null = null;
  return {
    motion: {
      listen: (onReading: (reading: Reading) => void) => {
        listener = onReading;
        return () => {
          listener = null;
        };
      },
    },
    listening: () => listener !== null,
    shake: () =>
      act(async () => {
        for (let k = 0; k < JOLTS; k++) listener?.({ x: 2.6, y: 0, z: -1 });
      }),
  };
}

const quiet = () => ({ daub: jest.fn(), bingo: jest.fn(), blackout: jest.fn() });

async function renderEditor(props: Partial<React.ComponentProps<typeof SquareEditor>> = {}) {
  const onSave = jest.fn();
  const onCancel = jest.fn();
  await render(<SquareEditor initialTitle="" onSave={onSave} onCancel={onCancel} {...props} />);
  return { user: userEvent.setup(), onSave, onCancel };
}

const goal = () => screen.getByLabelText('Goal').props.value as string;
const goalChoice = () => screen.getByRole('radio', { name: 'Goal square' });
const star = 'Free square, no goal needed';
const freeChoice = () => screen.getByRole('radio', { name: 'Free square' });

describe('SquareEditor', () => {
  it('saves what was typed', async () => {
    const { user, onSave } = await renderEditor();
    await user.type(screen.getByLabelText('Goal'), 'Try pottery');
    await user.press(screen.getByText('Save'));
    expect(onSave).toHaveBeenCalledWith('Try pottery');
  });

  it('saves from the keyboard', async () => {
    const { user, onSave } = await renderEditor();
    await user.type(screen.getByLabelText('Goal'), 'Try pottery', { submitEditing: true });
    expect(onSave).toHaveBeenCalledWith('Try pottery');
  });

  it('cancels without saving', async () => {
    const { user, onSave, onCancel } = await renderEditor();
    await user.press(screen.getByText('Cancel'));
    expect(onCancel).toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('fills in a sample goal when asked for an idea', async () => {
    const { user } = await renderEditor();
    expect(goal()).toBe('');
    await user.press(screen.getByText('Give me an idea'));
    expect(SAMPLE_GOALS).toContain(goal());
  });

  it('offers a different one each time', async () => {
    const { user } = await renderEditor();
    await user.press(screen.getByText('Give me an idea'));
    const seen = [goal()];
    for (let i = 0; i < 10; i += 1) {
      await user.press(screen.getByText('Another one'));
      seen.push(goal());
    }
    expect(new Set(seen).size).toBe(seen.length);
  });

  it('saves the idea, reworded if the person likes', async () => {
    const { user, onSave } = await renderEditor();
    await user.press(screen.getByText('Give me an idea'));
    const idea = goal();
    await user.type(screen.getByLabelText('Goal'), ' with Sam');
    await user.press(screen.getByText('Save'));
    expect(onSave).toHaveBeenCalledWith(`${idea} with Sam`);
  });

  it('does not suggest goals already on the board', async () => {
    const [left, ...taken] = SAMPLE_GOALS;
    const { user } = await renderEditor({ taken });
    await user.press(screen.getByText('Give me an idea'));
    expect(goal()).toBe(left);
  });

  it('offers ideas when editing an existing goal too', async () => {
    const { user } = await renderEditor({ initialTitle: 'Old goal' });
    await user.press(screen.getByText('Give me an idea'));
    expect(SAMPLE_GOALS).toContain(goal());
  });

  it('counts the characters used', async () => {
    const { user } = await renderEditor();
    expect(screen.getByText('0 of 60')).toBeOnTheScreen();
    await user.type(screen.getByLabelText('Goal'), 'Fly a kite');
    expect(screen.getByText('10 of 60')).toBeOnTheScreen();
  });

  it('offers no choice of square type unless the board allows it', async () => {
    await renderEditor();
    expect(screen.queryByRole('radio')).not.toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Goal square' })).toBeOnTheScreen();
  });

  it('starts on Goal for an ordinary square', async () => {
    await renderEditor({ onSetFree: jest.fn() });
    expect(goalChoice()).toBeChecked();
    expect(freeChoice()).not.toBeChecked();
  });

  it('makes the square free, but only on Save', async () => {
    const onSetFree = jest.fn();
    const { user, onSave } = await renderEditor({ onSetFree });
    expect(freeChoice()).not.toBeChecked();

    await user.press(freeChoice());
    expect(freeChoice()).toBeChecked();
    expect(goalChoice()).not.toBeChecked();
    expect(onSetFree).not.toHaveBeenCalled();

    await user.press(screen.getByText('Save'));
    expect(onSetFree).toHaveBeenCalledWith(true);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('shows a star in place of the goal box while Free is chosen', async () => {
    const { user } = await renderEditor({ onSetFree: jest.fn() });
    expect(screen.queryByLabelText(star)).not.toBeOnTheScreen();

    await user.press(freeChoice());
    expect(screen.getByLabelText(star)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Goal')).not.toBeOnTheScreen();
    expect(screen.queryByText('0 of 60')).not.toBeOnTheScreen();
    expect(screen.queryByText('Give me an idea')).not.toBeOnTheScreen();

    await user.press(goalChoice());
    expect(screen.getByText('Give me an idea')).toBeOnTheScreen();
  });

  it('keeps the goal while Free is chosen, and gives it back on choosing Goal', async () => {
    const onSetFree = jest.fn();
    const { user, onSave } = await renderEditor({ initialTitle: 'Fly a kite', onSetFree });
    await user.press(freeChoice());
    expect(screen.queryByLabelText('Goal')).not.toBeOnTheScreen();

    await user.press(goalChoice());
    expect(goal()).toBe('Fly a kite');
    expect(screen.getByText('10 of 60')).toBeOnTheScreen();
    await user.press(screen.getByText('Save'));
    expect(onSave).toHaveBeenCalledWith('Fly a kite');
    expect(onSetFree).not.toHaveBeenCalled();
  });

  it('opens a free square on its star', async () => {
    await renderEditor({ free: true, onSetFree: jest.fn() });
    expect(freeChoice()).toBeChecked();
    expect(screen.getByLabelText(star)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Goal')).not.toBeOnTheScreen();
  });

  it('changes nothing when a free square is saved still free', async () => {
    const onSetFree = jest.fn();
    const { user, onSave, onCancel } = await renderEditor({ free: true, onSetFree });
    await user.press(screen.getByText('Save'));
    expect(onSetFree).not.toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalled();
  });

  it('turns a free square back into an empty one', async () => {
    const onSetFree = jest.fn();
    const { user, onSave } = await renderEditor({ free: true, onSetFree });
    await user.press(goalChoice());
    await user.press(screen.getByText('Save'));
    expect(onSetFree).toHaveBeenCalledWith(false);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('lets a free square take a goal instead', async () => {
    const { user, onSave } = await renderEditor({ free: true, onSetFree: jest.fn() });
    await user.press(goalChoice());
    await user.type(screen.getByLabelText('Goal'), 'Fly a kite');
    await user.press(screen.getByText('Save'));
    expect(onSave).toHaveBeenCalledWith('Fly a kite');
  });
});

describe('SquareEditor, shaking the phone', () => {
  it('fills in an idea with a light tap, as the button does', async () => {
    const phone = fakePhone();
    const haptics = quiet();
    await renderEditor({ motion: phone.motion, haptics });
    expect(goal()).toBe('');
    await phone.shake();
    expect(SAMPLE_GOALS).toContain(goal());
    expect(haptics.daub).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Another one')).toBeOnTheScreen();
  });

  it('does not listen for a free square, which has no goal to fill in', async () => {
    const phone = fakePhone();
    await renderEditor({
      motion: phone.motion,
      haptics: quiet(),
      free: true,
      onSetFree: jest.fn(),
    });
    expect(phone.listening()).toBe(false);
  });

  it('stops listening when the editor closes', async () => {
    const phone = fakePhone();
    await renderEditor({ motion: phone.motion, haptics: quiet() });
    expect(phone.listening()).toBe(true);
    await screen.unmount();
    expect(phone.listening()).toBe(false);
  });
});
