import type { SupabaseClient } from '@supabase/supabase-js';

import {
  EVERYTHING,
  choiceFor,
  loadNoticeChoices,
  saveNoticeChoice,
  withChoice,
} from './notice-choices';

const rpc = jest.fn();
const client = { rpc } as unknown as SupabaseClient;

beforeEach(() => jest.clearAllMocks());

describe('loadNoticeChoices', () => {
  it('reads my choices by friend, and hears everything from anyone not listed', async () => {
    rpc.mockResolvedValue({
      data: [{ friend: 'pat', goals: false, bingos: true, blackouts: true }],
      error: null,
    });
    const choices = await loadNoticeChoices(client);
    expect(rpc).toHaveBeenCalledWith('my_notice_choices');
    expect(choiceFor(choices, 'pat')).toEqual({ goals: false, bingos: true, blackouts: true });
    expect(choiceFor(choices, 'sam')).toEqual(EVERYTHING);
  });

  it('treats anything it cannot read as everything on', async () => {
    rpc.mockResolvedValue({ data: [{ friend: 'pat' }, { goals: false }, null], error: null });
    const choices = await loadNoticeChoices(client);
    expect([...choices.keys()]).toEqual(['pat']);
    expect(choiceFor(choices, 'pat')).toEqual(EVERYTHING);

    rpc.mockResolvedValue({ data: null, error: null });
    expect((await loadNoticeChoices(client)).size).toBe(0);
  });

  it('throws when the server cannot be reached', async () => {
    rpc.mockResolvedValue({ data: null, error: new Error('offline') });
    await expect(loadNoticeChoices(client)).rejects.toThrow('offline');
  });
});

describe('saveNoticeChoice', () => {
  it('tells the server which news about which friend', async () => {
    rpc.mockResolvedValue({ error: null });
    await saveNoticeChoice(client, 'pat', 'bingos', false);
    expect(rpc).toHaveBeenCalledWith('set_notice_choice', {
      friend: 'pat',
      news: 'bingos',
      wanted: false,
    });
  });

  it('throws when it did not go through', async () => {
    rpc.mockResolvedValue({ error: new Error('offline') });
    await expect(saveNoticeChoice(client, 'pat', 'goals', true)).rejects.toThrow('offline');
  });
});

describe('withChoice', () => {
  it('changes one kind for one friend and leaves the rest', () => {
    const before = new Map([['pat', { goals: false, bingos: true, blackouts: true }]]);
    const after = withChoice(withChoice(before, 'pat', 'blackouts', false), 'sam', 'goals', false);
    expect(choiceFor(after, 'pat')).toEqual({ goals: false, bingos: true, blackouts: false });
    expect(choiceFor(after, 'sam')).toEqual({ goals: false, bingos: true, blackouts: true });
    expect(choiceFor(before, 'pat').blackouts).toBe(true);
  });
});
