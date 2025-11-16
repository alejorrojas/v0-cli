import chalk from 'chalk';

import { createV0Client } from './client.js';
import { getLastChatId, requireApiKey } from './config.js';

export async function runDeployCommand(options = {}) {
  const apiKey = await requireApiKey();
  const client = createV0Client(apiKey);

  let chatId = options.chat;
  if (!chatId) {
    chatId = await getLastChatId();
  }

  if (!chatId) {
    throw new Error(
      'No chat specified. Pass --chat <id> or start a conversation with `v0-cli chat`.',
    );
  }

  const chat = await client.chats.getById({ chatId });

  if (!chat.projectId) {
    throw new Error(
      'This chat is not associated with a project yet. Assign it in the v0 UI or create the chat inside a project.',
    );
  }

  const project = await client.projects.getById({ projectId: chat.projectId });

  if (!project?.vercelProjectId) {
    throw new Error(
      'The selected project is not linked to Vercel yet. Run `v0-cli link` first, then try deploying again.',
    );
  }

  const versionId = options.version || chat.latestVersion?.id;
  if (!versionId) {
    throw new Error(
      'No generated version found. Ask v0 to produce a version in the chat before deploying.',
    );
  }

  const deployment = await client.deployments.create({
    projectId: project.id,
    chatId,
    versionId,
  });

  console.log(chalk.green('Deployment created!'));
  console.log(chalk.gray(`Deployment ID: ${deployment.id}`));
  console.log(`Inspector: ${chalk.cyan(deployment.inspectorUrl)}`);
  console.log(`Web URL: ${chalk.cyan(deployment.webUrl)}`);
}
