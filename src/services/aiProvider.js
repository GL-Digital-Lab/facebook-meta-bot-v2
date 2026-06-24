import axios from 'axios';
import { config } from '../config/env.js';
import { logger } from '../config/logger.js';

export function aiEnabled() {
  return (
    config.ai.provider !== 'none' &&
    Boolean(config.ai.apiKey) &&
    config.ai.apiKey !== 'change-me'
  );
}

export async function complete({ system, user, maxTokens }) {
  if (!aiEnabled()) return null;
  const provider = config.ai.provider;
  try {
    if (provider === 'deepseek') return await callOpenAICompatible({ system, user, maxTokens });
    if (provider === 'anthropic') return await callAnthropic({ system, user, maxTokens });
    logger.warn({ provider }, 'AI_PROVIDER inconnu — fallback');
    return null;
  } catch (err) {
    logger.warn({ err: err.message, provider }, 'Appel IA echoue — fallback reponse par defaut');
    return null;
  }
}

async function callOpenAICompatible({ system, user, maxTokens }) {
  const base = config.ai.baseUrl || 'https://api.deepseek.com';
  const res = await axios.post(
    `${base}/chat/completions`,
    {
      model: config.ai.model || 'deepseek-chat',
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      max_tokens: maxTokens || config.ai.maxTokens,
      temperature: 0.3,
    },
    {
      headers: {
        Authorization: `Bearer ${config.ai.apiKey}`,
        'Content-Type': 'application/json',
      },
      timeout: config.ai.timeoutMs,
    },
  );
  return res.data?.choices?.[0]?.message?.content?.trim() || null;
}

async function callAnthropic({ system, user, maxTokens }) {
  const base = config.ai.baseUrl || 'https://api.anthropic.com';
  const res = await axios.post(
    `${base}/v1/messages`,
    {
      model: config.ai.model || 'claude-sonnet-4-6',
      max_tokens: maxTokens || config.ai.maxTokens,
      system,
      messages: [{ role: 'user', content: user }],
    },
    {
      headers: {
        'x-api-key': config.ai.apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      timeout: config.ai.timeoutMs,
    },
  );
  return res.data?.content?.[0]?.text?.trim() || null;
}
