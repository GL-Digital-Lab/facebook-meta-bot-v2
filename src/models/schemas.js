export function isNonEmptyString(v) {
  return typeof v === 'string' && v.trim().length > 0;
}

export function validateNormalizedEvent(event) {
  const errors = [];
  if (!event) return ['event is null'];
  if (!isNonEmptyString(event.channel)) errors.push('channel');
  if (!isNonEmptyString(event.eventType)) errors.push('eventType');
  if (!isNonEmptyString(event.pageId)) errors.push('pageId');
  if (!isNonEmptyString(event.sourceObjectId)) errors.push('sourceObjectId');
  return errors;
}

export const CHANNELS = Object.freeze({
  MESSENGER: 'messenger',
  FACEBOOK_COMMENT: 'facebook_comment',
});
