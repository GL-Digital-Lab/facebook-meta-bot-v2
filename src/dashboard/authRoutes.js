import express from 'express';
import { usersRepo } from '../repositories/usersRepo.js';
import { verifyPassword } from '../security/password.js';
import { signToken } from '../security/token.js';
import { requireAuth } from '../middleware/auth.js';
import { logger } from '../config/logger.js';

export const authRouter = express.Router();

authRouter.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'email_password_requis' });

  try {
    const user = await usersRepo.findByEmail(email);
    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'identifiants_invalides' });
    }
    const token = signToken({ sub: user.id, email: user.email, role: user.role });
    return res.json({ token, user: { id: user.id, email: user.email, role: user.role } });
  } catch (err) {
    logger.error({ err }, 'Echec login');
    return res.status(500).json({ error: 'login_error' });
  }
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: { id: req.user.sub, email: req.user.email, role: req.user.role } });
});
