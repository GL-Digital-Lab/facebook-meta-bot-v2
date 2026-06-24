import crypto from 'node:crypto';
import { config } from '../config/env.js';

const ALGO = 'aes-256-gcm';

// Fail-closed : on refuse de chiffrer/dechiffrer sans cle valable, plutot que
// de stocker des secrets en clair.
function key() {
  const k = config.security.encryptionKey;
  if (!k || k === 'change-me') {
    throw new Error('ENCRYPTION_KEY manquant — refus de manipuler des secrets');
  }
  if (/^[0-9a-fA-F]{64}$/.test(k)) return Buffer.from(k, 'hex');
  return crypto.createHash('sha256').update(k).digest();
}

export function isVaultReady() {
  try {
    key();
    return true;
  } catch {
    return false;
  }
}

// Format stocke : ivBase64:authTagBase64:ciphertextBase64 (IV aleatoire/encryption)
export function encrypt(plaintext) {
  if (plaintext == null || plaintext === '') return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, key(), iv);
  const enc = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64')}:${tag.toString('base64')}:${enc.toString('base64')}`;
}

export function decrypt(payload) {
  if (!payload) return null;
  const [ivB64, tagB64, dataB64] = String(payload).split(':');
  if (!ivB64 || !tagB64 || !dataB64) return null;
  const decipher = crypto.createDecipheriv(ALGO, key(), Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  const dec = Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64')), decipher.final()]);
  return dec.toString('utf8');
}
