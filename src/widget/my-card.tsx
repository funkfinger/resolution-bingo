import { Ellipse, Gauge, HStack, Rectangle, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  aspectRatio,
  background,
  clipShape,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  gaugeStyle,
  lineLimit,
  minimumScaleFactor,
  multilineTextAlignment,
  padding,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

import { type CardWidgetProps, EMPTY_CARD } from './card-widget';

/**
 * The widget's look (`docs/features/widget.md`). The `'widget'` directive
 * turns this function into text that the widget runs on its own, so it may
 * use only its arguments, the `@expo/ui` pieces by their own names, and what
 * it declares inside itself: no constants from outside, no helpers from other
 * files. What it shows is worked out in `card-widget.ts`.
 *
 * Its colours are the card's (`src/theme.ts`), written out again here for
 * that reason. No comments inside the function: it is squashed onto one line,
 * where a `//` would swallow the rest. `square` draws one square (with its
 * goal's words when given), `card` the five rows of five, and the last
 * layout is the small size and anything new.
 */
const MyCard = (props: CardWidgetProps, environment: WidgetEnvironment) => {
  'widget';
  const dark = environment.colorScheme === 'dark';
  const paper = dark ? '#12332B' : '#F3E9D2';
  const rule = dark ? '#F0E2C4' : '#B3261E';
  const ink = dark ? '#FF6A4D' : '#B3261E';
  const text = dark ? '#F0E2C4' : '#2A1A14';
  const muted = dark ? '#C4CDB4' : '#6B4A3F';
  const mustard = '#E9B44C';
  const open = widgetURL('resolutionbingo:///');
  const family = environment.widgetFamily ?? 'systemSmall';

  const fill = frame({ maxWidth: 2000, maxHeight: 2000 });

  const square = (i: number, gap: number, words?: string) => {
    const cell = props.cells[i] ?? 'empty';
    const ground = cell === 'bingo' ? mustard : paper;
    const free = cell === 'free' || (cell === 'bingo' && props.words[i] === '');
    const daubed = cell === 'done' || (cell === 'bingo' && !free);
    return (
      <ZStack key={`s${i}`} modifiers={[fill]}>
        <Rectangle modifiers={[foregroundStyle(ground), fill]} />
        {daubed ? (
          <Ellipse modifiers={[foregroundStyle(ink), padding({ all: gap }), fill]} />
        ) : null}
        {free ? (
          <Text
            modifiers={[
              font({ size: 40, weight: 'bold' }),
              minimumScaleFactor(0.1),
              foregroundStyle(ink),
              padding({ all: gap * 2 }),
            ]}>
            ★
          </Text>
        ) : null}
        {words !== undefined && words !== '' && !free ? (
          <Text
            modifiers={[
              font({ size: 10, weight: 'semibold' }),
              foregroundStyle(daubed ? paper : cell === 'empty' ? muted : ink),
              multilineTextAlignment('center'),
              lineLimit(3),
              minimumScaleFactor(0.5),
              padding({ all: daubed ? gap * 3 : gap }),
              fill,
            ]}>
            {words}
          </Text>
        ) : null}
      </ZStack>
    );
  };

  const card = (gap: number, withWords: boolean) => {
    const rows = [0, 1, 2, 3, 4];
    const shape = withWords ? 1.05 : 1;
    return (
      <VStack
        spacing={gap}
        modifiers={[
          padding({ all: gap }),
          background(rule),
          clipShape('roundedRectangle', 3),
          aspectRatio({ ratio: shape, contentMode: 'fit' }),
        ]}>
        {rows.map((row) => (
          <HStack key={`r${row}`} spacing={gap}>
            {rows.map((column) => {
              const i = row * 5 + column;
              return square(i, gap, withWords ? props.words[i] : undefined);
            })}
          </HStack>
        ))}
      </VStack>
    );
  };

  if (family === 'accessoryInline') {
    return <Text modifiers={[open]}>{`Bingo ${props.short}`}</Text>;
  }

  if (family === 'accessoryCircular') {
    return (
      <Gauge
        value={props.done}
        min={0}
        max={Math.max(props.goals, 1)}
        currentValueLabel={<Text>{`${props.done}`}</Text>}
        modifiers={[gaugeStyle('circularCapacity'), open]}>
        <Text>Done</Text>
      </Gauge>
    );
  }

  if (family === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={1} modifiers={[open]}>
        <Text modifiers={[font({ size: 15, weight: 'bold' }), lineLimit(1)]}>{props.title}</Text>
        <Text modifiers={[font({ size: 13 }), lineLimit(1)]}>{props.short}</Text>
        {props.latest !== '' ? (
          <Text modifiers={[font({ size: 12 }), lineLimit(1)]}>{`Last: ${props.latest}`}</Text>
        ) : null}
      </VStack>
    );
  }

  const backdrop = containerBackground(paper, 'widget');

  if (family === 'systemMedium') {
    return (
      <HStack spacing={14} modifiers={[backdrop, open]}>
        {card(2, false)}
        <VStack alignment="leading" spacing={4}>
          <Text
            modifiers={[font({ size: 16, weight: 'bold' }), foregroundStyle(text), lineLimit(2)]}>
            {props.title}
          </Text>
          <Text modifiers={[font({ size: 13 }), foregroundStyle(muted), lineLimit(2)]}>
            {props.summary}
          </Text>
          <Spacer />
          {props.latest !== '' ? (
            <VStack alignment="leading" spacing={1}>
              <Text modifiers={[font({ size: 11, weight: 'semibold' }), foregroundStyle(ink)]}>
                Latest daub
              </Text>
              <Text modifiers={[font({ size: 13 }), foregroundStyle(text), lineLimit(2)]}>
                {props.latest}
              </Text>
            </VStack>
          ) : null}
        </VStack>
        <Spacer />
      </HStack>
    );
  }

  if (family === 'systemLarge' || family === 'systemExtraLarge') {
    return (
      <VStack spacing={8} modifiers={[backdrop, open]}>
        <HStack>
          <Text
            modifiers={[font({ size: 17, weight: 'bold' }), foregroundStyle(text), lineLimit(1)]}>
            {props.title}
          </Text>
          <Spacer />
          <Text modifiers={[font({ size: 12 }), foregroundStyle(muted), lineLimit(1)]}>
            {props.short}
          </Text>
        </HStack>
        {card(3, true)}
      </VStack>
    );
  }

  return (
    <VStack spacing={8} modifiers={[backdrop, open]}>
      {card(2, false)}
      <Text
        modifiers={[
          font({ size: 12, weight: 'semibold' }),
          foregroundStyle(text),
          lineLimit(1),
          minimumScaleFactor(0.7),
        ]}>
        {props.short}
      </Text>
    </VStack>
  );
};

export default createWidget('MyCard', MyCard, EMPTY_CARD);
