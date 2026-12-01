import type { SupabaseClient } from '@supabase/supabase-js';

import { resetApp } from '@/reset';

import { deleteAccount } from './delete-account';

jest.mock('@/reset', () => ({ resetApp: jest.fn() }));

const reset = jest.mocked(resetApp);

type Failure = { code: string; message: string } | Error | null;
type Answer = { data: unknown; error: unknown } | Error;

/**
 * Just enough of the Supabase client: the server function that also tells
 * Apple, and the database function it falls back to.
 */
function fakeClient({
  viaFunction = { data: { deleted: true, revoked: true }, error: null } as Answer,
  directly = null as Failure,
} = {}) {
  const invoke = jest.fn(async () => {
    if (viaFunction instanceof Error) throw viaFunction;
    return viaFunction;
  });
  const rpc = jest.fn(async () => {
    if (directly instanceof Error) throw directly;
    return { data: null, error: directly };
  });
  return { client: { functions: { invoke }, rpc } as unknown as SupabaseClient, invoke, rpc };
}

const notThere = { data: null, error: new Error('Function not found') };

beforeEach(() => {
  jest.clearAllMocks();
  reset.mockResolvedValue();
});

describe('deleteAccount', () => {
  it('gives the server Apple’s code, then clears the phone', async () => {
    const { client, invoke, rpc } = fakeClient();
    await deleteAccount(client, 'apple-code');
    expect(invoke).toHaveBeenCalledWith('delete-account', {
      body: { authorizationCode: 'apple-code' },
    });
    expect(rpc).not.toHaveBeenCalled();
    expect(reset).toHaveBeenCalledWith(client);
    expect(invoke.mock.invocationCallOrder[0]).toBeLessThan(reset.mock.invocationCallOrder[0]);
  });

  it('asks the same function without a code when there is none', async () => {
    const { client, invoke } = fakeClient();
    await deleteAccount(client);
    expect(invoke).toHaveBeenCalledWith('delete-account', { body: {} });
    expect(reset).toHaveBeenCalledWith(client);
  });

  it('tells the server why there is no code, when it knows', async () => {
    const { client, invoke } = fakeClient();
    await deleteAccount(client, null, 'ERR_REQUEST_UNKNOWN');
    expect(invoke).toHaveBeenCalledWith('delete-account', {
      body: { noCodeBecause: 'ERR_REQUEST_UNKNOWN' },
    });
  });

  it.each([
    ['is not there', notThere],
    ['cannot be reached', new Error('Network request failed')],
    ['did not delete', { data: { error: 'delete_failed' }, error: null }],
    ['answers with nothing', { data: null, error: null }],
  ] as [string, Answer][])('deletes directly when the function %s', async (_why, viaFunction) => {
    const { client, rpc } = fakeClient({ viaFunction });
    await deleteAccount(client, 'apple-code');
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
});
