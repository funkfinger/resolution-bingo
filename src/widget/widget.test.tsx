import { renderHook } from '@testing-library/react-native';

import { type Board, createStarterBoard, setSquareTitle, toggleSquare } from '@/board/board';

import { type CardWidgetProps, cardForWidget } from './card-widget';
import MyCard from './my-card';
import { type CardWidget, homeWidget, useCardWidget } from './widget';

function fakeWidget() {
  const shown: CardWidgetProps[] = [];
  const widget: CardWidget = { show: (props) => shown.push(props) };
  return { widget, shown };
}

describe('useCardWidget', () => {
  it('waits for the card to load', async () => {
    const { widget, shown } = fakeWidget();
    await renderHook(() => useCardWidget(null, widget));
    expect(shown).toHaveLength(0);
  });

  it('hands the widget the card, and again when it changes', async () => {
    const { widget, shown } = fakeWidget();
    const first = setSquareTitle(createStarterBoard(), 0, 'Swim in the sea');
    const { rerender } = await renderHook(
      ({ board }: { board: Board }) => useCardWidget(board, widget),
      {
        initialProps: { board: first },
      },
    );
    expect(shown).toHaveLength(1);
    expect(shown[0].words[0]).toBe('Swim in the sea');

    await rerender({ board: toggleSquare(first, 0) });
    expect(shown).toHaveLength(2);
    expect(shown[1].cells[0]).toBe('done');
  });

  it('does not tell it again when nothing it shows has changed', async () => {
    const { widget, shown } = fakeWidget();
    const board = setSquareTitle(createStarterBoard(), 0, 'Swim in the sea');
    const { rerender } = await renderHook(
      ({ board: b }: { board: Board }) => useCardWidget(b, widget),
      {
        initialProps: { board },
      },
    );
    await rerender({ board: { ...board } });
    expect(shown).toHaveLength(1);
  });
});

describe('homeWidget', () => {
  it('hands the card to the widget', () => {
    const update = jest.spyOn(MyCard, 'updateSnapshot');
    const props = cardForWidget(setSquareTitle(createStarterBoard(), 0, 'Swim in the sea'));
    homeWidget.show(props);
    expect(update).toHaveBeenCalledWith(props);
    update.mockRestore();
  });

  it('keeps going if the widget cannot be told', () => {
    const update = jest.spyOn(MyCard, 'updateSnapshot').mockImplementation(() => {
      throw new Error('no widget here');
    });
    expect(() => homeWidget.show({} as CardWidgetProps)).not.toThrow();
    update.mockRestore();
  });
});
