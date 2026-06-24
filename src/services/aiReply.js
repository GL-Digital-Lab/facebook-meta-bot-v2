import { config } from '../config/env.js';
import { outboundMessagesRepo } from '../repositories/outboundMessagesRepo.js';
import { inboundEventsRepo } from '../repositories/inboundEventsRepo.js';
import { complete, aiEnabled } from './aiProvider.js';

export async function buildAiContext(event, conversation) {
  const [history, profile, faq] = await Promise.all([
    loadRecentHistory(conversation.id, event.threadId, 20),
    loadBusinessProfile(event.pageId),
    searchFaq(event.text),
  ]);

  return {
    channel: event.channel,
    language: detectLanguage(event.text) || 'fr',
    userMessage: event.text,
    attachments: event.attachments || [],
    history,
    profile,
    faq,
    constraints: {
      messengerMaxChars: 600,
      commentMaxChars: 280,
      noHallucination: true,
      escalateOnUncertainty: true,
    },
  };
}

export async function generateAiReply(ctx) {
  if (aiEnabled()) {
    const system = buildSystemPrompt(ctx);
    const user = ctx.userMessage || '';
    const maxTokens = ctx.channel === 'facebook_comment' ? 180 : config.ai.maxTokens;
    const text = await complete({ system, user, maxTokens });
    if (text) {
      return { text, confidence: 0.8, source: 'ai' };
    }
  }
  return { text: defaultReply(ctx.channel), confidence: 0.4, source: 'fallback' };
}

export async function postProcessAiReply(aiDraft, event) {
  const maxChars = event.channel === 'facebook_comment' ? 280 : 600;
  let text = (aiDraft.text || '').trim().slice(0, maxChars);
  if (!text) text = defaultReply(event.channel);

  return {
    text,
    attempts: 0,
    metadata: { confidence: aiDraft.confidence ?? null, source: aiDraft.source || 'fallback' },
  };
}

function buildSystemPrompt(ctx) {
  const p = ctx.profile || {};
  return [
    `Tu es l'assistant officiel de la page "${p.pageName || 'notre page'}".`,
    `Reponds en ${ctx.language}, de facon concise, polie et factuelle.`,
    `Canal: ${ctx.channel}. Limite stricte: ${ctx.channel === 'facebook_comment' ? 280 : 600} caracteres.`,
    `N'invente jamais d'information. En cas de doute, invite a contacter l'equipe.`,
  ].join(' ');
}

function defaultReply(channel) {
  return channel === 'facebook_comment'
    ? 'Merci pour votre commentaire, nous revenons vers vous rapidement.'
    : 'Merci pour votre message, notre equipe vous repond dans les plus brefs delais.';
}

async function loadRecentHistory(conversationId, threadId, limit) {
  const [outbound, inbound] = await Promise.all([
    outboundMessagesRepo.recentByConversation(conversationId, limit),
    inboundEventsRepo.recentByThread(threadId, limit),
  ]);
  return { outbound, inbound };
}

async function loadBusinessProfile(pageId) {
  return { pageId, pageName: process.env.PAGE_DISPLAY_NAME || '' };
}

async function searchFaq() {
  return [];
}

function detectLanguage(text) {
  if (!text) return 'fr';
  return /\b(the|you|please|hello|hi|thanks)\b/i.test(text) ? 'en' : 'fr';
}
