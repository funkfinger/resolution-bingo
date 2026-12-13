import { render, screen } from '@testing-library/react-native';

import { FunkfingerLogo } from './funkfinger-logo';
import { LOGO_PATHS } from './funkfinger-logo-paths';

describe('FunkfingerLogo', () => {
  it('is one picture to a screen reader, named Funkfinger', async () => {
    await render(<FunkfingerLogo size={70} color="#123456" />);
    const logo = screen.getByLabelText('Funkfinger');
    expect(logo).toBeOnTheScreen();
    expect(logo).toHaveProp('accessibilityRole', 'image');
  });

  it('keeps its shape: the width follows the height', async () => {
    await render(<FunkfingerLogo size={70} color="#123456" />);
    const logo = screen.getByTestId('funkfinger-logo');
    expect(logo).toHaveProp('height', 70);
    expect(logo).toHaveProp('width', 66);
  });

  it('draws every path of the file', () => {
    expect(LOGO_PATHS).toHaveLength(10);
    for (const d of LOGO_PATHS) expect(d).toMatch(/^M[\d.,-]/);
  });
});
