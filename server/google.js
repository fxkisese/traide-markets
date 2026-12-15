/**
 * Checks a "Sign in with Google" ID token (a JWT signed by Google), with Node's own crypto.
 * https://developers.google.com/identity/gsi/web/guides/verify-google-id-token
 *
 * A token is accepted only if: Google's current key signed it (RS256), it was issued by Google, it was
 * issued for this app (aud = GOOGLE_CLIENT_ID), it has not expired, and the email is verified.
 */
import { createPublicKey, createVerify } from 'node:crypto';

const CERTS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const ISSUERS = new Set(['accounts.google.com', 'https://accounts.google.com']);
const SKEW_S = 60; // allowed clock difference between Google and this server

let keys = { at: 0, ttl: 0, byKid: new Map() };

async function googleKey(kid, fetchImpl) {
  const fresh = Date.now() - keys.at < keys.ttl;
  if (!fresh || !keys.byKid.has(kid)) {
    // Google rotates keys every few days; Cache-Control says how long the current set is valid.
    const res = await fetchImpl(CERTS_URL);
    if (!res.ok) throw new Error(`Could not load Google's signing keys (${res.status}).`);
    const { keys: list = [] } = await res.json();
    const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') || '')?.[1]) || 3600;
    keys = { at: Date.now(), ttl: maxAge * 1000, byKid: new Map(list.map((k) => [k.kid, createPublicKey({ key: k, format: 'jwk' })])) };
  }
  return keys.byKid.get(kid) || null;
}

const part = (s) => JSON.parse(Buffer.from(s, 'base64url').toString('utf8'));

/**
 * Resolves to the token's claims ({ sub, email, name, picture, iat, ... }) or throws an Error whose
 * message is safe to show. `now` is in milliseconds (for tests).
 */
export async function verifyGoogleIdToken(token, { clientId, fetchImpl = fetch, now = Date.now() } = {}) {
  if (!clientId) throw new Error('Google sign-in is not set up on this server.');
  const bits = String(token || '').split('.');
  if (bits.length !== 3) throw new Error('Google sign-in failed: malformed token.');
  let header, claims;
  try { header = part(bits[0]); claims = part(bits[1]); } catch { throw new Error('Google sign-in failed: malformed token.'); }
  if (header.alg !== 'RS256' || !header.kid) throw new Error('Google sign-in failed: unexpected token type.');

  const key = await googleKey(header.kid, fetchImpl);
  if (!key) throw new Error('Google sign-in failed: unknown signing key.');
  const ok = createVerify('RSA-SHA256').update(`${bits[0]}.${bits[1]}`).verify(key, Buffer.from(bits[2], 'base64url'));
  if (!ok) throw new Error('Google sign-in failed: invalid signature.');

  const t = now / 1000;
  if (!ISSUERS.has(claims.iss)) throw new Error('Google sign-in failed: wrong issuer.');
  if (claims.aud !== clientId) throw new Error('Google sign-in failed: token was issued for another app.');
  if (!(claims.exp > t - SKEW_S)) throw new Error('Google sign-in expired. Try again.');
  if (claims.iat && claims.iat > t + SKEW_S) throw new Error('Google sign-in failed: token issued in the future.');
  if (!claims.sub) throw new Error('Google sign-in failed: no account ID.');
  if (!claims.email || !(claims.email_verified === true || claims.email_verified === 'true')) throw new Error('Your Google account email is not verified.');
  return claims;
}
