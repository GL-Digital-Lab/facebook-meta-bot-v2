const list = (process.env.ALLOWED_PROXY_IPS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

export function ipAllowlist(req, res, next) {
  if (list.length === 0) return next();
  const ip = req.ip || req.socket?.remoteAddress || '';
  if (list.some((allowed) => ip.includes(allowed))) return next();
  return res.sendStatus(403);
}
