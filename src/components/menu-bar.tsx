import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { supabase } from '@/account/supabase';
import { useAccount } from '@/account/use-user-id';
import { useWideMargin } from '@/layout';
import { fonts, usePalette } from '@/theme';

/** The routes the menu can show, by their file name in `src/app/`. */
export type MenuRoute = 'index' | 'friends' | 'account' | 'connect';

const LABELS: Record<MenuRoute, string> = {
  index: 'Board',
  friends: 'Friends',
  account: 'Account',
  connect: 'Connect!',
};

/**
 * What the menu offers. With no backend there is nothing but the board, so no
 * menu. Signed out, the only other place is Connect!, which explains signing
 * in. Friends and Account appear once signed in. `account` is the signed-in
 * user's id, null when signed out, undefined while that isn't known yet.
 */
export function menuRoutes(hasBackend: boolean, account: string | null | undefined): MenuRoute[] {
  if (!hasBackend || account === undefined) return [];
  return account === null ? ['index', 'connect'] : ['index', 'friends', 'account'];
}

function MenuIcon({ route, color }: { route: MenuRoute; color: string }) {
  const line = {
    fill: 'none',
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const;
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      {route === 'index' && (
        <>
          <Rect x={3} y={3} width={18} height={18} {...line} />
          <Path d="M9 3v18M15 3v18M3 9h18M3 15h18" {...line} />
        </>
      )}
      {route === 'friends' && (
        <>
          <Circle cx={9} cy={8} r={3.5} {...line} />
          <Path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" {...line} />
          <Path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.9c1.900.8 3.100 2.500 3.500 5.100" {...line} />
        </>
      )}
      {route === 'account' && (
        <>
          <Circle cx={12} cy={8} r={4} {...line} />
          <Path d="M4 21c.8-4 3.900-6 8-6s7.200 2 8 6" {...line} />
        </>
      )}
      {route === 'connect' && (
        <>
          <Circle cx={10} cy={8} r={4} {...line} />
          <Path d="M2 21c.8-4 3.900-6 8-6 1.500 0 2.900.3 4 .8" {...line} />
          <Path d="M19 14v6M16 17h6" {...line} />
        </>
      )}
    </Svg>
  );
}

type BarProps = {
  routes: readonly MenuRoute[];
  current: string;
  onGo: (route: MenuRoute) => void;
  /** The place already showing was tapped (on Friends, back to the list from a card). */
  onAgain?: (route: MenuRoute) => void;
  /** Room to leave under the menu for the home indicator. */
  bottomInset?: number;
};

/** The bottom menu: an icon over a caps label for each place, a bar over the current one. */
export function MenuBar({ routes, current, onGo, onAgain, bottomInset: bottom = 0 }: BarProps) {
  const palette = usePalette();
  // The bar runs edge to edge; its items stay under the screen's column.
  const wide = useWideMargin();

  // No menu still has to keep the screen clear of the home indicator.
  if (routes.length === 0) {
    return <View style={{ height: bottom, backgroundColor: palette.background }} />;
  }

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bar,
        {
          paddingBottom: bottom,
          paddingHorizontal: wide,
          backgroundColor: palette.background,
          borderTopColor: palette.squareBorder,
        },
      ]}>
      {routes.map((route) => {
        const selected = route === current;
        const color = selected ? palette.squareText : palette.textMuted;
        return (
          <Pressable
            key={route}
            accessibilityRole="tab"
            accessibilityLabel={LABELS[route]}
            accessibilityState={{ selected }}
            onPress={() => {
              if (selected) onAgain?.(route);
              else onGo(route);
            }}
            style={({ pressed }) => [
              styles.item,
              { borderTopColor: selected ? palette.squareBorder : 'transparent' },
              pressed && styles.pressed,
            ]}>
            <MenuIcon route={route} color={color} />
            <Text style={[styles.label, { color }]}>{LABELS[route]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

type MenuProps = Omit<BarProps, 'routes'>;

/** The menu for whoever is using the app right now. */
export function AppMenu(props: MenuProps) {
  const account = useAccount(supabase);
  return <MenuBar routes={menuRoutes(supabase !== null, account)} {...props} />;
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: 3 },
  item: {
    flex: 1,
    height: 60,
    paddingTop: 6,
    borderTopWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  pressed: { opacity: 0.7 },
  label: { fontFamily: fonts.bold, fontSize: 13, letterSpacing: 1.6, textTransform: 'uppercase' },
});
