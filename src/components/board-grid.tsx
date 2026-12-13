import { Component, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  PanResponder,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { BOARD_SIZE, isCompleted, isFree, type Board, type Square } from '@/board/board';
import { cardDropPlace, cardStep } from '@/components/card-drag';
import { cardLayout, INNER_RULE, OUTER_RULE, type Size } from '@/components/card-layout';
import { SquareTile } from '@/components/square-tile';
import { usePalette } from '@/theme';

type Props = {
  board: Board;
  /** Indexes of squares that are part of a completed line. */
  bingoSquares: ReadonlySet<number>;
  onPressSquare: (index: number) => void;
  /** A friend's card: daubed in blue, to look at and not to change. */
  friend?: boolean;
  /** How many cheers each square has, by index. Squares left out have none. */
  cheerCounts?: ReadonlyMap<number, number>;
  /** The square whose goal has just been done: its blot drops in. */
  landing?: number | null;
  /** That blot has settled. */
  onLanded?: () => void;
  /**
   * A mustard sweep under way: which squares it reaches, and how many milliseconds from now.
   * `id` is new for each sweep.
   */
  sweep?: { id: number; delays: ReadonlyMap<number, number> } | null;
  /**
   * Given, a held square is picked up and dropped onto another, and the two swap
   * (`docs/features/move-squares.md`). Left out (a friend's card), squares stay put.
   */
  onMoveSquare?: (from: number, to: number) => void;
  /** A square has just been picked up: a light tap. */
  onLift?: () => void;
  /** Drawn over the card and no bigger than it: the BINGO! sign. */
  children?: ReactNode;
};

export function squareLabel(index: number, square: Square, cheers = 0): string {
  const position = `Square ${index + 1}`;
  if (isFree(square)) return `${position}, free`;
  if (square.title === '') return `${position}, empty`;
  const label = `${position}, ${square.title}, ${isCompleted(square) ? 'done' : 'to do'}`;
  if (cheers === 0) return label;
  return `${label}, ${cheers === 1 ? '1 cheer' : `${cheers} cheers`}`;
}

export function squareHint(square: Square): string {
  if (isFree(square)) return 'Tap for details';
  if (square.title === '') return 'Tap to add a goal';
  return isCompleted(square)
    ? 'Tap for details, or to mark it not done'
    : 'Tap for details, or to mark it done';
}

/** On a friend's card nothing changes; a goal or a free square opens its details. */
export function friendSquareHint(square: Square): string | undefined {
  return square.title === '' && !isFree(square) ? undefined : 'Tap for details';
}

/** Cuts a list of squares into rows of `columns`. */
function rowsOf<T>(items: readonly T[], columns: number): T[][] {
  const rows: T[][] = [];
  for (let start = 0; start < items.length; start += columns) {
    rows.push(items.slice(start, start + columns));
  }
  return rows;
}

/**
 * The card: a ruled grid, drawn as tiles on a backing in the rule colour. It
 * takes all the room its parent has and grows the card into it, so squares
 * may be taller than wide (`cardLayout` says how far). The room is only known
 * once it has been laid out; until then the card is there but not shown.
 */
export function BoardGrid({
  board,
  bingoSquares,
  onPressSquare,
  friend = false,
  cheerCounts,
  landing = null,
  onLanded,
  sweep = null,
  onMoveSquare,
  onLift,
  children,
}: Props) {
  const palette = usePalette();
  const [room, setRoom] = useState<Size | null>(null);
  const { card, square } = cardLayout({
    columns: BOARD_SIZE,
    rows: BOARD_SIZE,
    // Before it is measured: the card on a 390pt phone, squares square.
    ...(room ?? { width: 348 }),
  });

  // A square picked up to move: which one, and the square it would land on.
  const [lifted, setLifted] = useState<number | null>(null);
  const [target, setTarget] = useState<number | null>(null);
  const [shift] = useState(() => new Animated.ValueXY({ x: 0, y: 0 }));
  // What the card's one gesture handler reads: it is made once and outlives renders.
  const held = useRef<{ index: number; dragging: boolean } | null>(null);
  const latest = useRef({ square, onMoveSquare });
  useEffect(() => {
    latest.current = { square, onMoveSquare };
  });

  const putDown = (to: number | null) => {
    const from = held.current?.index;
    held.current = null;
    setLifted(null);
    setTarget(null);
    shift.setValue({ x: 0, y: 0 });
    if (from !== undefined && to !== null && to !== from) latest.current.onMoveSquare?.(from, to);
  };
  const pickUp = (index: number) => {
    held.current = { index, dragging: false };
    shift.setValue({ x: 0, y: 0 });
    setLifted(index);
    setTarget(index);
    onLift?.();
  };
  const place = (dx: number, dy: number) =>
    held.current === null ? null : cardDropPlace(held.current.index, dx, dy, latest.current.square);

  const movable = onMoveSquare !== undefined && !friend;

  return (
    <View
      testID="board-room"
      style={styles.room}
      onLayout={({ nativeEvent: { layout } }) => {
        if (layout.width !== room?.width || layout.height !== room?.height) {
          setRoom({ width: layout.width, height: layout.height });
        }
      }}>
      <View style={[styles.over, room === null && styles.unmeasured]}>
        <DragArea
          testID="board-card"
          active={movable}
          holding={() => held.current !== null}
          onTake={() => {
            if (held.current !== null) held.current.dragging = true;
          }}
          onMove={(dx, dy) => {
            shift.setValue({ x: dx, y: dy });
            setTarget(place(dx, dy));
          }}
          onDrop={(dx, dy) => putDown(dx === null || dy === null ? null : place(dx, dy))}
          style={[styles.card, card, { backgroundColor: palette.squareBorder }]}>
          {rowsOf(board.squares, BOARD_SIZE).map((row, r) => (
            // The row a daub is landing in, or a square is lifted from, stays over the other
            // rows, so the ink or the square can go over them.
            <View
              key={r}
              style={[
                styles.row,
                [landing, lifted].some(
                  (index) => index !== null && Math.floor(index / BOARD_SIZE) === r,
                ) && styles.onTop,
              ]}>
              {row.map((item, c) => {
                const index = r * BOARD_SIZE + c;
                const sweepDelay = sweep?.delays.get(index);
                const up = lifted === index;
                return (
                  <Animated.View
                    // A square the sweep is coming to is drawn afresh, so its wait starts now.
                    key={sweepDelay === undefined ? index : `${index}-sweep-${sweep?.id}`}
                    testID={up ? `lifted-${index}` : undefined}
                    style={[
                      styles.place,
                      (landing === index || up) && styles.onTop,
                      up && styles.lifted,
                      up && {
                        transform: [
                          { translateX: shift.x },
                          { translateY: shift.y },
                          { scale: LIFTED_SCALE },
                        ],
                      },
                    ]}>
                    <SquareTile
                      sweepDelay={sweepDelay}
                      testIDs
                      square={item}
                      size={square}
                      index={index}
                      inBingo={bingoSquares.has(index)}
                      friend={friend}
                      landing={landing === index}
                      onLanded={landing === index ? onLanded : undefined}
                      cheers={cheerCounts?.get(index)}
                      accessibilityLabel={squareLabel(index, item, cheerCounts?.get(index))}
                      accessibilityHint={friend ? friendSquareHint(item) : squareHint(item)}
                      onPress={() => onPressSquare(index)}
                      target={target === index && lifted !== index}
                      onLongPress={movable ? () => pickUp(index) : undefined}
                      // Held and let go without moving: it goes back.
                      onPressOut={
                        movable
                          ? () => {
                              if (held.current?.index === index && !held.current.dragging) {
                                putDown(null);
                              }
                            }
                          : undefined
                      }
                      onMoveAction={
                        movable
                          ? (action) => {
                              const to = cardStep(index, action);
                              if (to !== null) onMoveSquare?.(index, to);
                            }
                          : undefined
                      }
                    />
                  </Animated.View>
                );
              })}
            </View>
          ))}
        </DragArea>
        {children}
      </View>
    </View>
  );
}

type PieceProps = {
  squares: readonly Square[];
  columns: number;
  /** How wide to draw it, in points. Its squares are square. */
  width: number;
  /** Every square is part of a completed line. */
  bingo?: boolean;
  /** Or only these, by index: a whole card with its finished lines. */
  bingoSquares?: ReadonlySet<number>;
  /** A friend's card: the blots are blue. */
  friend?: boolean;
  /** No goals, plus signs or stars: only paper and blots. */
  bare?: boolean;
  /** Empty squares are left blank: a picture to send, with nothing to add. */
  still?: boolean;
};

/**
 * A piece of a card to look at, not to use: the same rules and the same
 * squares as the board, at any number of columns. Pictures of the board (the
 * introduction) are made of these, so they change when the board does.
 */
export function CardPiece({
  squares,
  columns,
  width,
  bingo,
  bingoSquares,
  friend,
  bare,
  still,
}: PieceProps) {
  const palette = usePalette();
  const rows = rowsOf(squares, columns);
  const { card, square } = cardLayout({ columns, rows: rows.length, width });
  return (
    <View
      testID="card-piece"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.card,
        {
          ...card,
          backgroundColor: palette.squareBorder,
        },
      ]}>
      {rows.map((row, r) => (
        <View key={r} style={styles.row}>
          {row.map((item, c) => (
            <SquareTile
              key={c}
              square={item}
              size={square}
              index={r * columns + c}
              inBingo={bingo || bingoSquares?.has(r * columns + c)}
              friend={friend}
              bare={bare}
              still={still}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

type DragProps = {
  testID: string;
  /** Squares can be moved here at all. */
  active: boolean;
  /** A square has been picked up: the area takes the finger from it. */
  holding: () => boolean;
  /** The card is taking the finger from the held square. */
  onTake: () => void;
  onMove: (dx: number, dy: number) => void;
  /** Let go this far from where it started; null when the drag was cut short. */
  onDrop: (dx: number | null, dy: number | null) => void;
  style: StyleProp<ViewStyle>;
  children: ReactNode;
};

/**
 * The card, as somewhere a picked-up square can be dragged. Once a square is held, the card takes
 * the finger from it; until then it leaves touches to the squares, so a tap is still a tap. A
 * class, so its one gesture handler lives as long as the card does and reads the newest props.
 */
class DragArea extends Component<DragProps> {
  // How far the finger had gone when the card took it: the handler counts from there.
  private start = { x: 0, y: 0 };

  private responder = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_event, { dx, dy }) => {
      if (!this.props.active || !this.props.holding()) return false;
      this.start = { x: dx, y: dy };
      // Said before the square is told the finger has gone, which on the web comes first.
      this.props.onTake();
      return true;
    },
    onPanResponderTerminationRequest: () => false,
    // The square wouldn't let go: it goes back.
    onPanResponderReject: () => this.props.onDrop(null, null),
    onPanResponderMove: (_event, { dx, dy }) =>
      this.props.onMove(this.start.x + dx, this.start.y + dy),
    onPanResponderRelease: (_event, { dx, dy }) =>
      this.props.onDrop(this.start.x + dx, this.start.y + dy),
    onPanResponderTerminate: () => this.props.onDrop(null, null),
  });

  render() {
    const { testID, active, style, children } = this.props;
    return (
      <View testID={testID} style={style} {...(active ? this.responder.panHandlers : {})}>
        {children}
      </View>
    );
  }
}

/** How much bigger a picked-up square is drawn. */
export const LIFTED_SCALE = 1.08;

const styles = StyleSheet.create({
  onTop: { zIndex: 1 },
  // Each square's place on the card; a picked-up square moves inside it.
  place: { flex: 1 },
  lifted: {
    zIndex: 2,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  room: { flex: 1, alignSelf: 'stretch' },
  // The card and whatever is drawn over it, centred when narrower than the room.
  over: { alignSelf: 'center' },
  unmeasured: { opacity: 0 },
  // The rules: an outer one around the card and thinner ones between squares.
  card: { padding: OUTER_RULE, gap: INNER_RULE },
  row: { flex: 1, flexDirection: 'row', gap: INNER_RULE },
});
