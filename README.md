# Translatr

[![CI](https://github.com/rezalabs/translatr/actions/workflows/ci.yml/badge.svg)](https://github.com/rezalabs/translatr/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/github/license/rezalabs/translatr?branch=main)](./LICENSE)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-dark.png">
  <img src="docs/screenshot-light.png" alt="Translatr workspace showing a paragraph on the source sheet and its translation on the result sheet" width="1440" height="900">
</picture>

Privacy-focused, client-side AI translation for OpenAI, Anthropic Claude, or local Ollama models. No sign-in, no backend, and no analytics. Translatr puts a translation workspace directly in your browser: API keys stay in localStorage, and your text goes only to the provider you choose.

**[Open Translatr](https://rezalabs.github.io/translatr/)** or [run it yourself](#quick-start).

## Features

- **Multi-provider support:** OpenAI, Anthropic Claude, and Ollama work out of the box. Any OpenAI-compatible endpoint (LM Studio, Together AI, Groq) works through the custom endpoint option.
- **Privacy by architecture:** No backend server, no user accounts, no analytics. API keys are stored only in your browser and sent only to the provider you choose. Your text goes only to that provider.
- **Translation you can steer:** Results appear while the model writes them. Choose a formality, and leave notes for the translator (names to keep, terms to use, who will read it) that go along with every translation.
- **Writing tools:** Beyond translation, Translatr improves clarity (light touch, standard, or thorough), changes tone (Professional, Formal, Casual, Friendly, Confident, or Concise), and proofreads grammar, clarity, and structure (everything, or one area at a time). These modes edit text in its own language. Proofreading returns the corrected text plus a list of every change, grouped by type. "Show what changed" marks every edit in place, and "Use as source" feeds a result into the next pass.
- **Auto-detect source language:** Set the source to auto-detect and the model identifies the language. A small on-device check also shows what your text looks like while you type.
- **Type case:** Find a language by its English name or its own ("日本語", "espanol"), with recent choices on top.
- **Second chances:** Clear, "Use as source", and reopening from history can all be undone. History keeps your last 50 results in this browser, and is off until you turn it on.
- **Files and voices:** Open or drop a text file, save a result as one, and listen with voices installed on your device. Network voices are never used.
- **Dark and light themes:** Follows your system preference, with a manual toggle, and each mode colours the page. Text size and movement can be set too. Saved choices are applied before first paint, so nothing flashes, and settings persist across sessions.
- **Responsive workspace:** Two panes on desktop, and a stacked flow on phones with the Translate action between the input and the result.
- **Keyboard shortcuts:** `Ctrl+Enter` to translate, `Ctrl+Shift+C` to copy, `Ctrl+Shift+L` to focus the source, `Ctrl+Shift+Backspace` to clear, `Ctrl+,` to open settings, and `Ctrl+/` to list them all. On macOS, use `Cmd` in place of `Ctrl`.
- **Accessible by default:** Semantic markup, a skip link, visible focus rings, native modal dialogs, WCAG AA contrast for text, and reduced-motion support.
- **Self-hostable:** Static files only. Build once and deploy the `dist/` output anywhere that serves files.

## Quick Start

### Use the hosted app

Open [rezalabs.github.io/translatr](https://rezalabs.github.io/translatr/), pick a provider and add its API key in the Quick Setup panel, and translate. To use a local Ollama server with the hosted app, allow the site's origin when you start Ollama, for example `OLLAMA_ORIGINS=https://rezalabs.github.io`. See the [Ollama FAQ](https://docs.ollama.com/faq) for how to set the variable on your platform.

### Run it locally

Prerequisites:

- Node.js 22.12 or later
- npm

```bash
git clone https://github.com/rezalabs/translatr.git
cd translatr
npm install
npm run dev
```

Open the URL printed in the terminal. Configure an API key through the Quick Setup panel or the Settings drawer (`Ctrl+,`), then translate.

### Build for production

```bash
npm run build
```

The output lands in `dist/`. Serve it with any static file server. To serve the site under a URL path such as `https://example.com/translatr/`, set `BASE_PATH` for the build:

```bash
BASE_PATH=/translatr npm run build
```

`BASE_PATH` has no trailing slash. Leave it unset to serve from the root of a host. In Git Bash on Windows, prefix the command with `MSYS_NO_PATHCONV=1`, because Git Bash otherwise rewrites the value into a Windows path and the build stops with an error. PowerShell and Command Prompt need no prefix, and PowerShell sets the variable with `$env:BASE_PATH = "/translatr"`.

### Scripts

| Command | Description |
| ------- | ----------- |
| `npm run dev` | Start the development server with hot reload |
| `npm run build` | Build for production |
| `npm run preview` | Preview the production build locally |
| `npm run check` | Type check TypeScript and Svelte |
| `npm run lint:css` | Lint CSS with Stylelint |
| `npm run knip` | Check for unused files, exports, and dependencies |
| `npm test` | Run the unit tests with Vitest |

## Configuration

Translatr works after you set an API key. Configuration lives in the Settings drawer (gear icon or `Ctrl+,`):

| Option | Description |
| ------ | ----------- |
| Provider | OpenAI Compatible, Anthropic, or Local (Ollama). Each keeps its own key, endpoint, and model |
| Model | A preset list per provider, or any custom model name |
| Custom API endpoint | The full request URL for OpenAI Compatible or Ollama, for example `https://api.openai.com/v1/chat/completions`. Saved for that provider only. |
| Reasoning | Controls reasoning depth for models that support extended thinking |
| Auto-detect source language | Detect the source language from the text |
| Show results as they are written | Stream results from the provider (on by default). Providers that refuse to stream are asked again without it. Proofreading arrives whole |
| Auto-copy results | Copy each result to the clipboard when it finishes (off by default) |
| Preserve formatting | Keep line breaks, spacing, and structure in translations |
| Display | Theme, text size on the sheets, and movement. Applies right away |

"Test connection" sends one tiny request with the values on screen, before you save them.

All settings persist in localStorage. "Clear settings" removes them; your text, language pair, writing options, notes, and history stay.

## Supported Providers

| Provider | Default endpoint | Key required |
| -------- | ---------------- | ------------ |
| OpenAI Compatible | `https://api.openai.com/v1/chat/completions`, or your custom endpoint | Yes |
| Anthropic | `https://api.anthropic.com/v1/messages` | Yes |
| Local (Ollama) | `http://localhost:11434/api/chat`, or your custom server URL | No |

OpenAI Compatible mode accepts any service that exposes an OpenAI-compatible chat completions API.

### Supported Languages

English (US/UK), Spanish, French, German, Italian, Portuguese (Portugal/Brazil), Dutch, Polish, Swedish, Norwegian, Danish, Finnish, Greek, Czech, Hungarian, Romanian, Chinese (Simplified/Traditional), Japanese, Korean, Thai, Vietnamese, Indonesian, Malay, Arabic, Hindi, Turkish, and Russian. The source language can be set to auto-detect.

## Security

Translatr is a client-side application with no backend server. Only the 0.1.x releases are supported. To report a vulnerability, follow [`SECURITY.md`](./SECURITY.md).

- **Local key storage:** API keys are stored only in your browser's localStorage and sent only to the provider you configure, as a request header
- **Local history:** results are saved only after you turn history on, only in localStorage, and until you delete them from the History drawer
- **No tracking:** no analytics, cookies, or third-party scripts, and the fonts load from the same origin as the page
- **Direct API calls:** your text goes from your browser straight to your chosen provider, or to the custom endpoint you enter for OpenAI Compatible and Ollama

### localStorage

Translatr keeps your API key in localStorage, so:

- The page has no server to read it, and the key leaves your browser only in requests to the provider you configure
- Browser extensions with access to the page can read it
- It persists until you clear it with Clear settings in the Settings drawer or clear the site data in your browser

If extension access concerns you, use a dedicated browser profile for Translatr and clear the key after use.

### Providers and custom endpoints

Your text is sent to your chosen provider, and each provider has its own security and data policies: [OpenAI](https://openai.com/security) and [Anthropic](https://trust.anthropic.com). Ollama sends nothing off your machine when its server runs locally. If you enter a custom endpoint, the key and text go to that host, so use only hosts you trust.

### Self-hosting

Serve the site over HTTPS. Browsers block requests from an HTTPS page to a plain `http://` endpoint, except for `localhost`.

### Dependencies

Run `npm audit` in a clone of the repository to check the dependencies against published advisories.

## Project Structure

Translatr is a client-side application, and its public surface is the UI itself.

- **`src/lib/`** contains the Svelte components and shared helpers
- **`src/app.css`** defines the design token system (CSS custom properties, light and dark themes)
- **`src/main.ts`** is the application entry point

| File | Responsibility |
| ---- | -------------- |
| `App.svelte` | Root layout, the open drawer or dialog, app-wide shortcuts, and the offline banner |
| `Header.svelte` | Logo, history, shortcuts, source link, theme toggle, and settings triggers |
| `Workspace.svelte` | Mode flow coordinator: runs requests, undo, files, history entries, and the workspace shortcuts |
| `ModeSelector.svelte`, `OptionRow.svelte` | Mode switcher, and the option row each mode offers (formality, strength, tone, or check) |
| `TextAreaPanel.svelte`, `SheetHead.svelte` | A source or result sheet, and its head with the language block |
| `LanguageCase.svelte` | Searchable language picker |
| `TypeSort.svelte`, `ComposingLine.svelte`, `BusyRule.svelte` | The language letter block, the waiting animation, and the progress rule |
| `ChangesView.svelte`, `ChangeList.svelte` | Edits marked in place, and the grouped list of proofreading changes |
| `SpeakButton.svelte` | Read-aloud control |
| `QuickSetup.svelte` | First-run provider and API key panel |
| `SettingsDrawer.svelte`, `HistoryDrawer.svelte`, `ShortcutsDialog.svelte`, `ConfirmModal.svelte` | Drawers and dialogs |
| `Overlay.svelte`, `Toast.svelte`, `ChoiceField.svelte`, `SwitchField.svelte` | Shared dialog shell, messages with Undo, and form controls |
| `languages.ts`, `detect.ts` | Canonical language list with search, and the on-device language guess |
| `modes.ts` | Mode definitions, option presets, and validation of stored choices |
| `translate.ts`, `writing.ts` | Translation prompt and options; writing prompts and the proofreading response parser |
| `providers.ts`, `llm.ts`, `stream.ts` | Provider and model lists, requests and error messages, and streamed responses |
| `diff.ts` | Word-level comparison for the changes view |
| `history.ts`, `display.ts`, `storage.ts`, `toast.ts` | Saved results, display preferences, safe localStorage access, and messages |
| `speech.ts`, `motion.ts`, `platform.ts` | On-device voices, motion tokens for JavaScript, and the shortcut key name |

### Design system

One rule runs through the interface: if you can press it, it is a type block; if you can read it, it is paper. The bench under both takes the colour of the mode. Tokens and the shared classes (`.block`, `.tool`, `.sheet`, `.input`) live in `src/app.css`. All movement is timed by the `--duration-*` tokens, which reduced motion sets to zero, so new animations must use them.

## Changelog

Notable changes between versions are documented in [`CHANGELOG.md`](./CHANGELOG.md). The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## Development Process

This project is built by [RezaLabs](https://rezalabs.com) with heavy assistance from large language models. Architecture, implementation, tests, and documentation are drafted through iterative prompting, and RezaLabs reviews every change before it lands.

- RezaLabs reviews and approves every commit and every release. AI proposes changes, and RezaLabs accepts, rejects, or rewrites them.
- RezaLabs owns every result. A defect is a failure of review, and RezaLabs fixes it as its own.
- The goal is deliberate: to show what AI-assisted engineering produces when it is held to strict standards of correctness, testing, and documentation.

## Contributing

RezaLabs does not accept outside contributions to this project. Pull requests, issues, and discussions are turned off.

Report security vulnerabilities privately as described in [`SECURITY.md`](./SECURITY.md).

## Support

If this project saves you time, you can support its continued development on [Ko-fi](https://ko-fi.com/rezalabs).

## Third-Party Notices

The bundled fonts (Newsreader and Archivo, SIL Open Font License 1.1), icons (Lucide, ISC, with some icons under MIT), and runtime code (Svelte and Vite, MIT) keep their own licenses, listed in [`public/third-party-notices.txt`](./public/third-party-notices.txt).

## License

MIT License: see [`LICENSE`](./LICENSE).

Copyright (c) 2026 RezaLabs
