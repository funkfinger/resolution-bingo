import type { SupabaseClient } from '@supabase/supabase-js';

import {
  LINK_SECONDS,
  NONE_KEPT,
  PHOTO_BUCKET,
  openPhotoStore,
  photoPath,
  photoStore,
  removeAllPhotos,
  squareOf,
} from './photo-store';

const ME = '11111111-1111-4111-8111-111111111111';
const BOARD = '22222222-2222-4222-8222-222222222222';
const FOLDER = `${ME}/${BOARD}`;

type Listed = { name: string; updated_at?: string | null; created_at?: string | null };
type Failure = { message: string } | null;

/** Storage held in memory: paths in one bucket, as the server would have them. */
function fakeStorage(
  files: Record<string, string> = {},
  failing: { list?: Failure; links?: Failure; upload?: Failure; remove?: Failure } = {},
) {
  const held = new Map(Object.entries(files));
  const from = jest.fn((_bucket: string) => bucket);
  const bucket = {
    list: jest.fn(async (folder: string, _options?: unknown) => {
      if (failing.list) return { data: null, error: failing.list };
      const names = new Map<string, Listed>();
      for (const [path, changed] of held) {
        if (!path.startsWith(`${folder}/`)) continue;
        const [name, ...deeper] = path.slice(folder.length + 1).split('/');
        // A folder comes back as a name with no dates, as Storage lists it.
        names.set(name, deeper.length > 0 ? { name } : { name, updated_at: changed });
      }
      return { data: [...names.values()], error: null };
    }),
    createSignedUrls: jest.fn(async (paths: string[], seconds: number) => {
      if (failing.links) return { data: null, error: failing.links };
      return {
        data: paths.map((path) => ({
          path,
          signedUrl: `https://files.test/${path}?good-for=${seconds}`,
          error: null,
        })),
        error: null,
      };
    }),
    upload: jest.fn(async (path: string, _body: ArrayBuffer, _options?: unknown) => {
      if (failing.upload) return { data: null, error: failing.upload };
      held.set(path, 'now');
      return { data: { path }, error: null };
    }),
    remove: jest.fn(async (paths: string[]) => {
      if (failing.remove) return { data: null, error: failing.remove };
      paths.forEach((path) => held.delete(path));
      return { data: [], error: null };
    }),
  };
  return { client: { storage: { from } } as unknown as SupabaseClient, from, bucket, held };
}

describe('squareOf', () => {
  it.each([
    ['0.jpg', 0],
    ['7.jpg', 7],
    ['24.jpg', 24],
  ])('reads %s as square %d', (name, index) => {
    expect(squareOf(name)).toBe(index);
  });

  it.each(['25.jpg', '07.jpg', '3.png', '3.jpg.exe', 'x.jpg', '.jpg', '3', '-1.jpg', '100.jpg'])(
    'makes nothing of %s',
    (name) => {
      expect(squareOf(name)).toBeNull();
    },
  );
});

describe('photoPath', () => {
  it('says whose it is, which board and which square', () => {
    expect(photoPath(ME, BOARD, 12)).toBe(`${FOLDER}/12.jpg`);
  });
});

