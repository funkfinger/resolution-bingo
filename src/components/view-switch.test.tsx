import { render, screen, userEvent } from '@testing-library/react-native';

import { ViewSwitch } from './view-switch';

describe('ViewSwitch', () => {
  it('marks the current view as selected', async () => {
    await render(<ViewSwitch view="grid" onChange={jest.fn()} />);
    expect(screen.getByRole('tab', { name: 'Show as a board' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Show as a list' })).not.toBeSelected();
  });

  it('asks for the other view when it is pressed', async () => {
    const onChange = jest.fn();
    await render(<ViewSwitch view="grid" onChange={onChange} />);
    await userEvent.setup().press(screen.getByLabelText('Show as a list'));
    expect(onChange).toHaveBeenCalledWith('list');
  });

  it('does nothing when the current view is pressed', async () => {
    const onChange = jest.fn();
    await render(<ViewSwitch view="list" onChange={onChange} />);
    await userEvent.setup().press(screen.getByLabelText('Show as a list'));
    expect(onChange).not.toHaveBeenCalled();
  });
});
