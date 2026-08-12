# AI Marketing Planning & Operations Platform

Describe a marketing initiative in plain language and get back a structured campaign plan: objective, audience, timeline, a task breakdown with owners and status, and a stakeholder-ready summary.

## Features

- Natural-language requirement → structured campaign plan (name, objective, audience, dates, tasks)
- Visual timeline rail across tasks
- Editable task status (not started / in progress / blocked / done)
- Save and revisit past plans

## Getting started

```bash
npm install
npm run dev
```

Then open the printed local URL in your browser.

## Project structure

- `src/App.jsx` — the planner UI and logic (originally prototyped as a single-file component)
- `src/storage-shim.js` — a `localStorage`-backed polyfill for the `window.storage` API the component uses to persist saved plans
- `src/main.jsx` — app entry point

## Known limitations / next steps

This started as a prototype and has a couple of things to wire up before it's production-ready:

- **Claude API calls run client-side** (`callClaude` in `src/App.jsx`). Calling `api.anthropic.com` directly from the browser will fail (no API key attached, and Anthropic's API doesn't allow direct browser calls). Route this through a small backend/proxy that holds the API key server-side.
- **Persistence** currently falls back to `localStorage` via the shim, which is per-browser and not shared across devices. Swap in a real backend/database for multi-user use.