describe("a board's photos in the account", () => {
  it('lists the squares that have one, each with a link and a name for the cache', async () => {
    const { client, from, bucket } = fakeStorage({
      [`${FOLDER}/3.jpg`]: '2027-01-02T03:04:05Z',
      [`${FOLDER}/24.jpg`]: '2027-02-02T03:04:05Z',
      [`${FOLDER}/notes.txt`]: '2027-02-02T03:04:05Z',
      [`${ME}/another-board/5.jpg`]: '2027-02-02T03:04:05Z',
    });
    const kept = await photoStore(client, ME, BOARD).kept();

    expect(from).toHaveBeenCalledWith(PHOTO_BUCKET);
    expect(bucket.list).toHaveBeenCalledWith(FOLDER, { limit: 100 });
    expect(bucket.createSignedUrls).toHaveBeenCalledWith(
      [`${FOLDER}/3.jpg`, `${FOLDER}/24.jpg`],
      LINK_SECONDS,
    );
    expect(kept).toEqual({
      3: {
        uri: `https://files.test/${FOLDER}/3.jpg?good-for=${LINK_SECONDS}`,
        cacheKey: `${FOLDER}/3.jpg@2027-01-02T03:04:05Z`,
      },
      24: {
        uri: `https://files.test/${FOLDER}/24.jpg?good-for=${LINK_SECONDS}`,
        cacheKey: `${FOLDER}/24.jpg@2027-02-02T03:04:05Z`,
      },
    });
  });

  it('gives a replaced photo a new name for the cache', async () => {
    const { client, held } = fakeStorage({ [`${FOLDER}/3.jpg`]: 'monday' });
    const store = photoStore(client, ME, BOARD);
    const before = (await store.kept())[3].cacheKey;
    held.set(`${FOLDER}/3.jpg`, 'tuesday');
    expect((await store.kept())[3].cacheKey).not.toBe(before);
  });

  it('asks for no links when there are no photos', async () => {
    const { client, bucket } = fakeStorage();
    expect(await photoStore(client, ME, BOARD).kept()).toBe(NONE_KEPT);
    expect(bucket.createSignedUrls).not.toHaveBeenCalled();
  });

  it('leaves out a photo the server made no link for', async () => {
    const { client, bucket } = fakeStorage({
      [`${FOLDER}/3.jpg`]: 'a',
      [`${FOLDER}/4.jpg`]: 'b',
    });
    bucket.createSignedUrls.mockResolvedValueOnce({
      data: [
        { path: `${FOLDER}/3.jpg`, signedUrl: '', error: 'Either the object does not exist' },
        { path: `${FOLDER}/4.jpg`, signedUrl: 'https://files.test/four', error: null },
      ] as never,
      error: null,
    });
    expect(Object.keys(await photoStore(client, ME, BOARD).kept())).toEqual(['4']);
  });

  it('throws when the list or the links cannot be had', async () => {
    const noList = fakeStorage({}, { list: { message: 'offline' } });
    await expect(photoStore(noList.client, ME, BOARD).kept()).rejects.toEqual({
      message: 'offline',
    });
    const noLinks = fakeStorage({ [`${FOLDER}/3.jpg`]: 'a' }, { links: { message: 'no links' } });
    await expect(photoStore(noLinks.client, ME, BOARD).kept()).rejects.toEqual({
      message: 'no links',
    });
  });

  it("sends a photo as a JPEG under its square's name, in place of any there", async () => {
    const { client, bucket, held } = fakeStorage();
    const bytes = new ArrayBuffer(8);
    const read = jest.fn(async () => bytes);
    await photoStore(client, ME, BOARD, read).send(3, {
      uri: 'file:///kite.jpg',
      width: 1600,
      height: 1200,
    });

    expect(read).toHaveBeenCalledWith('file:///kite.jpg');
    expect(bucket.upload).toHaveBeenCalledWith(`${FOLDER}/3.jpg`, bytes, {
      contentType: 'image/jpeg',
      upsert: true,
    });
    expect(held.has(`${FOLDER}/3.jpg`)).toBe(true);
  });

  it('throws when a photo cannot be read or sent', async () => {
    const photo = { uri: 'file:///kite.jpg', width: 1, height: 1 };
    const { client, bucket } = fakeStorage();
    const gone = jest.fn(async () => {
      throw new Error('No such file');
    });
    await expect(photoStore(client, ME, BOARD, gone).send(3, photo)).rejects.toThrow(
      'No such file',
    );
    expect(bucket.upload).not.toHaveBeenCalled();

    const refused = fakeStorage({}, { upload: { message: 'too big' } });
    const read = async () => new ArrayBuffer(1);
    await expect(photoStore(refused.client, ME, BOARD, read).send(3, photo)).rejects.toEqual({
      message: 'too big',
    });
  });

  it("reads the phone's file itself when not told how", async () => {
    const bytes = new ArrayBuffer(4);
    const fetched = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue({ arrayBuffer: async () => bytes } as Response);
    const { client, bucket } = fakeStorage();
    await photoStore(client, ME, BOARD).send(0, { uri: 'file:///a.jpg', width: 1, height: 1 });
    expect(fetched).toHaveBeenCalledWith('file:///a.jpg');
    expect(bucket.upload.mock.calls[0][1]).toBe(bytes);
    fetched.mockRestore();
  });

  it("removes a square's photo, and throws when it cannot", async () => {
    const { client, held } = fakeStorage({ [`${FOLDER}/3.jpg`]: 'a', [`${FOLDER}/4.jpg`]: 'b' });
    await photoStore(client, ME, BOARD).remove(3);
    expect([...held.keys()]).toEqual([`${FOLDER}/4.jpg`]);

    const refused = fakeStorage({}, { remove: { message: 'no' } });
    await expect(photoStore(refused.client, ME, BOARD).remove(3)).rejects.toEqual({
      message: 'no',
    });
  });
});

