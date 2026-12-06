import type { SupabaseClient } from '@supabase/supabase-js';

import { removeAllPhotos } from '@/photo/photo-store';
import { resetApp } from '@/reset';

import { deleteAccount } from './delete-account';

jest.mock('@/reset', () => ({ resetApp: jest.fn() }));
jest.mock('@/photo/photo-store', () => ({ removeAllPhotos: jest.fn() }));

const reset = jest.mocked(resetApp);
const removePhotos = jest.mocked(removeAllPhotos);

const ME = '11111111-1111-4111-8111-111111111111';
type Session = { data: { session: { user: { id: string } } | null }; error: unknown };
const signedIn: Session = { data: { session: { user: { id: ME } } }, error: null };

type Failure = { code: string; message: string } | Error | null;
type Answer = { data: unknown; error: unknown } | Error;

/**
 * Just enough of the Supabase client: the server function that also tells
 * Apple, and the database function it falls back to.
 */
function fakeClient({
  viaFunction = { data: { deleted: true, revoked: true }, error: null } as Answer,
  directly = null as Failure,
  session = signedIn,
} = {}) {
  const getSession = jest.fn(async () => session);
  const invoke = jest.fn(async () => {
    if (viaFunction instanceof Error) throw viaFunction;
    return viaFunction;
  });
  const rpc = jest.fn(async () => {
    if (directly instanceof Error) throw directly;
    return { data: null, error: directly };
  });
  const client = { auth: { getSession }, functions: { invoke }, rpc } as unknown as SupabaseClient;
  return { client, invoke, rpc };
}

const notThere = { data: null, error: new Error('Function not found') };

beforeEach(() => {
  jest.clearAllMocks();
  reset.mockResolvedValue();
  removePhotos.mockResolvedValue();
});

describe('deleteAccount', () => {
  it('asks the server function, then clears the phone', async () => {
    const { client, invoke, rpc } = fakeClient();
    await deleteAccount(client);
    expect(invoke).toHaveBeenCalledWith('delete-account', { body: {} });
    expect(rpc).not.toHaveBeenCalled();
    expect(reset).toHaveBeenCalledWith(client);
    expect(invoke.mock.invocationCallOrder[0]).toBeLessThan(reset.mock.invocationCallOrder[0]);
  });

  it.each([
    ['is not there', notThere],
    ['cannot be reached', new Error('Network request failed')],
    ['did not delete', { data: { error: 'delete_failed' }, error: null }],
    ['answers with nothing', { data: null, error: null }],
  ] as [string, Answer][])('deletes directly when the function %s', async (_why, viaFunction) => {
    const { client, rpc } = fakeClient({ viaFunction });
    await deleteAccount(client);
    expect(rpc).toHaveBeenCalledWith('delete_my_account');
    expect(reset).toHaveBeenCalledWith(client);
    expect(rpc.mock.invocationCallOrder[0]).toBeLessThan(reset.mock.invocationCallOrder[0]);
  });

  it('clears nothing on the phone if the server says no both ways', async () => {
    const refused = { code: '28000', message: 'You need to be signed in' };
    const { client } = fakeClient({ viaFunction: notThere, directly: refused });
    await expect(deleteAccount(client)).rejects.toBe(refused);
    expect(reset).not.toHaveBeenCalled();
  });

  it('clears nothing on the phone if the server cannot be reached', async () => {
    const offline = new Error('Network request failed');
    const { client } = fakeClient({ viaFunction: offline, directly: offline });
    await expect(deleteAccount(client)).rejects.toThrow('Network request failed');
    expect(reset).not.toHaveBeenCalled();
  });

  it('takes the photos out of the account first, while still signed in', async () => {
    const { client, invoke } = fakeClient();
    await deleteAccount(client);
    expect(removePhotos).toHaveBeenCalledWith(client, ME);
    expect(removePhotos.mock.invocationCallOrder[0]).toBeLessThan(
      invoke.mock.invocationCallOrder[0],
    );
  });

  it('deletes nothing if the photos could not be removed', async () => {
    removePhotos.mockRejectedValue(new Error('Storage is down'));
    const { client, invoke, rpc } = fakeClient();
    await expect(deleteAccount(client)).rejects.toThrow('Storage is down');
    expect(invoke).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
    expect(reset).not.toHaveBeenCalled();
  });

  it('deletes nothing if nobody is signed in, or the phone cannot say who is', async () => {
    const nobody = fakeClient({ session: { data: { session: null }, error: null } });
    await expect(deleteAccount(nobody.client)).rejects.toThrow('Nobody is signed in');
    expect(nobody.invoke).not.toHaveBeenCalled();

    const unreadable = new Error('Could not read the session');
    const broken = fakeClient({ session: { data: { session: null }, error: unreadable } });
    await expect(deleteAccount(broken.client)).rejects.toBe(unreadable);
    expect(broken.invoke).not.toHaveBeenCalled();
    expect(removePhotos).not.toHaveBeenCalled();
    expect(reset).not.toHaveBeenCalled();
  });
});
