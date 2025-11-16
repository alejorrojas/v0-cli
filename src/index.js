import { Command } from 'commander';
import chalk from 'chalk';

import { runLoginCommand } from './login.js';
import { runChatCommand } from './chat.js';
import { runDeployCommand } from './deploy.js';
import { runLinkCommand } from './link.js';

const program = new Command();

program.name('v0-cli').description('Interact with the v0 Platform from your terminal.');

program
  .command('login')
  .description('Store your v0 API key for future CLI calls')
  .action(wrap(runLoginCommand));

program
  .command('chat')
  .description('Chat with v0 to build or iterate on a project')
  .option('-c, --chat <chatId>', 'Continue an existing chat')
  .option('-p, --project <projectId>', 'Create the chat inside a project')
  .option('-r, --resume', 'Resume the most recent chat', false)
  .action(wrap((options) => runChatCommand(options)));

program
  .command('deploy')
  .description('Deploy the latest version of a chat')
  .option('-c, --chat <chatId>', 'Chat to deploy (defaults to the last chat you used)')
  .option('-v, --version <versionId>', 'Specific version to deploy')
  .action(wrap((options) => runDeployCommand(options)));

program
  .command('link')
  .description('Link a v0 project to a new Vercel project (required before deploying)')
  .action(wrap(runLinkCommand));

program.parseAsync(process.argv);

function wrap(fn) {
  return async (...args) => {
    try {
      await fn(...args);
    } catch (error) {
      const message = error?.message ?? 'Unknown error';
      console.error(chalk.red(message));
      if (process.env.V0_CLI_DEBUG === '1' && error?.stack) {
        console.error(error.stack);
      }
      process.exitCode = 1;
    }
  };
}
