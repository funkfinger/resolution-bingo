import AsyncStorage from "@react-native-async-storage/async-storage";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  render,
  screen,
  userEvent,
  waitFor,
} from "@testing-library/react-native";
import {
  AppState,
  Linking,
  StyleSheet,
  type AppStateStatus,
} from "react-native";

import { NOTIFICATIONS_STORAGE_KEY } from "@/notifications/notifications";
import type { Permission, Push } from "@/notifications/push";

import { fonts, lightPalette } from "@/theme";

import {
  ALERTS_COPY,
  FriendsTable,
  NEWS_LEAD,
  PAUSED_OPACITY,
  UNNAMED_FRIEND,
} from "./friends-table";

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
  mark: jest.fn(async (): Promise<string | null> => "phone-mark"),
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

let heard: ((state: AppStateStatus) => void)[];

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  server();
  heard = [];
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
    heard.push(listener as (state: AppStateStatus) => void);
    return { remove: () => {} } as unknown as ReturnType<
      typeof AppState.addEventListener
    >;
  });
});

describe("FriendsTable", () => {
  it("reads the choices again when the app comes back to the front", async () => {
    await renderHearing();
    // Another device ticks Ada's goals back on and turns off Bo's bingos.
    rpc.mockImplementation(async (name: string) =>
      name === "my_notice_choices"
        ? {
            data: [
              { friend: "ada", goals: true, bingos: true, blackouts: true },
              { friend: "bo", goals: true, bingos: false, blackouts: true },
            ],
            error: null,
          }
        : { error: null },
    );
    heard.forEach((listener) => listener("background"));
    expect(
      screen.getByRole("checkbox", { name: "Ada: square" }),
    ).not.toBeChecked();
    heard.forEach((listener) => listener("active"));
    await waitFor(() =>
      expect(
        screen.getByRole("checkbox", { name: "Ada: square" }),
      ).toBeChecked(),
    );
    expect(
      screen.getByRole("checkbox", { name: `${UNNAMED_FRIEND}: bingo` }),
    ).not.toBeChecked();
  });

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

  it("shows the checkboxes greyed and empty, and asks the server nothing, before the phone has been asked", async () => {
    const push = phone("undetermined");
    await render(
      <FriendsTable
        client={client}
        friends={friends}
        onOpen={jest.fn()}
        push={push}
      />,
    );
    expect(await screen.findAllByRole("checkbox")).toHaveLength(6);
    for (const box of screen.getAllByRole("checkbox")) {
      expect(box).not.toBeChecked();
    }
    expect(rpc).not.toHaveBeenCalled();
    expect(push.ask).not.toHaveBeenCalled();
    expect(screen.getByText(ALERTS_COPY.paused)).toBeOnTheScreen();
  });

  it("asks Apple's question on a tap, and after a yes ticks everything for every friend", async () => {
    rpc.mockImplementation(async (name: string) =>
      name === "my_notice_choices"
        ? { data: [], error: null }
        : { error: null },
    );
    const push: Push = {
      ...phone("undetermined"),
      ask: jest.fn(async () => "granted" as const),
    };
    await render(
      <FriendsTable
        client={client}
        friends={friends}
        onOpen={jest.fn()}
        push={push}
      />,
    );
    await userEvent
      .setup()
      .press(await screen.findByRole("checkbox", { name: "Ada: bingo" }));
    expect(push.ask).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(screen.getByRole("checkbox", { name: "Ada: bingo" })).toBeChecked(),
    );
    for (const box of screen.getAllByRole("checkbox")) {
      expect(box).toBeChecked();
    }
    // Nothing was saved about the one tapped: a first yes is everything on.
    expect(rpc).not.toHaveBeenCalledWith("set_notice_choice", expect.anything());
  });

  it("turns notifications back on from a tap after they were switched off", async () => {
    await AsyncStorage.setItem(
      NOTIFICATIONS_STORAGE_KEY,
      JSON.stringify({ choice: "off" }),
    );
    await render(
      <FriendsTable
        client={client}
        friends={friends}
        onOpen={jest.fn()}
        push={phone("granted")}
      />,
    );
    const box = await screen.findByRole("checkbox", { name: "Ada: bingo" });
    expect(box).not.toBeChecked();
    await userEvent.setup().press(box);
    await waitFor(() =>
      expect(screen.getByRole("checkbox", { name: "Ada: bingo" })).toBeChecked(),
    );
    // As the server has them: Ada's squares were unticked before.
    expect(screen.getByRole("checkbox", { name: "Ada: square" })).not.toBeChecked();
  });

  it("greys the boxes while notifications are off, still showing what the account chose", async () => {
    await AsyncStorage.setItem(
      NOTIFICATIONS_STORAGE_KEY,
      JSON.stringify({ choice: "off" }),
    );
    await render(
      <FriendsTable
        client={client}
        friends={friends}
        onOpen={jest.fn()}
        push={phone("granted")}
      />,
    );
    expect(await screen.findByText(ALERTS_COPY.paused)).toBeOnTheScreen();
    const bingo = screen.getByRole("checkbox", { name: "Ada: bingo" });
    expect(bingo).toHaveStyle({ opacity: PAUSED_OPACITY });
    expect(bingo.props.accessibilityHint).toBe(ALERTS_COPY.pausedHint);
    // Not ticked to VoiceOver, since nothing comes; but drawn as the account has them.
    expect(bingo).not.toBeChecked();
    await waitFor(() =>
      expect(screen.getByTestId("box-ada-bingos")).toHaveStyle({
        backgroundColor: lightPalette.accent,
      }),
    );
    expect(screen.getByTestId("box-ada-goals")).toHaveStyle({
      backgroundColor: lightPalette.backgroundDeep,
    });
  });

  it("shows the boxes neither greyed nor with the line once notifications are on", async () => {
    await renderHearing();
    expect(screen.queryByText(ALERTS_COPY.paused)).not.toBeOnTheScreen();
    expect(
      screen.getByRole("checkbox", { name: "Ada: bingo" }),
    ).not.toHaveStyle({ opacity: PAUSED_OPACITY });
  });

  it("says where to turn them on when the phone's Settings say no, and asks nothing", async () => {
    const push = phone("denied");
    const settings = jest.spyOn(Linking, "openSettings").mockResolvedValue();
    await render(
      <FriendsTable
        client={client}
        friends={friends}
        onOpen={jest.fn()}
        push={push}
      />,
    );
    const user = userEvent.setup();
    expect(screen.queryByText(ALERTS_COPY.blocked)).not.toBeOnTheScreen();
    await user.press(await screen.findByRole("checkbox", { name: "Ada: square" }));
    expect(screen.getByText(ALERTS_COPY.blocked)).toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: "Ada: square" })).not.toBeChecked();
    expect(push.ask).not.toHaveBeenCalled();
    await user.press(screen.getByRole("link", { name: ALERTS_COPY.settings }));
    expect(settings).toHaveBeenCalled();
    settings.mockRestore();
  });

  it("says so when a yes could not reach the server, and leaves the boxes empty", async () => {
    rpc.mockResolvedValue({ data: null, error: new Error("offline") });
    const push: Push = {
      ...phone("undetermined"),
      ask: jest.fn(async () => "granted" as const),
    };
    await render(
      <FriendsTable
        client={client}
        friends={friends}
        onOpen={jest.fn()}
        push={push}
      />,
    );
    await userEvent
      .setup()
      .press(await screen.findByRole("checkbox", { name: "Ada: bingo" }));
    expect(await screen.findByText(ALERTS_COPY.failed)).toBeOnTheScreen();
    expect(screen.getByRole("checkbox", { name: "Ada: bingo" })).not.toBeChecked();
  });

  it("has no checkboxes in a browser, which has no notifications", async () => {
    await render(
      <FriendsTable
        client={client}
        friends={friends}
        onOpen={jest.fn()}
        push={{ ...phone("undetermined"), supported: false }}
      />,
    );
    expect(screen.getByRole("button", { name: "Ada" })).toBeOnTheScreen();
    expect(screen.queryByRole("checkbox")).not.toBeOnTheScreen();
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

  it("puts each word under its box, in three equal columns, at a size that can be read", async () => {
    await renderHearing();
    const check = screen.getByRole("checkbox", { name: "Ada: square" });
    // A column: the box, then its word below it.
    expect(check).toHaveStyle({ flex: 1, alignItems: "center" });
    expect(check).not.toHaveStyle({ flexDirection: "row" });
    expect(screen.getAllByText("Square")[0]).toHaveStyle({ fontSize: 16 });
  });

  it("draws a checkbox as a ruled square: the page colour empty, filled with an X when ticked", async () => {
    await renderHearing();
    const empty = screen.getByTestId("box-ada-goals");
    expect(empty).toHaveStyle({
      width: 28,
      height: 28,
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
