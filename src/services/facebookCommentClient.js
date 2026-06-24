import axios from 'axios';
import { config } from '../config/env.js';

const RETRYABLE_STATUS = [429, 500, 502, 503, 504];

export const facebookCommentClient = {
  async reply({ commentId, text }) {
    const url = `https://graph.facebook.com/${config.metaGraphVersion}/${commentId}/comments`;
    const response = await axios.post(
      url,
      { message: text },
      {
        params: { access_token: config.metaPageAccessToken },
        timeout: config.metaRequestTimeoutMs,
      },
    );
    return response.data;
  },

  async fetchComment(commentId, fields = ['id']) {
    const url = `https://graph.facebook.com/${config.metaGraphVersion}/${commentId}`;
    const response = await axios.get(url, {
      params: {
        access_token: config.metaPageAccessToken,
        fields: fields.join(','),
      },
      timeout: config.metaRequestTimeoutMs,
    });
    return response.data;
  },
};

export async function replyToFacebookComment({ commentId, text }) {
  try {
    const data = await facebookCommentClient.reply({ commentId, text });
    return { success: true, raw: data, providerMessageId: data.id || null };
  } catch (error) {
    return {
      success: false,
      retryable: RETRYABLE_STATUS.includes(error.response?.status),
      status: error.response?.status,
      raw: error.response?.data || { message: error.message },
    };
  }
}
