import { uuid } from '../utils/crypto.js';

export function withRequestId(req, res, next) {
  const incoming = req.get('x-request-id');
  req.requestId = incoming || uuid();
  res.setHeader('x-request-id', req.requestId);
  next();
}
