import crypto from 'node:crypto';

// scrypt + sel aleatoire par utilisateur. Comparaison a temps constant.
export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(String(password), salt, 64);
  return `scrypt$${salt.toString('base64')}$${derived.toString('base64')}`;
}

export function verifyPassword(password, stored) {
  if (!stored) return false;
  const [scheme, saltB64, hashB64] = String(stored).split('$');
  if (scheme !== 'scrypt' || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, 'base64');
  const derived = crypto.scryptSync(String(password), Buffer.from(saltB64, 'base64'), expected.length);
  return expected.length === derived.length && crypto.timingSafeEqual(expected, derived);
}
