---
name: api-key-validation-relaxed
description: Remove strict prefix check on API key input — accept any non-empty key of reasonable length
metadata:
  type: project
---

# API Key Validation — Relaxed Design

## Context

The extension previously validated API keys with `startsWith("AIza")`. The user's new Gemini key starts with `"AQ.Ab"`, breaking validation. Strict prefix checks couple the extension to a specific key format and will break again as Google changes formats.

## Change

Replace the prefix check with a minimum-length guard (`key.length < 10`). Any non-trivial string passes; blank/garbage input is still rejected.

## Files

- `popup/popup.js` — change `!key.startsWith("AIza")` → `key.length < 10`; update error placeholder to `"Enter a valid API key"`
- `popup/popup.html` — change `placeholder="AIza..."` → `placeholder="Paste your API key..."`
