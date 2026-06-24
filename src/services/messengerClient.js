import axios from 'axios';
import { config } from '../config/env.js';

const RETRYABLE_STATUS = [429, 500, 502, 503, 504];

export async function sendMessengerMessage({ recipientPsid, text }) {
  const url = `https://graph.facebook.com/${config.metaGraphVersion}/me/messages`;

  try {
    const response = await axios.post(
      url,
      {
        recipient: { id: recipientPsid },
        messaging_type: 'RESPONSE',
        message: { text },
      },
      {
        params: { access_token: config.metaPageAccessToken },
        timeout: config.metaRequestTimeoutMs,
      },
    );

    return {
      success: true,
      raw: response.data,
      providerMessageId: response.data.message_id || null,
    };
  } catch (error) {
    return {
      success: false,
      retryable: RETRYABLE_STATUS.includes(error.response?.status),
      status: error.response?.status,
      raw: error.response?.data || { message: error.message },
    };
  }
}
