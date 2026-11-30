import { render, screen, userEvent } from '@testing-library/react-native';

import { SAMPLE_GOALS } from '@/board/sample-goals';

import { SquareEditor } from './square-editor';

async function renderEditor(props: Partial<React.ComponentProps<typeof SquareEditor>> = {}) {
  const onSave = jest.fn();
  const onCancel = jest.fn();
  await render(<SquareEditor initialTitle="" onSave={onSave} onCancel={onCancel} {...props} />);
  return { user: userEvent.setup(), onSave, onCancel };
}

const goal = () => screen.getByLabelText('Goal').props.value as string;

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

  it('offers no free-square option unless the board allows it', async () => {
    await renderEditor();
    expect(screen.queryByText('Or make this a free square')).not.toBeOnTheScreen();
  });

  it('makes the square free', async () => {
    const onSetFree = jest.fn();
    const { user, onSave } = await renderEditor({ onSetFree });
    await user.press(screen.getByText('Or make this a free square'));
    expect(onSetFree).toHaveBeenCalledWith(true);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('turns a free square back into an empty one', async () => {
    const onSetFree = jest.fn();
    const { user } = await renderEditor({ free: true, onSetFree });
    expect(screen.getByText('Free square')).toBeOnTheScreen();
    await user.press(screen.getByText('Make it an empty square again'));
    expect(onSetFree).toHaveBeenCalledWith(false);
  });

  it('lets a free square take a goal instead', async () => {
    const { user, onSave } = await renderEditor({ free: true, onSetFree: jest.fn() });
    await user.type(screen.getByLabelText('Goal'), 'Fly a kite');
    await user.press(screen.getByText('Save'));
    expect(onSave).toHaveBeenCalledWith('Fly a kite');
  });
});
