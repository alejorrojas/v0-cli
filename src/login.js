import prompts from 'prompts';
import chalk from 'chalk';

import { setApiKey } from './config.js';

export async function runLoginCommand() {
  const { apiKey } = await prompts({
    type: 'password',
    name: 'apiKey',
    message: 'Enter your v0 API key',
    validate: (value) =>
      value && value.trim().length > 0
        ? true
        : 'API key is required to use the CLI',
  });

  if (!apiKey) {
    console.log(chalk.yellow('Login cancelled.'));
    return;
  }

  await setApiKey(apiKey.trim());
  console.log(
    chalk.green(
      'API key saved. You can now use `v0-cli chat`, `v0-cli link`, and `v0-cli deploy`.',
    ),
  );
}
