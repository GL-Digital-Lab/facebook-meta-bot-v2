import { config } from '../config/env.js';
import { facebookCommentClient } from './facebookCommentClient.js';
import { isWithinHours } from '../utils/time.js';

const SPAM_TERMS = ['free money', 'crypto scam', 'gagnez de l argent'];

export async function evaluatePolicies(event, conversation) {
  if (!config.autoReplyEnabled) {
    return deny('auto_reply_disabled');
  }

  if (conversation.humanTakeoverActive) {
    return deny('human_takeover');
  }

  if (!event.pageId || (config.metaPageId && event.pageId !== config.metaPageId)) {
    return deny('unexpected_page');
  }

  if (!event.text && (!event.attachments || event.attachments.length === 0)) {
    return deny('empty_payload');
  }

  if (event.isEcho) {
    return deny('self_event');
  }

  if (looksLikeSpam(event)) {
    return deny('spam_like');
  }

  if (event.channel === 'messenger') {
    if (!isWithinHours(conversation.lastUserInboundAt || event.eventTime, config.messengerWindowHours)) {
      return deny('outside_messenger_window');
    }
  }

  if (event.channel === 'facebook_comment') {
    const topLevel = await isTopLevelComment(event.sourceObjectId);
    if (!topLevel) {
      return deny('nested_comment_not_supported');
    }
  }

  return { allowAutoReply: true };
}

function deny(reason) {
  return { allowAutoReply: false, reason };
}

function looksLikeSpam(event) {
  const text = (event.text || '').toLowerCase();
  return SPAM_TERMS.some((term) => text.includes(term));
}

async function isTopLevelComment(commentId) {
  try {
    const comment = await facebookCommentClient.fetchComment(commentId, ['id', 'parent']);
    return !comment.parent;
  } catch {
    return false;
  }
}
