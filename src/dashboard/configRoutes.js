import express from 'express';
import { pagesRepo } from '../repositories/pagesRepo.js';
import { usersRepo } from '../repositories/usersRepo.js';
import { discoverInstagramId } from '../services/metaPagesClient.js';
import { isVaultReady } from '../security/vault.js';
import { logger } from '../config/logger.js';

export const configRouter = express.Router();

// ── Pages ───────────────────────────────────────────
configRouter.get('/pages', async (req, res) => {
  res.json({ vaultReady: isVaultReady(), pages: await pagesRepo.listPublic() });
});

configRouter.post('/pages', async (req, res) => {
  const b = req.body || {};
  if (!b.slug || !b.name) return res.status(400).json({ error: 'slug_et_name_requis' });
  if (b.pageAccessToken && !isVaultReady()) {
    return res.status(503).json({ error: 'vault_indisponible', message: 'ENCRYPTION_KEY non configure' });
  }

  try {
    let saved = await pagesRepo.upsert(b);

    // Auto-decouverte IG si un token vient d'etre fourni et qu'aucun IG n'est connu.
    if (b.pageAccessToken && saved.fbPageId && !saved.igId) {
      const igId = await discoverInstagramId(saved.fbPageId, b.pageAccessToken);
      if (igId) {
        await pagesRepo.setIgId(saved.id, igId);
        saved = await pagesRepo.getPublic(saved.id);
      }
    }
    return res.json({ page: saved });
  } catch (err) {
    logger.error({ err }, 'Echec upsert page');
    return res.status(500).json({ error: 'page_save_error', message: err.message });
  }
});

configRouter.delete('/pages/:id', async (req, res) => {
  await pagesRepo.remove(req.params.id);
  res.json({ ok: true });
});

// ── Utilisateurs ────────────────────────────────────
configRouter.get('/users', async (req, res) => {
  res.json({ users: await usersRepo.listPublic() });
});

configRouter.post('/users', async (req, res) => {
  const { email, password, role } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'email_password_requis' });
  if (String(password).length < 10) return res.status(400).json({ error: 'mot_de_passe_trop_court' });

  const existing = await usersRepo.findByEmail(email);
  if (existing) return res.status(409).json({ error: 'email_deja_utilise' });

  const user = await usersRepo.create({ email, password, role: role || 'admin' });
  res.json({ user });
});

configRouter.delete('/users/:id', async (req, res) => {
  if (req.user && req.user.sub === req.params.id) {
    return res.status(400).json({ error: 'suppression_de_soi_interdite' });
  }
  await usersRepo.remove(req.params.id);
  return res.json({ ok: true });
});
