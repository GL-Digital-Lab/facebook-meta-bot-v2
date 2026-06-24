import { query } from './db.js';
import { uuid } from '../utils/crypto.js';
import { encrypt, decrypt } from '../security/vault.js';

// Vue "publique" : JAMAIS de token en clair vers le navigateur.
function publicRow(r) {
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    fbPageId: r.fb_page_id,
    fbUrl: r.fb_url,
    igId: r.ig_id,
    adAccountId: r.ad_account_id,
    hasToken: Boolean(r.page_access_token_enc),
    hasAppSecret: Boolean(r.app_secret_enc),
    tokenExpiresAt: r.token_expires_at,
    enabled: r.enabled,
    updatedAt: r.updated_at,
  };
}

function safeDecrypt(v) {
  try {
    return decrypt(v);
  } catch {
    return null;
  }
}

export const pagesRepo = {
  // Pour le board / l'API : agregats d'identite, sans secret.
  async listPublic() {
    const res = await query('SELECT * FROM pages ORDER BY name');
    return res.rows.map(publicRow);
  },

  async getPublic(id) {
    const res = await query('SELECT * FROM pages WHERE id = $1', [id]);
    return res.rows[0] ? publicRow(res.rows[0]) : null;
  },

  // Usage INTERNE uniquement (collecte insights) : tokens dechiffres.
  async listEnabledWithSecrets() {
    const res = await query('SELECT * FROM pages WHERE enabled = TRUE ORDER BY name');
    return res.rows.map((r) => ({
      ...publicRow(r),
      pageAccessToken: r.page_access_token_enc ? safeDecrypt(r.page_access_token_enc) : null,
      appSecret: r.app_secret_enc ? safeDecrypt(r.app_secret_enc) : null,
    }));
  },

  async findByFbPageId(fbPageId) {
    const res = await query('SELECT * FROM pages WHERE fb_page_id = $1', [fbPageId]);
    return res.rows[0] || null;
  },

  // Upsert : le token n'est recrypte QUE s'il est fourni (sinon on conserve
  // l'existant). Permet d'editer une page sans re-saisir le token.
  async upsert(input) {
    const existing = input.id
      ? (await query('SELECT * FROM pages WHERE id = $1', [input.id])).rows[0]
      : null;
    const id = existing?.id || uuid();

    const tokenEnc = input.pageAccessToken
      ? encrypt(input.pageAccessToken)
      : (existing?.page_access_token_enc ?? null);
    const appSecretEnc = input.appSecret
      ? encrypt(input.appSecret)
      : (existing?.app_secret_enc ?? null);

    const res = await query(
      `INSERT INTO pages
         (id, slug, name, fb_page_id, fb_url, ig_id, ad_account_id,
          page_access_token_enc, app_secret_enc, verify_token, token_expires_at, enabled)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       ON CONFLICT (id) DO UPDATE SET
         slug = EXCLUDED.slug, name = EXCLUDED.name, fb_page_id = EXCLUDED.fb_page_id,
         fb_url = EXCLUDED.fb_url, ig_id = EXCLUDED.ig_id, ad_account_id = EXCLUDED.ad_account_id,
         page_access_token_enc = EXCLUDED.page_access_token_enc,
         app_secret_enc = EXCLUDED.app_secret_enc, verify_token = EXCLUDED.verify_token,
         token_expires_at = EXCLUDED.token_expires_at, enabled = EXCLUDED.enabled,
         updated_at = NOW()
       RETURNING *`,
      [
        id,
        input.slug,
        input.name,
        input.fbPageId || null,
        input.fbUrl || null,
        input.igId || null,
        input.adAccountId || null,
        tokenEnc,
        appSecretEnc,
        input.verifyToken || null,
        input.tokenExpiresAt || null,
        input.enabled !== false,
      ],
    );
    return publicRow(res.rows[0]);
  },

  async setIgId(id, igId) {
    await query('UPDATE pages SET ig_id = $2, updated_at = NOW() WHERE id = $1', [id, igId]);
  },

  async remove(id) {
    await query('DELETE FROM pages WHERE id = $1', [id]);
  },
};
