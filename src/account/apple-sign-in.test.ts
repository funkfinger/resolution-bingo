import type { SupabaseClient } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';

import { signInWithApple } from './apple-sign-in';

jest.mock('expo-apple-authentication', () => ({
  signInAsync: jest.fn(),
  AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
}));
jest.mock('expo-crypto', () => ({
  randomUUID: () => 'raw-nonce',
  digestStringAsync: async (_algorithm: string, value: string) => `sha256(${value})`,
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
}));

const signInAsync = jest.mocked(AppleAuthentication.signInAsync);

function fakeClient(signInError: Error | null = null, keepError: Error | null = null) {
  const invoke = jest.fn(async () => {
    if (keepError) throw keepError;
    return { data: { kept: true }, error: null };
  });
  const eq = jest.fn(async () => ({ error: null }));
  const update = jest.fn(() => ({ eq }));
  const from = jest.fn(() => ({ update }));
  const signInWithIdToken = jest.fn(async () => ({
    data: { user: signInError ? null : { id: 'me' } },
    error: signInError,
  }));
  return {
    client: {
      auth: { signInWithIdToken },
      from,
      functions: { invoke },
    } as unknown as SupabaseClient,
    signInWithIdToken,
    invoke,
    from,
    update,
    eq,
  };
}

function appleReturns(credential: Partial<AppleAuthentication.AppleAuthenticationCredential>) {
  signInAsync.mockResolvedValue(credential as AppleAuthentication.AppleAuthenticationCredential);
}

beforeEach(() => {
  signInAsync.mockReset();
});

describe('signInWithApple', () => {
  it('gives Apple the hashed nonce and Supabase the token with the original', async () => {
    appleReturns({ identityToken: 'apple-token', fullName: null });
    const fake = fakeClient();

    expect(await signInWithApple(fake.client)).toBe('signed-in');
    expect(signInAsync).toHaveBeenCalledWith({
      requestedScopes: [0],
      nonce: 'sha256(raw-nonce)',
    });
    expect(fake.signInWithIdToken).toHaveBeenCalledWith({
      provider: 'apple',
      token: 'apple-token',
      nonce: 'raw-nonce',
    });
    expect(fake.from).not.toHaveBeenCalled();
  });

  it('saves the name Apple shares on first sign-in, trimmed to fit', async () => {
    appleReturns({
      identityToken: 'apple-token',
      fullName: { givenName: 'Ada', familyName: 'L'.repeat(60) } as never,
    });
    const fake = fakeClient();
    await signInWithApple(fake.client);

    expect(fake.from).toHaveBeenCalledWith('profiles');
    expect(fake.update).toHaveBeenCalledWith({
      display_name: `Ada ${'L'.repeat(36)}`,
    });
    expect(fake.eq).toHaveBeenCalledWith('id', 'me');
  });

  it('uses whichever part of the name is there', async () => {
    appleReturns({
      identityToken: 't',
      fullName: { givenName: 'Ada', familyName: null } as never,
    });
    const fake = fakeClient();
    await signInWithApple(fake.client);
    expect(fake.update).toHaveBeenCalledWith({ display_name: 'Ada' });
  });

  it('is quietly cancelled when the sheet is closed', async () => {
    signInAsync.mockRejectedValue(
      Object.assign(new Error('canceled'), { code: 'ERR_REQUEST_CANCELED' }),
    );
    const fake = fakeClient();
    expect(await signInWithApple(fake.client)).toBe('cancelled');
    expect(fake.signInWithIdToken).not.toHaveBeenCalled();
  });

  it.each([[new Error('Apple is down')], ['a string'], [null]])(
    'passes on other Apple failures (%p)',
    async (failure) => {
      signInAsync.mockRejectedValue(failure);
      await expect(signInWithApple(fakeClient().client)).rejects.toBe(failure);
    },
  );

  it('fails when Apple gives no token', async () => {
    appleReturns({ identityToken: null });
    await expect(signInWithApple(fakeClient().client)).rejects.toThrow('no identity token');
  });

  it('fails when Supabase rejects the token', async () => {
    appleReturns({
      identityToken: 'apple-token',
      fullName: { givenName: 'Ada' } as never,
    });
    const fake = fakeClient(new Error('bad token'));
    await expect(signInWithApple(fake.client)).rejects.toThrow('bad token');
    expect(fake.from).not.toHaveBeenCalled();
  });

  it('hands Apple’s code to the server once signed in, so deleting can tell Apple later', async () => {
    appleReturns({ identityToken: 'apple-token', authorizationCode: 'code-1', fullName: null });
    const fake = fakeClient();
    expect(await signInWithApple(fake.client)).toBe('signed-in');
    expect(fake.invoke).toHaveBeenCalledWith('apple-token', {
      body: { authorizationCode: 'code-1' },
    });
    expect(fake.signInWithIdToken.mock.invocationCallOrder[0]).toBeLessThan(
      fake.invoke.mock.invocationCallOrder[0],
    );
  });

  it('asks the server for nothing when Apple gave no code', async () => {
    appleReturns({ identityToken: 'apple-token', authorizationCode: null, fullName: null });
    const fake = fakeClient();
    expect(await signInWithApple(fake.client)).toBe('signed-in');
    expect(fake.invoke).not.toHaveBeenCalled();
  });

  it('still signs in when the server cannot keep the code', async () => {
    appleReturns({ identityToken: 'apple-token', authorizationCode: 'code-1', fullName: null });
    const fake = fakeClient(null, new Error('Network request failed'));
    expect(await signInWithApple(fake.client)).toBe('signed-in');
  });

  it('does not hand over the code if the sign-in failed', async () => {
    appleReturns({ identityToken: 'apple-token', authorizationCode: 'code-1' });
    const fake = fakeClient(new Error('bad token'));
    await expect(signInWithApple(fake.client)).rejects.toThrow('bad token');
    expect(fake.invoke).not.toHaveBeenCalled();
  });
});
