import AsyncStorage from "@react-native-async-storage/async-storage";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  render,
  screen,
  userEvent,
  waitFor,
} from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { NOTIFICATIONS_STORAGE_KEY } from "@/notifications/notifications";
import type { Permission, Push } from "@/notifications/push";

import { fonts, lightPalette } from "@/theme";

import { FriendsTable, NEWS_LEAD, UNNAMED_FRIEND } from "./friends-table";

const rpc = jest.fn();
const client = { rpc } as unknown as SupabaseClient;
const friends = [
  { id: "ada", name: "Ada" },
  { id: "bo", name: "" },
];

const phone = (permission: Permission): Push => ({
  supported: true,
  permission: jest.fn(async () => permission),
  ask: jest.fn(async () => permission),
  token: jest.fn(async () => "token-1"),
});

/** What the server holds: Ada's goals are off. Saving works unless a test says otherwise. */
function server(save: () => { error: Error | null } = () => ({ error: null })) {
  rpc.mockImplementation(async (name: string) =>
    name === "my_notice_choices"
      ? {
          data: [
            { friend: "ada", goals: false, bingos: true, blackouts: true },
          ],
          error: null,
        }
      : save(),
  );
}

async function renderHearing(onOpen = jest.fn()) {
  await AsyncStorage.setItem(
    NOTIFICATIONS_STORAGE_KEY,
    JSON.stringify({ choice: "on" }),
  );
  await render(
    <FriendsTable
      client={client}
      friends={friends}
      onOpen={onOpen}
      push={phone("granted")}
    />,
  );
  await waitFor(() =>
    expect(
      screen.getByRole("checkbox", { name: "Ada: square" }),
    ).not.toBeChecked(),
  );
  return userEvent.setup();
}

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  server();
});

