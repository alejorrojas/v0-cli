## v0 CLI (experimental)

This repo contains a lightweight CLI that mirrors the core flows of [v0](https://v0.dev/) directly in your terminal.

### Commands

| Command | Description |
| --- | --- |
| `v0-cli login` | Prompts for your v0 API key and stores it under `~/.v0-cli/config.json`. |
| `v0-cli chat` | Starts (or resumes) a chat with v0, now with live streaming output. |
| `v0-cli link` | Interactively links a v0 project to a Vercel project (required before deploying). |
| `v0-cli deploy` | Deploys the latest version of the current chat and prints the inspector + live URLs. |

### Setup

```bash
npm install
npm run dev -- login
```

The CLI relies on the official [`v0-sdk`](https://v0.app/docs/api/platform/packages/v0-sdk), so every capability exposed in the SDK can be wired into the terminal over time.

### Usage

1. **Authenticate**
   ```bash
   v0-cli login
   ```
   Paste the API key you created at `https://v0.dev/chat/settings/keys`. The key is saved locally so you only have to do this once.

2. **Chat**
   ```bash
   v0-cli chat
   ```
   - Type instructions line-by-line, press enter to send.
   - Use `/exit` to close the session.
   - Pass `--chat <chatId>` to continue an existing conversation, or `--resume` to re-open the last chat you touched via the CLI.
   - Responses are streamed token-by-token with `Thinking...` → `Building...` indicators, matching Codex’s CLI feedback loop.

3. **Link a Vercel project**
   ```bash
   v0-cli link
   ```
   - Select the v0 project you want to ship and provide the Vercel project name when prompted.
   - This calls `POST /integrations/vercel/projects` behind the scenes so v0 knows which Vercel project to build.

4. **Deploy**
   ```bash
   v0-cli deploy
   ```
   - Uses the last chat automatically, or pass `--chat <chatId>`.
   - Requires a completed version in the chat (`latestVersion`) and an attached project (which happens automatically for chats started inside a project).
   - You receive both the inspector URL and the public deployment URL that v0 returns.

### Notes & Future Ideas

- Message rendering uses the binary payload helpers described in the ["Displaying chat messages" guide](https://v0.app/docs/api/platform/guides/displaying-chat-messages). Text, math, and code snippets are flattened into a terminal-friendly format.
- Streaming mode mirrors the browser experience using `responseMode: 'experimental_stream'`, with chunked output and Codex-style status prompts.
- Additional commands (projects list/create, logs, env vars, hooks, AI tool automation, etc.) can drop in thanks to the breadth of the SDK.
