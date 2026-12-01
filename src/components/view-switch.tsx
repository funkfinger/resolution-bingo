import type { BoardView } from '@/board/board-view';
import { Segments } from '@/components/segments';

type Props = {
  view: BoardView;
  onChange: (view: BoardView) => void;
};

const OPTIONS = [
  { value: 'grid', label: 'Board', accessibilityLabel: 'Show as a board' },
  { value: 'list', label: 'List', accessibilityLabel: 'Show as a list' },
] as const;

/** Two-part switch between the grid and the list of the same board. */
export function ViewSwitch({ view, onChange }: Props) {
  return <Segments kind="tabs" options={OPTIONS} value={view} onChange={onChange} />;
}
