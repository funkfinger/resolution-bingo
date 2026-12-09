import type { SupabaseClient } from '@supabase/supabase-js';

import { loadDisplayName, saveDisplayName, tidyName } from './display-name';

function fakeClient({
  name = 'Ada' as string | null,
  loadError = null as Error | null,
  saveError = null as Error | null,
} = {}) {
  const maybeSingle = jest.fn(async () => ({
    data: name === null ? null : { display_name: name },
    error: loadError,
  }));
  const selectEq = jest.fn(() => ({ maybeSingle }));
  const select = jest.fn(() => ({ eq: selectEq }));
  const updateEq = jest.fn(async () => ({ error: saveError }));
  const update = jest.fn(() => ({ eq: updateEq }));
  const from = jest.fn(() => ({ select, update }));
  return {
    client: { from } as unknown as SupabaseClient,
    from,
    select,
    selectEq,
    update,
    updateEq,
  };
}

describe('tidyName', () => {
  it('takes spaces off the ends and squeezes the ones between', () => {
    expect(tidyName('  Ada   Lovelace \n')).toBe('Ada Lovelace');
  });

  it('keeps to forty characters, with no space left hanging', () => {
    expect(tidyName('a'.repeat(50))).toHaveLength(40);
    expect(tidyName(`${'a'.repeat(39)} bcd`)).toBe('a'.repeat(39));
  });

  it('is empty for nothing but spaces', () => {
    expect(tidyName('   ')).toBe('');
  });
});

describe('loadDisplayName', () => {
  it("reads the person's own name", async () => {
    const { client, from, select, selectEq } = fakeClient({ name: ' Ada ' });
    await expect(loadDisplayName(client, 'me')).resolves.toBe('Ada');
    expect(from).toHaveBeenCalledWith('profiles');
    expect(select).toHaveBeenCalledWith('display_name');
    expect(selectEq).toHaveBeenCalledWith('id', 'me');
  });

  it('is empty when there is no profile to read', async () => {
    const { client } = fakeClient({ name: null });
    await expect(loadDisplayName(client, 'me')).resolves.toBe('');
  });

  it('fails when the server does', async () => {
    const { client } = fakeClient({ loadError: new Error('offline') });
    await expect(loadDisplayName(client, 'me')).rejects.toThrow('offline');
  });
});

describe('saveDisplayName', () => {
  it('keeps the tidied name on the person’s own profile', async () => {
    const { client, update, updateEq } = fakeClient();
    await expect(saveDisplayName(client, 'me', '  Grace   Hopper ')).resolves.toBe('Grace Hopper');
    expect(update).toHaveBeenCalledWith({ display_name: 'Grace Hopper' });
    expect(updateEq).toHaveBeenCalledWith('id', 'me');
  });

  it('never sends an empty name', async () => {
    const { client, update } = fakeClient();
    await expect(saveDisplayName(client, 'me', '   ')).rejects.toThrow();
    expect(update).not.toHaveBeenCalled();
  });

  it('fails when the server does', async () => {
    const { client } = fakeClient({ saveError: new Error('offline') });
    await expect(saveDisplayName(client, 'me', 'Grace')).rejects.toThrow('offline');
  });
});
