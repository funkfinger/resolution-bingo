// Signing in to the App Store Connect API without ever reading the key file:
// openssl is given its path and hands back a signature. Pure but for `sign`.

const base64url = (binary: string) =>
  btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** openssl's signature (DER: two numbers of up to 33 bytes) as the 64 bytes a token wants. */
export function rawSignature(der: Uint8Array): Uint8Array {
  const out = new Uint8Array(64);
  let at = 2;
  for (const end of [32, 64]) {
    const length = der[at + 1];
    const number = der.subarray(at + 2, at + 2 + length);
    const bytes = number.length > 32 ? number.subarray(number.length - 32) : number;
    out.set(bytes, end - bytes.length);
    at += 2 + length;
  }
  return out;
}

/** A token for App Store Connect, good for five minutes. `now` is in milliseconds. */
export function token(
  { keyId, issuerId }: { keyId: string; issuerId: string },
  now: number,
  sign: (message: string) => Uint8Array,
): string {
  const seconds = Math.floor(now / 1000);
  const message = [
    { alg: 'ES256', kid: keyId, typ: 'JWT' },
    // A few seconds back, in case this clock is ahead of Apple's.
    { iss: issuerId, iat: seconds - 10, exp: seconds + 300, aud: 'appstoreconnect-v1' },
  ]
    .map((part) => base64url(JSON.stringify(part)))
    .join('.');
  return `${message}.${base64url(String.fromCharCode(...rawSignature(sign(message))))}`;
}
