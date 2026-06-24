import { verifyToken } from '../security/token.js';

export function requireAuth(req, res, next) {
  const header = req.get('authorization') || '';
  const [scheme, tok] = header.split(' ');
  const token = scheme === 'Bearer' ? tok : null;
  const payload = token ? safeVerify(token) : null;
  if (!payload) return res.sendStatus(401);
  req.user = payload;
  return next();
}

function safeVerify(token) {
  try {
    return verifyToken(token);
  } catch {
    return null;
  }
}
