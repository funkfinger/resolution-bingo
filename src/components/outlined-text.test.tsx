import { render, screen } from '@testing-library/react-native';
import { View } from 'react-native';

import { OutlinedText, Stripes } from './outlined-text';

describe('OutlinedText', () => {
  it('draws the text once in the fill colour over eight outline copies', async () => {
    await render(
      <OutlinedText style={{ fontSize: 28 }} fill="#fff" outline="#000">
        Edit goal
      </OutlinedText>,
    );
    const copies = screen.getAllByText('Edit goal', { includeHiddenElements: true });
    expect(copies).toHaveLength(9);
    expect(copies[8]).toHaveStyle({ color: '#fff' });
    expect(copies[0]).toHaveStyle({ color: '#000', position: 'absolute' });
  });

  it('adds one more copy for a shadow', async () => {
    await render(
      <OutlinedText style={{ fontSize: 28 }} fill="#fff" outline="#000" shadow={3}>
        B
      </OutlinedText>,
    );
    const copies = screen.getAllByText('B', { includeHiddenElements: true });
    expect(copies).toHaveLength(10);
    expect(copies[8]).toHaveStyle({ left: 3, top: 3 });
  });
});

describe('Stripes', () => {
  it('covers the height it is given, one stripe every 4pt', async () => {
    await render(
      <View testID="box">
        <Stripes color="#b00" height={62} />
      </View>,
    );
    expect(screen.getByTestId('box').children).toHaveLength(16);
  });
});
