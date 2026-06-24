import pino from 'pino';
import { config } from './env.js';

const isDev = config.env !== 'production';

const options = {
  level: config.logLevel,
  base: { service: 'facebook-meta-bot' },
  redact: {
    paths: [
      'req.headers.authorization',
      '*.access_token',
      '*.page_access_token',
      '*.apiKey',
    ],
    censor: '[redacted]',
  },
};

if (isDev) {
  options.transport = {
    target: 'pino-pretty',
    options: { colorize: true, translateTime: 'SYS:standard' },
  };
}

export const logger = pino(options);

export function childLogger(bindings) {
  return logger.child(bindings);
}
