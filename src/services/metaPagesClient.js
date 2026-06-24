import axios from 'axios';
import { config } from '../config/env.js';
import { logger } from '../config/logger.js';

// Auto-decouverte du compte Instagram lie a une page Facebook, des qu'un token
// est disponible. Best effort : renvoie null si non lie / non autorise.
export async function discoverInstagramId(fbPageId, token) {
  if (!fbPageId || !token) return null;
  try {
    const res = await axios.get(`https://graph.facebook.com/${config.metaGraphVersion}/${fbPageId}`, {
      params: { fields: 'instagram_business_account', access_token: token },
      timeout: 8000,
    });
    return res.data?.instagram_business_account?.id || null;
  } catch (err) {
    logger.warn({ fbPageId, msg: err.response?.data?.error?.message || err.message }, 'Decouverte IG echouee');
    return null;
  }
}
