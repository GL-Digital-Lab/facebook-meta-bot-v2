import { usersRepo } from '../repositories/usersRepo.js';
import { pool } from '../repositories/db.js';
import { logger } from '../config/logger.js';

// Cree le premier compte admin. Le mot de passe est fourni par l'utilisateur
// via ADMIN_EMAIL / ADMIN_PASSWORD au moment de l'execution (jamais code en dur).
//   docker compose run --rm -e ADMIN_EMAIL=... -e ADMIN_PASSWORD=... dashboard \
//     node src/scripts/bootstrapAdmin.js
async function main() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    logger.error('ADMIN_EMAIL et ADMIN_PASSWORD sont requis');
    process.exit(1);
  }
  if (String(password).length < 10) {
    logger.error('ADMIN_PASSWORD trop court (10 caracteres minimum)');
    process.exit(1);
  }

  const existing = await usersRepo.findByEmail(email);
  if (existing) {
    logger.info({ email }, 'Un compte avec cet email existe deja — rien a faire');
    await pool.end();
    process.exit(0);
  }

  const user = await usersRepo.create({ email, password, role: 'admin' });
  logger.info({ email: user?.email, role: user?.role }, 'Compte admin cree');
  await pool.end();
  process.exit(0);
}

main().catch(async (err) => {
  logger.error({ err }, 'Echec bootstrap admin');
  try {
    await pool.end();
  } catch {
    /* noop */
  }
  process.exit(1);
});