describe("FriendsTable", () => {
  it("has a row for each friend that opens their card, and no heading row", async () => {
    const onOpen = jest.fn();
    await render(
      <FriendsTable
        client={client}
        friends={friends}
        onOpen={onOpen}
        push={phone("undetermined")}
      />,
    );
    // "Your friends" over the table does a heading's job.
    expect(screen.queryByText("Friend")).not.toBeOnTheScreen();
    expect(screen.queryByText("Card")).not.toBeOnTheScreen();
    // Thin rules: round it, and between friends but not over the first.
    const table = screen.getByTestId("friends-table");
    expect(table).toHaveStyle({ borderWidth: 2 });
    const [first, second] = table.children;
    expect(first).not.toHaveStyle({ borderTopWidth: 2 });
    expect(second).toHaveStyle({ borderTopWidth: 2 });
    await userEvent
      .setup()
      .press(screen.getByRole("button", { name: UNNAMED_FRIEND }));
    expect(onOpen).toHaveBeenCalledWith(friends[1]);
  });

  it("has no checkboxes, and asks the server nothing, until notifications are on", async () => {
    const push = phone("undetermined");
    await render(
      <FriendsTable
        client={client}
        friends={friends}
        onOpen={jest.fn()}
        push={push}
      />,
    );
    await waitFor(() => expect(push.permission).toHaveBeenCalled());
    expect(screen.queryByRole("checkbox")).not.toBeOnTheScreen();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("shows square, bingo and blackout under each name, as the server has them", async () => {
    await renderHearing();
    expect(screen.getAllByRole("checkbox")).toHaveLength(6);
    expect(screen.getByRole("checkbox", { name: "Ada: bingo" })).toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: "Ada: blackout" }),
    ).toBeChecked();
    // Nothing kept for a friend means everything.
    expect(
      screen.getByRole("checkbox", { name: `${UNNAMED_FRIEND}: square` }),
    ).toBeChecked();
  });

  it("is set in the app's faces, never a weight of the phone's own", async () => {
    await renderHearing();
    const words = ["Ada", "Square", "Bingo", "Blackout"];
    for (const word of words) {
      const style = StyleSheet.flatten(screen.getAllByText(word)[0].props.style);
      expect(Object.values(fonts)).toContain(style.fontFamily);
      expect(style.fontWeight).toBeUndefined();
    }
    for (const label of [...screen.getAllByText("See card ›"), ...screen.getAllByText(NEWS_LEAD)]) {
      const style = StyleSheet.flatten(label.props.style);
      expect(Object.values(fonts)).toContain(style.fontFamily);
      expect(style.fontWeight).toBeUndefined();
    }
  });

  it("keeps the three checkboxes on one row, each word on one line", async () => {
    await renderHearing();
    const row = screen.getByTestId("news-ada");
    expect(row).toHaveStyle({ flexDirection: "row", flexWrap: "nowrap" });
    expect(row.children).toHaveLength(3);
    for (const word of ["Square", "Bingo", "Blackout"]) {
      for (const label of screen.getAllByText(word)) {
        expect(label.props.numberOfLines).toBe(1);
        expect(label.props.adjustsFontSizeToFit).toBe(true);
      }
    }
    // The line that reads into them has a line of its own above, not a place in the row.
    expect(NEWS_LEAD).toBe("Alert me when my friend completes a:");
    expect(screen.getAllByText(NEWS_LEAD)).toHaveLength(2);
    expect(row).not.toContainElement(screen.getAllByText(NEWS_LEAD)[0]);
  });

  it("draws a checkbox as a ruled square: the page colour empty, filled with an X when ticked", async () => {
    await renderHearing();
    const empty = screen.getByTestId("box-ada-goals");
    expect(empty).toHaveStyle({
      width: 24,
      height: 24,
      borderWidth: 3,
      borderColor: lightPalette.squareBorder,
      backgroundColor: lightPalette.backgroundDeep,
    });
    expect(empty.children).toHaveLength(0);
    const ticked = screen.getByTestId("box-ada-bingos");
    expect(ticked).toHaveStyle({ backgroundColor: lightPalette.accent });
    // Two bars crossed.
    expect(ticked.children).toHaveLength(2);
    // Easy to tap, box and word together.
    expect(screen.getByRole("checkbox", { name: "Ada: bingo" })).toHaveStyle({ minHeight: 44 });
  });

  it("turns one kind of news about one friend off and on, and does not open their card", async () => {
    const onOpen = jest.fn();
    const user = await renderHearing(onOpen);
    await user.press(screen.getByRole("checkbox", { name: "Ada: bingo" }));
    expect(
      screen.getByRole("checkbox", { name: "Ada: bingo" }),
    ).not.toBeChecked();
    expect(rpc).toHaveBeenCalledWith("set_notice_choice", {
      friend: "ada",
      news: "bingos",
      wanted: false,
    });
    await user.press(screen.getByRole("checkbox", { name: "Ada: square" }));
    expect(screen.getByRole("checkbox", { name: "Ada: square" })).toBeChecked();
    expect(rpc).toHaveBeenCalledWith("set_notice_choice", {
      friend: "ada",
      news: "goals",
      wanted: true,
    });
    expect(
      screen.getByRole("checkbox", { name: `${UNNAMED_FRIEND}: bingo` }),
    ).toBeChecked();
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("puts a tick back when the server did not take the change", async () => {
    server(() => ({ error: new Error("offline") }));
    const user = await renderHearing();
    await user.press(screen.getByRole("checkbox", { name: "Ada: blackout" }));
    await waitFor(() =>
      expect(
        screen.getByRole("checkbox", { name: "Ada: blackout" }),
      ).toBeChecked(),
    );
  });

  it("shows everything on when the choices cannot be loaded", async () => {
    rpc.mockResolvedValue({ data: null, error: new Error("offline") });
    await AsyncStorage.setItem(
      NOTIFICATIONS_STORAGE_KEY,
      JSON.stringify({ choice: "on" }),
    );
    await render(
      <FriendsTable
        client={client}
        friends={friends}
        onOpen={jest.fn()}
        push={phone("granted")}
      />,
    );
    expect(
      await screen.findByRole("checkbox", { name: "Ada: square" }),
    ).toBeChecked();
  });
});
