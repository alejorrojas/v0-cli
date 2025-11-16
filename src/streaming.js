import * as jsondiffpatch from 'jsondiffpatch';

import { extractMessageText } from './messages.js';

const jdf = jsondiffpatch.create({});
const DEFAULT_API_URL = 'https://api.v0.dev/v1';

function patchContent(original, delta) {
  const clone = jdf.clone(original);
  if (!delta) {
    return clone;
  }

  if (
    Array.isArray(delta) &&
    delta.length >= 3 &&
    delta[1] === 9 &&
    delta[2] === 9 &&
    Array.isArray(delta[0]) &&
    delta[0].length > 0
  ) {
    const indexes = delta[0].slice(0, -1);
    const value = delta[0][delta[0].length - 1];
    let ref = clone;
    for (const index of indexes) {
      if (!ref || typeof ref !== 'object') {
        ref = undefined;
        break;
      }

      if (typeof ref[index] === 'string' && typeof value === 'string') {
        ref[index] += value;
        return clone;
      }

      ref = ref[index];
    }
  }

  try {
    jdf.patch(clone, delta);
  } catch {
    return clone;
  }
  return clone;
}

function getBaseUrl() {
  return process.env.V0_API_URL || DEFAULT_API_URL;
}

function sanitizeBody(payload) {
  return Object.fromEntries(
    Object.entries(payload).filter(
      ([, value]) => value !== undefined && value !== null,
    ),
  );
}

async function streamRequest({
  apiKey,
  endpoint,
  body,
  onPhaseChange,
  onText,
}) {
  const url = `${getBaseUrl()}${endpoint}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify({
      ...sanitizeBody(body),
      responseMode: 'experimental_stream',
    }),
  });

  if (!response.ok || !response.body) {
    const detail = await response.text().catch(() => response.statusText);
    throw new Error(
      `Streaming request failed (${response.status}): ${detail || 'Unknown'}`,
    );
  }

  onPhaseChange?.('thinking');

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let content = [];
  let chatData = null;
  let messageId;
  let capturedText = '';
  let firstDelta = false;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) continue;

        let jsonData;
        if (line.startsWith('data:')) {
          jsonData = line.slice(5).trim();
          if (!jsonData) continue;
          if (jsonData === '[DONE]') {
            onPhaseChange?.('complete');
            return { chatData, content, text: capturedText, messageId };
          }
        } else if (line.startsWith(':')) {
          continue;
        } else {
          jsonData = line;
        }

        let parsed;
        try {
          parsed = JSON.parse(jsonData);
        } catch {
          continue;
        }

        if (parsed.type === 'connected') {
          continue;
        }

        if (parsed.type === 'done') {
          onPhaseChange?.('complete');
          return { chatData, content, text: capturedText, messageId };
        }

        if (parsed.type === 'error') {
          throw new Error(parsed.message || 'Streaming error');
        }

        if (parsed.chatId && !chatData?.id) {
          chatData = { ...(chatData ?? {}), id: parsed.chatId };
        }

        if (parsed.object && typeof parsed.object === 'string') {
          if (parsed.object === 'chat') {
            chatData = parsed;
            if (parsed.messages?.length) {
              const last = parsed.messages[parsed.messages.length - 1];
              if (last?.id) {
                messageId = last.id;
              }
            }
            continue;
          }
          if (parsed.object.startsWith('chat.')) {
            if (!chatData) {
              chatData = {};
            }
            if (!chatData.id && parsed.chatId) {
              chatData.id = parsed.chatId;
            }
          }
        }

        if (parsed.messageId && !messageId) {
          messageId = parsed.messageId;
        }

        if (parsed.delta) {
          if (!firstDelta) {
            firstDelta = true;
            onPhaseChange?.('building');
          }

          content = patchContent(content, parsed.delta);
          const nextText = extractMessageText(content) ?? '';

          if (!capturedText) {
            capturedText = nextText;
            if (nextText) {
              onText?.(nextText);
            }
          } else if (nextText.startsWith(capturedText)) {
            const addition = nextText.slice(capturedText.length);
            if (addition) {
              capturedText = nextText;
              onText?.(addition);
            }
          } else {
            capturedText = nextText;
            if (nextText) {
              onText?.(nextText);
            }
          }
        }
      }
    }
  } finally {
    reader.releaseLock();
  }

  onPhaseChange?.('complete');
  return { chatData, content, text: capturedText, messageId };
}

export function streamChatCreate(params) {
  return streamRequest({
    apiKey: params.apiKey,
    endpoint: '/chats',
    body: {
      message: params.message,
      attachments: params.attachments,
      projectId: params.projectId,
      chatPrivacy: params.chatPrivacy,
      designSystemId: params.designSystemId,
      modelConfiguration: params.modelConfiguration,
    },
    onPhaseChange: params.onPhaseChange,
    onText: params.onText,
  });
}

export function streamChatMessage(params) {
  return streamRequest({
    apiKey: params.apiKey,
    endpoint: `/chats/${params.chatId}/messages`,
    body: {
      message: params.message,
      attachments: params.attachments,
      modelConfiguration: params.modelConfiguration,
    },
    onPhaseChange: params.onPhaseChange,
    onText: params.onText,
  });
}
