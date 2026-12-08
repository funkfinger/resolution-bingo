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

import { fonts } from "@/theme";

import { FriendsTable, UNNAMED_FRIEND } from "./friends-table";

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
      screen.getByRole("switch", { name: "Ada: goals" }),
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
  it("has a heading row and a row for each friend that opens their card", async () => {
    const onOpen = jest.fn();
    await render(
      <FriendsTable
        client={client}
        friends={friends}
        onOpen={onOpen}
        push={phone("undetermined")}
      />,
    );
    expect(screen.getByText("Friend")).toBeOnTheScreen();
    expect(screen.getByText("Card")).toBeOnTheScreen();
    await userEvent
      .setup()
      .press(screen.getByRole("button", { name: UNNAMED_FRIEND }));
    expect(onOpen).toHaveBeenCalledWith(friends[1]);
  });

  it("has no switches, and asks the server nothing, until notifications are on", async () => {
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
    expect(screen.queryByRole("switch")).not.toBeOnTheScreen();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("shows goals, bingos and blackouts under each name, as the server has them", async () => {
    await renderHearing();
    expect(screen.getAllByRole("switch")).toHaveLength(6);
    expect(screen.getByRole("switch", { name: "Ada: bingos" })).toBeChecked();
    expect(
      screen.getByRole("switch", { name: "Ada: blackouts" }),
    ).toBeChecked();
    // Nothing kept for a friend means everything.
    expect(
      screen.getByRole("switch", { name: `${UNNAMED_FRIEND}: goals` }),
    ).toBeChecked();
  });

  it("is set in the app's faces, never a weight of the phone's own", async () => {
    await renderHearing();
    const words = ["Friend", "Card", "Ada", "Goals", "Bingos", "Blackouts"];
    for (const word of words) {
      const style = StyleSheet.flatten(screen.getAllByText(word)[0].props.style);
      expect(Object.values(fonts)).toContain(style.fontFamily);
      expect(style.fontWeight).toBeUndefined();
    }
    for (const label of [...screen.getAllByText("See card ›"), ...screen.getAllByText("Tell me:")]) {
      const style = StyleSheet.flatten(label.props.style);
      expect(Object.values(fonts)).toContain(style.fontFamily);
      expect(style.fontWeight).toBeUndefined();
    }
  });

  it("keeps the three switches on one row, each word on one line", async () => {
    await renderHearing();
    const row = screen.getByTestId("news-ada");
    expect(row).toHaveStyle({ flexDirection: "row", flexWrap: "nowrap" });
    expect(row.children).toHaveLength(3);
    for (const word of ["Goals", "Bingos", "Blackouts"]) {
      for (const label of screen.getAllByText(word)) {
        expect(label.props.numberOfLines).toBe(1);
        expect(label.props.adjustsFontSizeToFit).toBe(true);
      }
    }
    // "Tell me:" has a line of its own above them, not a place in the row.
    expect(screen.getAllByText("Tell me:")).toHaveLength(2);
    expect(row).not.toContainElement(screen.getAllByText("Tell me:")[0]);
  });

  it("turns one kind of news about one friend off and on, and does not open their card", async () => {
    const onOpen = jest.fn();
    const user = await renderHearing(onOpen);
    await user.press(screen.getByRole("switch", { name: "Ada: bingos" }));
    expect(
      screen.getByRole("switch", { name: "Ada: bingos" }),
    ).not.toBeChecked();
    expect(rpc).toHaveBeenCalledWith("set_notice_choice", {
      friend: "ada",
      news: "bingos",
      wanted: false,
    });
    await user.press(screen.getByRole("switch", { name: "Ada: goals" }));
    expect(screen.getByRole("switch", { name: "Ada: goals" })).toBeChecked();
    expect(rpc).toHaveBeenCalledWith("set_notice_choice", {
      friend: "ada",
      news: "goals",
      wanted: true,
    });
    expect(
      screen.getByRole("switch", { name: `${UNNAMED_FRIEND}: bingos` }),
    ).toBeChecked();
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("puts a switch back when the server did not take the change", async () => {
    server(() => ({ error: new Error("offline") }));
    const user = await renderHearing();
    await user.press(screen.getByRole("switch", { name: "Ada: blackouts" }));
    await waitFor(() =>
      expect(
        screen.getByRole("switch", { name: "Ada: blackouts" }),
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
      await screen.findByRole("switch", { name: "Ada: goals" }),
    ).toBeChecked();
  });
});
