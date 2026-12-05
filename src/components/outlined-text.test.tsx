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

  it('keeps its size when the device text size is turned up, so it stays inside its box', async () => {
    await render(
      <OutlinedText style={{ fontSize: 28 }} fill="#fff" outline="#000" shadow={3}>
        B
      </OutlinedText>,
    );
    for (const copy of screen.getAllByText('B', { includeHiddenElements: true })) {
      expect(copy.props.allowFontScaling).toBe(false);
    }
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

  it('can be heavier, for a big area', async () => {
    await render(
      <View testID="box">
        <Stripes color="#b00" height={60} size={3} />
      </View>,
    );
    const stripes = screen.getByTestId('box').children as unknown as {
      props: { style: unknown };
    }[];
    expect(stripes).toHaveLength(10);
    expect(stripes[1].props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ top: 6, height: 3 })]),
    );
  });
});
