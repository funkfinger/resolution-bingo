import { rawSignature, token } from './app-store-key';

// The app is typed without Node's names, so they are asked for here.
const { createSign, generateKeyPairSync, verify } = jest.requireActual('node:crypto');
const { Buffer } = jest.requireActual('node:buffer');

const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const sign = (message: string) => createSign('sha256').update(message).sign(privateKey);

describe('rawSignature', () => {
  it('drops the leading zero of a long number and pads a short one', () => {
    const long = [0, ...Array(32).fill(0xff)];
    const raw = rawSignature(Uint8Array.from([0x30, 38, 2, 33, ...long, 2, 1, 7]));
    expect(raw).toHaveLength(64);
    expect(raw[0]).toBe(0xff);
    expect(raw[31]).toBe(0xff);
    expect(raw[32]).toBe(0);
    expect(raw[63]).toBe(7);
  });
});

describe('token', () => {
  it('is signed so that Apple can check it, whatever length the numbers come out', () => {
    // Signatures differ each time; enough of them to meet the short and the long ones.
    for (let i = 0; i < 100; i++) {
      const made = token({ keyId: 'KEY', issuerId: 'ISSUER' }, 1_000_000, sign);
      const [head, body, signature] = made.split('.');
      const good = verify(
        'sha256',
        Buffer.from(`${head}.${body}`),
        { key: publicKey, dsaEncoding: 'ieee-p1363' },
        Buffer.from(signature, 'base64url'),
      );
      expect(good).toBe(true);
    }
  });

  it('names the key and the issuer, and lasts five minutes', () => {
    const [head, body] = token({ keyId: 'KEY', issuerId: 'ISSUER' }, 1_000_000, sign)
      .split('.')
      .slice(0, 2)
      .map((part) => JSON.parse(Buffer.from(part, 'base64url').toString()));
    expect(head).toEqual({ alg: 'ES256', kid: 'KEY', typ: 'JWT' });
    expect(body).toEqual({ iss: 'ISSUER', iat: 990, exp: 1300, aud: 'appstoreconnect-v1' });
  });
});
