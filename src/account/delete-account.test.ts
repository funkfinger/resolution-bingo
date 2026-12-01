import type { SupabaseClient } from '@supabase/supabase-js';

import { resetApp } from '@/reset';

import { deleteAccount } from './delete-account';

jest.mock('@/reset', () => ({ resetApp: jest.fn() }));

const reset = jest.mocked(resetApp);

/** Just enough of the Supabase client: the one server function this calls. */
function fakeClient(error: { code: string; message: string } | Error | null = null) {
  const rpc = jest.fn(async () => {
    if (error instanceof Error) throw error;
    return { data: null, error };
  });
  return { client: { rpc } as unknown as SupabaseClient, rpc };
}

beforeEach(() => {
  jest.clearAllMocks();
  reset.mockResolvedValue();
});

describe('deleteAccount', () => {
  it('asks the server to delete the account, then clears the phone', async () => {
    const { client, rpc } = fakeClient();
    await deleteAccount(client);
    expect(rpc).toHaveBeenCalledWith('delete_my_account');
    expect(reset).toHaveBeenCalledWith(client);
    expect(rpc.mock.invocationCallOrder[0]).toBeLessThan(reset.mock.invocationCallOrder[0]);
  });

  it('clears nothing on the phone if the server says no', async () => {
    const refused = { code: '28000', message: 'You need to be signed in' };
    const { client } = fakeClient(refused);
    await expect(deleteAccount(client)).rejects.toBe(refused);
    expect(reset).not.toHaveBeenCalled();
  });

  it('clears nothing on the phone if the server cannot be reached', async () => {
    const { client } = fakeClient(new Error('Network request failed'));
    await expect(deleteAccount(client)).rejects.toThrow('Network request failed');
    expect(reset).not.toHaveBeenCalled();
  });
});
