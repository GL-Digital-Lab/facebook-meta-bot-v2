import axios from 'axios';
import { config } from '../config/env.js';
import { logger } from '../config/logger.js';

export function whatsappEnabled() {
  const w = config.whatsapp;
  return (
    w.enabled &&
    Boolean(w.token) &&
    w.token !== 'change-me' &&
    Boolean(w.phoneNumberId) &&
    w.recipients.length > 0
  );
}

// Message initie par l'entreprise (hors fenetre 24h) => template approuve
// obligatoire. Le resume passe en parametre {{1}} du corps du template.
export function buildTemplatePayload(to, bodyParam) {
  return {
    messaging_product: 'whatsapp',
    to,
    type: 'template',
    template: {
      name: config.whatsapp.templateName,
      language: { code: config.whatsapp.templateLang },
      components: [
        { type: 'body', parameters: [{ type: 'text', text: bodyParam }] },
      ],
    },
  };
}

export async function sendReportSummary(bodyParam) {
  if (!whatsappEnabled()) {
    logger.warn('WhatsApp non configure — envoi du resume ignore');
    return { sent: 0, skipped: true, results: [] };
  }

  const url = `https://graph.facebook.com/${config.whatsapp.graphVersion}/${config.whatsapp.phoneNumberId}/messages`;
  const results = [];

  for (const to of config.whatsapp.recipients) {
    try {
      const res = await axios.post(url, buildTemplatePayload(to, bodyParam), {
        headers: {
          Authorization: `Bearer ${config.whatsapp.token}`,
          'Content-Type': 'application/json',
        },
        timeout: config.metaRequestTimeoutMs,
      });
      results.push({ to, ok: true, id: res.data?.messages?.[0]?.id || null });
    } catch (err) {
      const msg = err.response?.data?.error?.message || err.message;
      logger.error({ to, msg }, 'Echec envoi WhatsApp');
      results.push({ to, ok: false, error: msg });
    }
  }

  return { sent: results.filter((r) => r.ok).length, skipped: false, results };
}
