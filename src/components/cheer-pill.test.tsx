import { render, screen } from '@testing-library/react-native';

import { CheerPill } from './cheer-pill';

describe('CheerPill', () => {
  it('shows how many cheers', async () => {
    await render(<CheerPill count={3} />);
    expect(screen.getByTestId('cheer-pill')).toBeOnTheScreen();
    expect(screen.getByText('3')).toBeOnTheScreen();
  });
});
