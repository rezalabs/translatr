# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org).

## [Unreleased]

## [0.1.0] - 2026-12-27

First release.

### Added

- Translate text with OpenAI, Anthropic Claude, or a local Ollama model, directly from the browser with no backend
- Use any OpenAI-compatible service (LM Studio, Together AI, Groq) through a custom endpoint, and a custom Ollama server URL
- Show results while the model writes them, with a fallback for providers that refuse to stream
- Choose a formality and leave notes for the translator
- Improve clarity (light touch, standard, or thorough), change tone (Professional, Formal, Casual, Friendly, Confident, or Concise), and proofread grammar, clarity, and structure (everything, or one area at a time) in the text's own language
- Show proofreading changes as a list grouped by type, and mark every edit in place with "Show what changed" in the Clarity, Tone, and Proofread modes
- Move a result into the source panel with "Use as source" for another pass, and note when a result no longer matches the text, languages, or mode above it
- Choose from 30 languages with search by English or native name and recent languages on top, detect the source language, see what language the text looks like, and swap the pair
- Keep the last 50 results in this browser, off by default, with search, reopening, and deletion
- Undo clearing, "Use as source", opening a file, and reopening from history
- Open or drop a text file, paste with a button, copy results manually or automatically, and save a result as a text file
- Read either side aloud with voices installed on the device
- Choose a reasoning level for models that support thinking: adaptive thinking with an effort level for Claude 4.6 and later, and a thinking budget for earlier Claude models
- Restore the language pair, mode, options, and both text panels after a reload
- Stop a request with the Stop button or Escape and keep what arrived, retry after a failure, and time out after 120 seconds of silence
- Report failures with actionable messages per HTTP status, a warning when a response or a long paste is cut off, and an error for empty responses
- Show a banner when the browser is offline
- Set up a provider in Quick Setup or the Settings drawer, with endpoint and model validation and a connection test, and run Ollama without an API key
- Use keyboard shortcuts for run, copy, focus, clear, and settings, and list them with `Ctrl+/`
- Choose a light, dark, or system theme, a text size, and reduced movement, applied before first paint
- A design built around movable type, with pressable type blocks, paper sheets, and a bench coloured by mode, on phones through desktops
- Use a skip link, visible focus rings, native modal dialogs, a live status region, reduced-motion support, and Windows contrast themes
- Self-host the Newsreader and Archivo variable fonts so the page loads nothing from third-party servers
- Build the site for any URL path with the `BASE_PATH` environment variable, and read the bundled font, icon, and runtime licenses in `third-party-notices.txt`

### Security

- No backend server, accounts, or analytics
- API keys are stored in the browser's localStorage and sent only to the configured provider as a request header
- Text goes only to the provider you choose
- Each provider keeps its own key, endpoint, and model, so switching providers never sends one provider's key to another

[0.1.0]: https://github.com/rezalabs/translatr/releases/tag/v0.1.0
