# API Key Validation Relaxed Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the `startsWith("AIza")` prefix check with a minimum-length guard so any valid API key format is accepted.

**Architecture:** Two-line change across two files — `popup.js` (validation logic + error text) and `popup.html` (placeholder text). No other files touched.

**Tech Stack:** Vanilla JS, Chrome Extension Manifest v3.

---

## File Map

| File | Change |
|------|--------|
| `popup/popup.js` | Replace prefix check with `key.length < 10`; update error placeholder |
| `popup/popup.html` | Update input placeholder text |

---

### Task 1: Update validation and placeholder

**Files:**
- Modify: `popup/popup.js`
- Modify: `popup/popup.html`

- [ ] **Step 1: Update popup.js validation**

In `popup/popup.js`, find the `saveKeyBtn` click handler and change:

```js
if (!key.startsWith("AIza")) {
  apiKeyInput.style.borderColor = "#ff3b3b";
  apiKeyInput.placeholder = "Must start with AIza...";
  return;
}
```

to:

```js
if (key.length < 10) {
  apiKeyInput.style.borderColor = "#ff3b3b";
  apiKeyInput.placeholder = "Enter a valid API key";
  return;
}
```

- [ ] **Step 2: Update popup.html placeholder**

In `popup/popup.html`, find the API key input and change:

```html
<input type="password" id="apiKeyInput" class="api-input" placeholder="AIza..." />
```

to:

```html
<input type="password" id="apiKeyInput" class="api-input" placeholder="Paste your API key..." />
```

- [ ] **Step 3: Manually verify**

1. Reload the extension at `chrome://extensions` → click the refresh icon on DarkShield
2. Click the ⚙ reset button to return to the setup screen
3. Try submitting an empty field or a short string (< 10 chars) → confirm red border + "Enter a valid API key" appears
4. Paste your `AQ.Ab...` key → confirm it's accepted and the main screen appears
5. Scan a page → confirm analysis works end-to-end
