import { render, screen, userEvent } from '@testing-library/react-native';
import * as ReactNative from 'react-native';
import { StyleSheet } from 'react-native';

import { ActionButton } from './action-button';

const look = () => StyleSheet.flatten(screen.getByRole('button').props.style);

describe('ActionButton', () => {
  it('is a button with its label that does what it is for', async () => {
    const onPress = jest.fn();
    await render(<ActionButton label="Next" kind="filled" onPress={onPress} />);
    await userEvent.setup().press(screen.getByRole('button', { name: 'Next' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is filled for the main action and the darker page colour for the quieter one', async () => {
    const { rerender } = await render(
      <ActionButton label="Go" kind="filled" onPress={jest.fn()} />,
    );
    expect(look().backgroundColor).toBe('#B3261E');
    expect(look().borderColor).toBe('#B3261E');
    await rerender(<ActionButton label="Go" kind="outlined" onPress={jest.fn()} />);
    // Not the paper of the box it sits in: on that it read as a frame, not a button.
    expect(look().backgroundColor).toBe('#E4D5B5');
    expect(look().borderColor).toBe('#B3261E');
  });

  it('has the rule round the main action in dark, as round a chosen segment', async () => {
    const scheme = jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('dark');
    await render(<ActionButton label="Go" kind="filled" onPress={jest.fn()} />);
    expect(look().backgroundColor).toBe('#FF6A4D');
    expect(look().borderColor).toBe('#F0E2C4');
    scheme.mockRestore();
  });

  it('takes layout from its caller', async () => {
    await render(
      <ActionButton label="Go" kind="filled" onPress={jest.fn()} style={{ height: 52 }} />,
    );
    expect(look().height).toBe(52);
  });

  it('fades and does nothing while there is nothing to do', async () => {
    const onPress = jest.fn();
    await render(<ActionButton label="Go" kind="filled" onPress={onPress} disabled />);
    const button = screen.getByRole('button', { name: 'Go' });
    expect(button).toBeDisabled();
    expect(look().opacity).toBe(0.5);
    await userEvent.setup().press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('centres each line of a label that wraps', async () => {
    await render(<ActionButton label="Make a new link" kind="outlined" onPress={jest.fn()} />);
    expect(StyleSheet.flatten(screen.getByText('Make a new link').props.style).textAlign).toBe(
      'center',
    );
  });
});
