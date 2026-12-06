import type { SupabaseClient } from '@supabase/supabase-js';

import {
  loadShare,
  makeShare,
  setSharePhotos,
  shareLink,
  shareMessage,
  stopShare,
} from './share-remote';

const ID = 'Ab3_dE-6hI9kLmN2pQr5tU';

type Answer = { data: unknown; error: Error | null };

/**
 * Just enough of the Supabase client for share-remote: `board` is what the
 * search for my board answers, `rpc` what each function answers by name.
 */
function fakeClient(board: Answer, rpc: Record<string, Answer> = {}) {
  const filters: [string, unknown][] = [];
  const rpcCalls: [string, unknown][] = [];
  const builder = {
    select: () => builder,
    eq: (key: string, value: unknown) => (filters.push([key, value]), builder),
    maybeSingle: async () => board,
  };
  const client = {
    from: (table: string) => (filters.push(['table', table]), builder),
    rpc: async (name: string, args: unknown) => {
      rpcCalls.push([name, args]);
      return rpc[name] ?? { data: null, error: null };
    },
  } as unknown as SupabaseClient;
  return { client, filters, rpcCalls };
}

const found = { data: { id: 'board-1' }, error: null };

describe('shareLink', () => {
  it('is the share site and the id', () => {
    expect(shareLink(ID)).toBe(`https://bingo.funkfinger.com/${ID}`);
  });

  it('goes into the message for the share sheet', () => {
    expect(shareMessage(ID)).toBe(`Here's my bingo card: https://bingo.funkfinger.com/${ID}`);
  });
});

describe('loadShare', () => {
  it('asks for my own board for the year', async () => {
    const { client, filters, rpcCalls } = fakeClient(found);
    await loadShare(client, 'me', 2027);
    expect(filters).toEqual([
      ['table', 'boards'],
      ['owner_id', 'me'],
      ['year', 2027],
    ]);
    expect(rpcCalls).toEqual([['my_board_link', { board: 'board-1' }]]);
  });

  it('says the card is shared, with its id', async () => {
    const { client } = fakeClient(found, {
      my_board_link: { data: { share_id: ID, photos: false }, error: null },
    });
    expect(await loadShare(client, 'me', 2027)).toEqual({
      status: 'on',
      boardId: 'board-1',
      shareId: ID,
      photos: false,
    });
  });

  it('says when the link shows photos', async () => {
    const { client } = fakeClient(found, {
      my_board_link: { data: { share_id: ID, photos: true }, error: null },
    });
    expect(await loadShare(client, 'me', 2027)).toMatchObject({ status: 'on', photos: true });
  });

  it('takes anything but a plain yes as no photos', async () => {
    const { client } = fakeClient(found, {
      my_board_link: { data: { share_id: ID, photos: 'yes' }, error: null },
    });
    expect(await loadShare(client, 'me', 2027)).toMatchObject({ status: 'on', photos: false });
  });

  it('says the card is not shared when the answer has no link in it', async () => {
    const { client } = fakeClient(found, {
      my_board_link: { data: { share_id: '', photos: true }, error: null },
    });
    expect(await loadShare(client, 'me', 2027)).toEqual({ status: 'off', boardId: 'board-1' });
  });

  it('says the card is not shared', async () => {
    const { client } = fakeClient(found);
    expect(await loadShare(client, 'me', 2027)).toEqual({ status: 'off', boardId: 'board-1' });
  });

  it('says so when the card has not reached the server, and asks nothing more', async () => {
    const { client, rpcCalls } = fakeClient({ data: null, error: null });
    expect(await loadShare(client, 'me', 2027)).toEqual({ status: 'no-board' });
    expect(rpcCalls).toEqual([]);
  });

  it('throws when the board cannot be looked up', async () => {
    const { client } = fakeClient({ data: null, error: new Error('offline') });
    await expect(loadShare(client, 'me', 2027)).rejects.toThrow('offline');
  });

  it('throws when the link cannot be read', async () => {
    const { client } = fakeClient(found, {
      my_board_link: { data: null, error: new Error('offline') },
    });
    await expect(loadShare(client, 'me', 2027)).rejects.toThrow('offline');
  });
});

describe('makeShare', () => {
  it('asks the server for a link to that board and returns its id', async () => {
    const { client, rpcCalls } = fakeClient(found, { share_my_board: { data: ID, error: null } });
    expect(await makeShare(client, 'board-1')).toBe(ID);
    expect(rpcCalls).toEqual([['share_my_board', { board: 'board-1' }]]);
  });

  it('throws when the server refuses', async () => {
    const { client } = fakeClient(found, {
      share_my_board: { data: null, error: new Error('Not one of your boards') },
    });
    await expect(makeShare(client, 'board-1')).rejects.toThrow('Not one of your boards');
  });

  it('throws when the server answers with no link', async () => {
    const { client } = fakeClient(found);
    await expect(makeShare(client, 'board-1')).rejects.toThrow('The server made no link');
  });
});

describe('stopShare', () => {
  it('asks the server to stop sharing that board', async () => {
    const { client, rpcCalls } = fakeClient(found);
    await stopShare(client, 'board-1');
    expect(rpcCalls).toEqual([['stop_sharing_my_board', { board: 'board-1' }]]);
  });

  it('throws when the server cannot be reached', async () => {
    const { client } = fakeClient(found, {
      stop_sharing_my_board: { data: null, error: new Error('offline') },
    });
    await expect(stopShare(client, 'board-1')).rejects.toThrow('offline');
  });
});

describe('setSharePhotos', () => {
  it('asks the server to show photos on that board’s link, and returns what it now is', async () => {
    const { client, rpcCalls } = fakeClient(found, {
      set_my_share_photos: { data: true, error: null },
    });
    expect(await setSharePhotos(client, 'board-1', true)).toBe(true);
    expect(rpcCalls).toEqual([['set_my_share_photos', { board: 'board-1', shown: true }]]);
  });

  it('asks the server to hide them', async () => {
    const { client, rpcCalls } = fakeClient(found, {
      set_my_share_photos: { data: false, error: null },
    });
    expect(await setSharePhotos(client, 'board-1', false)).toBe(false);
    expect(rpcCalls).toEqual([['set_my_share_photos', { board: 'board-1', shown: false }]]);
  });

  it('throws when the card is not shared', async () => {
    const { client } = fakeClient(found);
    await expect(setSharePhotos(client, 'board-1', true)).rejects.toThrow('The card is not shared');
  });

  it('throws when the server cannot be reached', async () => {
    const { client } = fakeClient(found, {
      set_my_share_photos: { data: null, error: new Error('offline') },
    });
    await expect(setSharePhotos(client, 'board-1', true)).rejects.toThrow('offline');
  });
});