describe('openPhotoStore', () => {
  /** A client whose boards table answers one question: my board for a year. */
  function withBoard(answer: { data: { id: string } | null; error: Failure }) {
    const storage = fakeStorage({ [`${FOLDER}/3.jpg`]: 'a' });
    const asked: [string, unknown][] = [];
    type Query = {
      select: () => Query;
      eq: (column: string, value: unknown) => Query;
      maybeSingle: () => Promise<typeof answer>;
    };
    const query: Query = {
      select: () => query,
      eq: (column, value) => {
        asked.push([column, value]);
        return query;
      },
      maybeSingle: async () => answer,
    };
    const table = jest.fn((_name: string) => query);
    const client = { from: table, storage: storage.client.storage } as unknown as SupabaseClient;
    return { client, table, asked };
  }

  it('finds my own board for the year and opens its photos', async () => {
    const { client, table, asked } = withBoard({ data: { id: BOARD }, error: null });
    const store = await openPhotoStore(client, ME, 2027);
    expect(table).toHaveBeenCalledWith('boards');
    expect(asked).toEqual([
      ['owner_id', ME],
      ['year', 2027],
    ]);
    expect(Object.keys(await store!.kept())).toEqual(['3']);
  });

  it('is nothing when the account has no board yet', async () => {
    const { client } = withBoard({ data: null, error: null });
    expect(await openPhotoStore(client, ME, 2027)).toBeNull();
  });

  it('throws when the board cannot be looked up', async () => {
    const { client } = withBoard({ data: null, error: { message: 'offline' } });
    await expect(openPhotoStore(client, ME, 2027)).rejects.toEqual({ message: 'offline' });
  });
});

describe('removeAllPhotos', () => {
  it("removes every photo on every board of mine, and nobody else's", async () => {
    const { client, held } = fakeStorage({
      [`${FOLDER}/3.jpg`]: 'a',
      [`${FOLDER}/4.jpg`]: 'b',
      [`${ME}/older-board/0.jpg`]: 'c',
      [`someone-else/${BOARD}/3.jpg`]: 'd',
    });
    await removeAllPhotos(client, ME);
    expect([...held.keys()]).toEqual([`someone-else/${BOARD}/3.jpg`]);
  });

  it('does nothing, quietly, when there are none', async () => {
    const { client, bucket } = fakeStorage();
    await removeAllPhotos(client, ME);
    expect(bucket.remove).not.toHaveBeenCalled();
  });

  it('throws when the photos cannot be listed', async () => {
    const { client } = fakeStorage({ [`${FOLDER}/3.jpg`]: 'a' }, { list: { message: 'offline' } });
    await expect(removeAllPhotos(client, ME)).rejects.toEqual({ message: 'offline' });
  });

  it("throws when a board's photos cannot be listed", async () => {
    const { client, bucket } = fakeStorage({ [`${FOLDER}/3.jpg`]: 'a' });
    bucket.list
      .mockResolvedValueOnce({ data: [{ name: BOARD }], error: null })
      .mockResolvedValueOnce({ data: null, error: { message: 'offline' } } as never);
    await expect(removeAllPhotos(client, ME)).rejects.toEqual({ message: 'offline' });
  });

  it('throws when a photo cannot be removed', async () => {
    const { client, held } = fakeStorage(
      { [`${FOLDER}/3.jpg`]: 'a' },
      { remove: { message: 'no' } },
    );
    await expect(removeAllPhotos(client, ME)).rejects.toEqual({ message: 'no' });
    expect(held.size).toBe(1);
  });
});
