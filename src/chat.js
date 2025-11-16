import prompts from 'prompts';
import chalk from 'chalk';

import { createV0Client } from './client.js';
import {
  getLastChatId,
  requireApiKey,
  setLastChatId,
} from './config.js';
import { extractMessageText } from './messages.js';
import { streamChatCreate, streamChatMessage } from './streaming.js';

function sortMessages(messages = []) {
  return [...messages].sort(
    (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
  );
}

async function displayNewMessages(client, chatId, seenMessageIds) {
  const response = await client.chats.findMessages({
    chatId,
    limit: '50',
  });
  const ordered = sortMessages(response?.data ?? []);

  let printed = 0;
  for (const message of ordered) {
    if (seenMessageIds.has(message.id)) continue;
    seenMessageIds.add(message.id);

    const text = extractMessageText(message.content);
    const label = message.role === 'assistant' ? 'v0' : 'you';
    const color = message.role === 'assistant' ? chalk.green : chalk.blue;
    const body = text || chalk.dim('[non-text content]');

    console.log(color(`${label}: ${body}`));
    printed += 1;
  }

  return printed;
}

export async function runChatCommand(options = {}) {
  const apiKey = await requireApiKey();
  const client = createV0Client(apiKey);

  let chatId =
    options.chat ||
    (options.resume ? await getLastChatId() : undefined) ||
    undefined;

  const seenMessageIds = new Set();

  if (chatId) {
    console.log(chalk.cyan(`Continuing chat ${chatId}`));
    await setLastChatId(chatId);
    await displayNewMessages(client, chatId, seenMessageIds);
  } else {
    const { firstMessage } = await prompts({
      type: 'text',
      name: 'firstMessage',
      message: 'What would you like v0 to build?',
      validate: (value) =>
        value && value.trim().length > 0
          ? true
          : 'Describe what you want v0 to do',
    });

    if (!firstMessage) {
      console.log(chalk.yellow('Chat cancelled.'));
      return;
    }

    console.log(chalk.blue(`you: ${firstMessage.trim()}`));
    const streamUi = createStreamUi();
    let result;
    try {
      result = await streamChatCreate({
        apiKey,
        message: firstMessage.trim(),
        projectId: options.project,
        onPhaseChange: (phase) => streamUi.handlePhase(phase),
        onText: (chunk) => streamUi.handleChunk(chunk),
      });
    } finally {
      streamUi.finish();
    }

    chatId = result.chatData?.id;
    if (!chatId) {
      throw new Error('Unable to determine chat ID from the streaming response.');
    }

    console.log(
      chalk.green(`Created chat ${chatId}. Ask follow-up questions below.`),
    );
    await setLastChatId(chatId);
    await syncSeenMessages(client, chatId, seenMessageIds);
  }

  console.log(
    chalk.gray(
      '\nEnter your next instruction (type /exit to finish the conversation).',
    ),
  );

  while (true) {
    const { userMessage } = await prompts({
      type: 'text',
      name: 'userMessage',
      message: chalk.cyan('you'),
    });

    if (!userMessage) {
      console.log(chalk.yellow('Exiting chat.'));
      break;
    }

    const trimmed = userMessage.trim();
    if (!trimmed) {
      continue;
    }

    if (trimmed === '/exit') {
      console.log(chalk.gray('Conversation ended.'));
      break;
    }

    console.log(chalk.blue(`you: ${trimmed}`));

    const streamUi = createStreamUi();
    try {
      await streamChatMessage({
        apiKey,
        chatId,
        message: trimmed,
        onPhaseChange: (phase) => streamUi.handlePhase(phase),
        onText: (chunk) => streamUi.handleChunk(chunk),
      });
    } finally {
      streamUi.finish();
    }
    await syncSeenMessages(client, chatId, seenMessageIds);
  }
}

function createStreamUi() {
  let thinkingShown = false;
  let buildingShown = false;
  let labelPrinted = false;

  return {
    handlePhase(phase) {
      if (phase === 'thinking' && !thinkingShown) {
        console.log(chalk.yellow('Thinking...'));
        thinkingShown = true;
      } else if (phase === 'building' && !buildingShown) {
        console.log(chalk.yellow('Building...'));
        buildingShown = true;
      }
    },
    handleChunk(chunk) {
      if (!labelPrinted) {
        process.stdout.write(chalk.green('v0: '));
        labelPrinted = true;
      }
      process.stdout.write(chalk.green(chunk));
    },
    finish() {
      if (labelPrinted) {
        process.stdout.write('\n');
        labelPrinted = false;
      }
    },
  };
}

async function syncSeenMessages(client, chatId, seenMessageIds) {
  const response = await client.chats.findMessages({
    chatId,
    limit: '100',
  });
  response?.data?.forEach((message) => {
    seenMessageIds.add(message.id);
  });
}
