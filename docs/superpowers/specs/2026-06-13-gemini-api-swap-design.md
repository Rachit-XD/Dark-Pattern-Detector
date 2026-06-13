---
name: gemini-api-swap
description: Replace Anthropic Claude API with Google Gemini API in DarkShield Chrome extension
metadata:
  type: project
---

# Gemini API Swap — DarkShield Dark Pattern Detector

## Overview

Swap the AI backend from Anthropic Claude (`claude-sonnet-4-20250514`) to Google Gemini (`gemini-2.0-flash`). The user has a free API key from Google AI Studio. No changes to detection logic, UI layout, or extension architecture.

## Approach

**Minimal swap + JSON response mode.** Change only the four files that reference Anthropic/Claude, and add `responseMimeType: "application/json"` to the Gemini request so the model returns clean JSON directly — eliminating the existing markdown-stripping regex hack.

## Files Changed

### 1. `background.js`
- Replace `CLAUDE_API_URL` with Gemini endpoint: `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=<API_KEY>`
- Remove Anthropic-specific headers (`x-api-key`, `anthropic-version`, `anthropic-dangerous-direct-browser-access`)
- Update request body to Gemini format: `{ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json" } }`
- Update response parsing: `data.candidates[0]?.content?.parts[0]?.text` instead of `data.content?.[0]?.text`
- Remove markdown-stripping regex (not needed with JSON mode)

### 2. `manifest.json`
- Change `host_permissions` from `https://api.anthropic.com/*` to `https://generativelanguage.googleapis.com/*`

### 3. `popup.js`
- Change API key prefix validation from `sk-ant-` to `AIza`
- Update placeholder error text to match

### 4. `popup.html`
- Change label from "Enter your Anthropic API key to get started" to "Enter your Gemini API key to get started"
- Change input `placeholder` from `sk-ant-...` to `AIza...`

## What Does NOT Change

- `content.js` — DOM extraction and page highlighting are unchanged
- `popup.css` — No visual changes
- Icons — Unchanged
- The prompt text sent to the model — Identical, just routed to Gemini
- The expected JSON response schema — Identical

## Error Handling

Gemini error responses use `data.error?.message` — same path as the current Anthropic handler, so error propagation needs no changes.

## Model

`gemini-2.0-flash` — fast, free-tier eligible on Google AI Studio, returns high-quality structured output.
