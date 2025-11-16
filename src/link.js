import prompts from 'prompts';
import chalk from 'chalk';

import { createV0Client } from './client.js';
import { requireApiKey } from './config.js';

const MANUAL = '__manual__';

export async function runLinkCommand() {
  const apiKey = await requireApiKey();
  const client = createV0Client(apiKey);

  const projectId = await promptForProjectId(client);
  if (!projectId) {
    console.log(chalk.yellow('Link cancelled.'));
    return;
  }

  const defaultName = await suggestProjectName(client, projectId);

  const { vercelName } = await prompts({
    type: 'text',
    name: 'vercelName',
    message: 'Name for the new Vercel project',
    initial: defaultName,
    validate: (value) =>
      value && value.trim().length > 0
        ? true
        : 'Please provide a name for the Vercel project',
  });

  if (!vercelName) {
    console.log(chalk.yellow('Link cancelled.'));
    return;
  }

  const result = await client.integrations.vercel.projects.create({
    projectId,
    name: vercelName.trim(),
  });

  console.log(
    chalk.green(
      `Linked v0 project ${projectId} to Vercel project ${result.name} (${result.id}).`,
    ),
  );
  console.log(
    chalk.gray(
      'You can now deploy chats from this project with `v0-cli deploy`.',
    ),
  );
}

async function promptForProjectId(client) {
  const projects = await listProjects(client);
  if (projects.length === 0) {
    return askManualProjectId();
  }

  const choices = projects.map((project) => ({
    title: `${project.name ?? project.id}${
      project.vercelProjectId ? ' (already linked)' : ''
    }`,
    description: project.id,
    value: project.id,
    disabled: Boolean(project.vercelProjectId),
  }));

  choices.push({
    title: 'Enter project ID manually',
    value: MANUAL,
  });

  const { selection } = await prompts({
    type: 'select',
    name: 'selection',
    message: 'Choose the v0 project to link',
    choices,
  });

  if (!selection) {
    return undefined;
  }

  if (selection === MANUAL) {
    return askManualProjectId();
  }

  return selection;
}

async function askManualProjectId() {
  const { manualProjectId } = await prompts({
    type: 'text',
    name: 'manualProjectId',
    message: 'Enter the v0 project ID',
    validate: (value) =>
      value && value.trim().length > 0 ? true : 'Project ID is required',
  });
  return manualProjectId?.trim();
}

async function listProjects(client) {
  try {
    const response = await client.projects.find();
    return response?.data ?? [];
  } catch (error) {
    console.warn('Unable to list projects automatically:', error?.message);
    return [];
  }
}

async function suggestProjectName(client, projectId) {
  try {
    const project = await client.projects.getById({ projectId });
    if (project?.name) {
      return project.name.replace(/\s+/g, '-').toLowerCase();
    }
  } catch {
    // ignore lookup errors
  }
  return undefined;
}
