import Bull from 'bull';
import { config } from '../config/env.js';

const redisOpts = {
  host: config.redis.host,
  port: config.redis.port,
};
if (config.redis.password) redisOpts.password = config.redis.password;

export const queue = new Bull(config.queueName, {
  redis: redisOpts,
  defaultJobOptions: {
    removeOnComplete: 500,
    removeOnFail: 1000,
  },
});

export const JOBS = Object.freeze({
  INCOMING_RAW: 'meta.incoming.raw',
  OUTBOUND_RETRY: 'meta.outbound.retry',
  N8N_HOOK: 'meta.n8n.hook',
});
