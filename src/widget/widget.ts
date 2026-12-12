import { useEffect, useRef } from 'react';

import { type Board } from '@/board/board';

import { type CardWidgetProps, cardForWidget } from './card-widget';
import MyCard from './my-card';

/**
 * The Home and Lock Screen widget, as the rest of the app sees it. This is the
 * only file that touches `my-card.tsx` (and so `expo-widgets`); everything else
 * takes a `CardWidget`, so tests pass a fake.
 */
export type CardWidget = {
  /** Hands the widget the card to show. It keeps it until it is handed another. */
  show(props: CardWidgetProps): void;
};

export const homeWidget: CardWidget = {
  show(props) {
    try {
      MyCard.updateSnapshot(props);
    } catch {
      // A widget that can't be told is no reason to trouble the card.
    }
  },
};

/**
 * Keeps the widget showing the card: once it is loaded, and each time it
 * changes in a way the widget would show. Nothing is fetched; the widget
 * shows what it was last handed. The suggested next goal stays the same
 * until it is done.
 */
export function useCardWidget(board: Board | null, widget: CardWidget = homeWidget): void {
  const last = useRef<string | null>(null);
  const next = useRef('');
  useEffect(() => {
    if (board === null) return;
    const props = cardForWidget(board, next.current);
    next.current = props.next;
    const key = JSON.stringify(props);
    if (key === last.current) return;
    last.current = key;
    widget.show(props);
  }, [board, widget]);
}
