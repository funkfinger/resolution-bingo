import type { SupabaseClient } from "@supabase/supabase-js";
import { useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";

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
  goals: "Square",
  bingos: "Bingo",
  blackouts: "Blackout",
};

/** Said under the table when a tick cannot turn notifications on. */
export const ALERTS_COPY = {
  blocked: "Notifications are turned off for this app in the phone’s Settings.",
  settings: "Open Settings",
  failed: "That didn't go through. Give it another go in a moment.",
  /** Over the table while this phone has notifications off: the boxes are greyed. */
  paused: "Notifications are off on this phone. Tap a box to turn them on.",
  pausedHint: "Turns notifications on",
} as const;

/** How faint the boxes and their words are while notifications are off. */
export const PAUSED_OPACITY = 0.4;

/** The line above the three, which reads into each: "...completes a: square". */
export const NEWS_LEAD = "Alert me when my friend completes a:";

type Props = {
  client: SupabaseClient;
  friends: Friend[];
  /** A friend's row was tapped: show their card. */
  onOpen: (friend: Friend) => void;
  /** Tests pass a fake phone. */
  push?: Push;
};

/**
 * My friends as a table with thin rules: a row for each friend that opens
 * their card. It has no heading row: the "Your friends" label over it does
 * that job. Each row also has three checkboxes under the name: whether to
 * hear of that friend's finished squares, bingos and blackouts. The three sit
 * on one row, each word under its box, and never wrap.
 *
 * The checkboxes are there whether or not this phone has notifications on
 * (not in a browser, which has none). While they are off the boxes are greyed,
 * still showing what the account chose, under a line saying they are off, and
 * a tap on any of them turns notifications on: Apple's question comes up
 * if the phone was never asked, and after a yes everything is ticked, for
 * every friend, to be unticked as wanted. If the phone's Settings say no, a
 * tap says so under the table, with the way to Settings.
 */
export function FriendsTable({ client, friends, onOpen, push }: Props) {
  const palette = usePalette();
  const notifications = useNotifications(client, push);
  const hearing = notifications.state === "on";
  const offered =
    notifications.state !== "loading" && notifications.state !== "unavailable";
  const blocked = notifications.state === "blocked";
  // A tick was tried while the phone's Settings say no.
  const [refused, setRefused] = useState(false);
  // Read once the phone has been asked, so that with notifications off the boxes still show,
  // greyed, what the account has chosen. Before that nothing has been chosen.
  const { choices, choose } = useNoticeChoices(
    client,
    offered && notifications.state !== "unasked",
  );

  return (
    <View style={styles.all}>
      {offered && !hearing && friends.length > 0 && (
        <Text style={[styles.note, { color: palette.textMuted }]}>
          {ALERTS_COPY.paused}
        </Text>
      )}
      <View
        testID="friends-table"
        style={[styles.table, { borderColor: palette.squareBorder }]}
      >
        {friends.map((friend, index) => {
          const name = friend.name || UNNAMED_FRIEND;
          const choice = choiceFor(choices, friend.id);
          return (
            <View
              key={friend.id}
              style={[
                index > 0 && styles.ruled,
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
              {offered && (
                <View style={styles.news}>
                  <Text style={[styles.tell, { color: palette.textMuted }]}>
                    {NEWS_LEAD}
                  </Text>
                  <View testID={`news-${friend.id}`} style={styles.boxes}>
                    {NEWS.map((news) => {
                      // Shown greyed while notifications are off; only ticked when they are on.
                      const shown = notifications.state !== "unasked" && choice[news];
                      const on = hearing && shown;
                      return (
                        <Pressable
                          key={news}
                          accessibilityRole="checkbox"
                          accessibilityLabel={`${name}: ${NEWS_LABELS[news].toLowerCase()}`}
                          accessibilityState={{ checked: on }}
                          accessibilityHint={hearing ? undefined : ALERTS_COPY.pausedHint}
                          onPress={() => {
                            if (hearing) choose(friend.id, news, !on);
                            else if (blocked) setRefused(true);
                            else notifications.turnOn();
                          }}
                          style={[styles.check, !hearing && { opacity: PAUSED_OPACITY }]}
                        >
                          <View
                            testID={`box-${friend.id}-${news}`}
                            style={[
                              styles.box,
                              {
                                borderColor: palette.squareBorder,
                                // Empty, it is the darker page colour, as an outlined button.
                                backgroundColor: shown
                                  ? palette.accent
                                  : palette.backgroundDeep,
                              },
                            ]}
                          >
                            {shown &&
                              (["45deg", "-45deg"] as const).map((turn) => (
                                <View
                                  key={turn}
                                  style={[
                                    styles.bar,
                                    {
                                      backgroundColor: palette.accentText,
                                      transform: [{ rotate: turn }],
                                    },
                                  ]}
                                />
                              ))}
                          </View>
                          <Text
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.7}
                            style={[styles.checkText, { color: palette.text }]}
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
      {blocked && refused && (
        <View accessibilityLiveRegion="polite" style={styles.said}>
          <Text style={[styles.note, { color: palette.text }]}>
            {ALERTS_COPY.blocked}
          </Text>
          <Pressable
            accessibilityRole="link"
            hitSlop={12}
            onPress={() => {
              Linking.openSettings().catch(() => {});
            }}
          >
            <Text style={[styles.see, { color: palette.accent }]}>
              {ALERTS_COPY.settings}
            </Text>
          </Pressable>
        </View>
      )}
      {!hearing && notifications.failed && (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.note, { color: palette.text }]}
        >
          {ALERTS_COPY.failed}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Thin rules, round it and between friends: it sits in a section's box, whose
  // rule is 2pt too, and a button's 3pt stays the heaviest line on the page.
  all: { gap: 8 },
  table: { borderWidth: 2 },
  said: { gap: 4 },
  note: { fontFamily: fonts.body, fontSize: 17, lineHeight: 21 },
  name: { flex: 1 },
  ruled: { borderTopWidth: 2 },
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
  news: { paddingHorizontal: 12, paddingBottom: 6 },
  tell: { fontFamily: fonts.body, fontSize: 15 },
  // One row, never two: three equal columns. On a narrow screen or at a large
  // text size the words get smaller instead.
  boxes: { flexDirection: "row", flexWrap: "nowrap", gap: 8, paddingTop: 8 },
  // A box with its word under it, so the word has the column's width to be
  // read at; the pair is well over 44pt tall, easy to tap.
  check: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    gap: 6,
  },
  // A small square with the button's rule; ticked, it is filled, with an X.
  box: {
    width: 28,
    height: 28,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
  },
  bar: { position: "absolute", width: 24, height: 3 },
  checkText: {
    fontFamily: fonts.bold,
    fontSize: 16,
    textTransform: "uppercase",
    letterSpacing: 1.5,
  },
});
