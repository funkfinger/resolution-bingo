import { render, screen, userEvent } from '@testing-library/react-native';

import { lightPalette } from '@/theme';

import { Segments } from './segments';

const OPTIONS = [
  { value: 'a', label: 'First', accessibilityLabel: 'The first' },
  { value: 'b', label: 'Second', accessibilityLabel: 'The second' },
  { value: 'c', label: 'Third', accessibilityLabel: 'The third' },
] as const;

describe('Segments', () => {
  it('offers its options as radios, with the current one checked', async () => {
    await render(
      <Segments
        kind="radios"
        accessibilityLabel="Order"
        options={OPTIONS}
        value="b"
        onChange={jest.fn()}
      />,
    );
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole('radio', { name: 'The second' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'The first' })).not.toBeChecked();
    expect(screen.getByLabelText('Order')).toBeOnTheScreen();
  });

  it('fills the chosen one and rests the others on the darker page colour', async () => {
    await render(<Segments kind="radios" options={OPTIONS} value="b" onChange={jest.fn()} />);
    expect(screen.getByRole('radio', { name: 'The second' })).toHaveStyle({
      backgroundColor: lightPalette.accent,
    });
    expect(screen.getByRole('radio', { name: 'The first' })).toHaveStyle({
      backgroundColor: lightPalette.backgroundDeep,
    });
  });

  it('offers its options as tabs, with the current one selected', async () => {
    await render(<Segments kind="tabs" options={OPTIONS} value="a" onChange={jest.fn()} />);
    expect(screen.getByRole('tab', { name: 'The first' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'The third' })).not.toBeSelected();
  });

  it('reports a press on another option, but not on the current one', async () => {
    const onChange = jest.fn();
    await render(<Segments kind="radios" fill options={OPTIONS} value="a" onChange={onChange} />);
    const user = userEvent.setup();
    await user.press(screen.getByText('First'));
    expect(onChange).not.toHaveBeenCalled();
    await user.press(screen.getByText('Third'));
    expect(onChange).toHaveBeenCalledWith('c');
  });
});
