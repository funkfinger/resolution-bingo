import type { SupabaseClient } from "@supabase/supabase-js";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { Friend } from "@/friends/friends-remote";
import { NEWS, choiceFor, type News } from "@/notifications/notice-choices";
import type { Push } from "@/notifications/push";
import { useNoticeChoices } from "@/notifications/use-notice-choices";
import { useNotifications } from "@/notifications/use-notifications";
import { fonts, usePalette } from "@/theme";

/** What a friend with no name is called in the list. */
export const UNNAMED_FRIEND = "A friend (no name yet)";

/** The words on each switch under a friend's name. */
export const NEWS_LABELS: Record<News, string> = {
  goals: "Goals",
  bingos: "Bingos",
  blackouts: "Blackouts",
};

type Props = {
  client: SupabaseClient;
  friends: Friend[];
  /** A friend's row was tapped: show their card. */
  onOpen: (friend: Friend) => void;
  /** Tests pass a fake phone. */
  push?: Push;
};

/**
 * My friends as a table ruled like the card: a heading row, then a row for
 * each friend that opens their card. With notifications on for this phone,
 * each row also has three switches under the name: whether to hear of that
 * friend's finished goals, bingos and blackouts. The three sit on one row
 * under "Tell me:" and never wrap.
 */
export function FriendsTable({ client, friends, onOpen, push }: Props) {
  const palette = usePalette();
  const hearing = useNotifications(client, push).state === "on";
  const { choices, choose } = useNoticeChoices(client, hearing);

  return (
    <View
      testID="friends-table"
      style={[styles.table, { borderColor: palette.squareBorder }]}
    >
      <View style={[styles.head, { backgroundColor: palette.squareBorder }]}>
        <Text
          style={[styles.column, styles.name, { color: palette.background }]}
        >
          Friend
        </Text>
        <Text style={[styles.column, { color: palette.background }]}>Card</Text>
      </View>
      {friends.map((friend) => {
        const name = friend.name || UNNAMED_FRIEND;
        const choice = choiceFor(choices, friend.id);
        return (
          <View
            key={friend.id}
            style={[
              styles.row,
              {
                borderColor: palette.squareBorder,
                backgroundColor: palette.square,
              },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={name}
              accessibilityHint="Opens their card"
              onPress={() => onOpen(friend)}
              style={({ pressed }) => [
                styles.open,
                pressed && { backgroundColor: palette.squarePressed },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.friend,
                  styles.name,
                  {
                    color:
                      friend.name === "" ? palette.textMuted : palette.text,
                  },
                ]}
              >
                {name}
              </Text>
              <Text style={[styles.see, { color: palette.accent }]}>
                See card ›
              </Text>
            </Pressable>
            {hearing && (
              <View style={styles.news}>
                <Text style={[styles.tell, { color: palette.textMuted }]}>
                  Tell me:
                </Text>
                <View testID={`news-${friend.id}`} style={styles.chips}>
                  {NEWS.map((news) => {
                    const on = choice[news];
                    return (
                      <Pressable
                        key={news}
                        accessibilityRole="switch"
                        accessibilityLabel={`${name}: ${NEWS_LABELS[news].toLowerCase()}`}
                        accessibilityState={{ checked: on }}
                        hitSlop={6}
                        onPress={() => choose(friend.id, news, !on)}
                        style={[
                          styles.chip,
                          {
                            borderColor: palette.squareBorder,
                            backgroundColor: on
                              ? palette.squareBorder
                              : palette.background,
                          },
                        ]}
                      >
                        <Text
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.7}
                          style={[
                            styles.chipText,
                            {
                              color: on
                                ? palette.background
                                : palette.textMuted,
                            },
                          ]}
                        >
                          {NEWS_LABELS[news]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // The card's rules: 4pt around, 3pt between rows.
  table: { borderWidth: 4 },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  column: {
    fontFamily: fonts.bold,
    fontSize: 13,
    textTransform: "uppercase",
    letterSpacing: 1.8,
  },
  name: { flex: 1 },
  row: { borderTopWidth: 3 },
  open: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  // As a goal in the list view of the card.
  friend: { fontFamily: fonts.semiBold, fontSize: 18 },
  see: { fontFamily: fonts.bold, fontSize: 17 },
  news: { gap: 6, paddingHorizontal: 12, paddingBottom: 12 },
  tell: { fontFamily: fonts.body, fontSize: 15 },
  // One row, never two: the three share the table's width, each as wide as
  // its word needs plus an equal share of what is left. On a narrow screen or
  // at a large text size they give way and the words get smaller instead.
  chips: { flexDirection: "row", flexWrap: "nowrap", gap: 6 },
  chip: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 32,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    borderWidth: 2,
  },
  chipText: {
    fontFamily: fonts.bold,
    fontSize: 13,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
});
