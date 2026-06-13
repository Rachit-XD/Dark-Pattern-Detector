# Gemini API Swap Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Anthropic Claude API calls with Google Gemini API calls in the DarkShield Chrome extension.

**Architecture:** Four files need changes — `background.js` gets the core API rewrite (new endpoint, headers, request body, response parsing), `manifest.json` gets updated host permissions, and `popup.html`/`popup.js` get updated copy and key-prefix validation. No changes to detection logic, DOM extraction, or UI layout.

**Tech Stack:** Vanilla JavaScript, Chrome Extension Manifest v3, Google Gemini REST API (`gemini-2.0-flash`), Google AI Studio API key (`AIza...` prefix).

---

## File Map

| File | Change |
|------|--------|
| `background.js` | Replace entire API integration — URL, headers, request body, response parsing |
| `manifest.json` | Swap `host_permissions` to Gemini domain |
| `popup.html` | Update label text and input placeholder |
| `popup.js` | Update API key prefix validation from `sk-ant-` to `AIza` |

---

### Task 1: Rewrite background.js API integration

**Files:**
- Modify: `background.js`

- [ ] **Step 1: Replace the constants and rename the analysis function**

Replace the top of `background.js` (lines 1–3) and the function name from `analyzeWithClaude` to `analyzeWithGemini`:

```js
// background.js — service worker

const GEMINI_MODEL = "gemini-2.0-flash";
const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
```

- [ ] **Step 2: Replace the analyzeWithClaude function with analyzeWithGemini**

Delete lines 51–87 (the entire `analyzeWithClaude` function) and replace with:

```js
// ─── Call Gemini API ──────────────────────────────────────────────────────────
async function analyzeWithGemini(pageContent, pageUrl, apiKey) {
  const url = `${GEMINI_API_BASE}/${GEMINI_MODEL}:generateContent?key=${apiKey}`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: buildPrompt(pageContent, pageUrl) }
          ]
        }
      ],
      generationConfig: {
        responseMimeType: "application/json"
      }
    })
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.error?.message || `API error ${response.status}`);
  }

  const data = await response.json();
  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "[]";

  try {
    return JSON.parse(rawText);
  } catch {
    console.error("Failed to parse Gemini response:", rawText);
    return [];
  }
}
```

- [ ] **Step 3: Update the message listener to call analyzeWithGemini**

In the `chrome.runtime.onMessage.addListener` block (around line 100), change:

```js
const patterns = await analyzeWithClaude(msg.content, msg.url, apiKey);
```

to:

```js
const patterns = await analyzeWithGemini(msg.content, msg.url, apiKey);
```

- [ ] **Step 4: Verify the final background.js looks correct**

The complete file should look like this:

```js
// background.js — service worker

const GEMINI_MODEL = "gemini-2.0-flash";
const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

// ─── Retrieve API key from storage ───────────────────────────────────────────
async function getApiKey() {
  return new Promise(resolve => {
    chrome.storage.local.get(["apiKey"], result => resolve(result.apiKey || null));
  });
}

// ─── Build the prompt for Gemini ─────────────────────────────────────────────
function buildPrompt(pageContent, pageUrl) {
  return `You are a dark pattern detection expert. Analyze the following webpage content extracted from: ${pageUrl}

Your job is to identify manipulative UX patterns ("dark patterns") that trick or pressure users.

PAGE CONTENT:
Buttons/CTAs: ${JSON.stringify(pageContent.buttons)}
Checkboxes: ${JSON.stringify(pageContent.checkboxes)}
Links: ${JSON.stringify(pageContent.links)}
Form Labels: ${JSON.stringify(pageContent.forms)}
Urgency Text: ${JSON.stringify(pageContent.urgencyText)}
General Text: ${JSON.stringify(pageContent.generalText)}

Detect dark patterns from these categories:
- "Fake Urgency": False scarcity/countdown timers to pressure decisions
- "Confirmshaming": Guilt-tripping opt-out language ("No thanks, I hate savings")
- "Pre-checked Box": Checkboxes pre-checked for subscriptions/marketing
- "Hidden Cost": Fees/charges revealed late in the process
- "Roach Motel": Easy to get in, deliberately hard to cancel/leave
- "Trick Question": Confusing double-negatives or misleading consent language
- "Disguised Ad": Content made to look like editorial or search results
- "Misdirection": Distracting visuals/language to hide important info

Respond ONLY with a valid JSON array. No markdown, no explanation, just the array.
If no dark patterns found, return an empty array: []

Each object in the array must have exactly these fields:
{
  "type": "<pattern type from list above>",
  "selector": "<CSS selector from the content above, or empty string if unknown>",
  "element_text": "<the exact text of the offending element>",
  "explanation": "<1 sentence explaining why this is manipulative>",
  "severity": "low" | "medium" | "high"
}`;
}

// ─── Call Gemini API ──────────────────────────────────────────────────────────
async function analyzeWithGemini(pageContent, pageUrl, apiKey) {
  const url = `${GEMINI_API_BASE}/${GEMINI_MODEL}:generateContent?key=${apiKey}`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: buildPrompt(pageContent, pageUrl) }
          ]
        }
      ],
      generationConfig: {
        responseMimeType: "application/json"
      }
    })
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.error?.message || `API error ${response.status}`);
  }

  const data = await response.json();
  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "[]";

  try {
    return JSON.parse(rawText);
  } catch {
    console.error("Failed to parse Gemini response:", rawText);
    return [];
  }
}

// ─── Message listener ─────────────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === "ANALYZE_PAGE") {
    (async () => {
      try {
        const apiKey = await getApiKey();
        if (!apiKey) {
          sendResponse({ success: false, error: "NO_API_KEY" });
          return;
        }

        const patterns = await analyzeWithGemini(msg.content, msg.url, apiKey);
        sendResponse({ success: true, patterns });
      } catch (err) {
        console.error("Analysis error:", err);
        sendResponse({ success: false, error: err.message });
      }
    })();

    return true; // async response
  }
});
```

---

### Task 2: Update manifest.json host permissions

**Files:**
- Modify: `manifest.json`

- [ ] **Step 1: Swap the host_permissions entry**

In `manifest.json`, change:

```json
"host_permissions": [
  "https://api.anthropic.com/*"
],
```

to:

```json
"host_permissions": [
  "https://generativelanguage.googleapis.com/*"
],
```

---

### Task 3: Update popup UI for Gemini key

**Files:**
- Modify: `popup/popup.html`
- Modify: `popup/popup.js`

- [ ] **Step 1: Update popup.html label and placeholder**

In `popup/popup.html`, change:

```html
<p class="setup-label">Enter your Anthropic API key to get started</p>
<input type="password" id="apiKeyInput" class="api-input" placeholder="sk-ant-..." />
```

to:

```html
<p class="setup-label">Enter your Gemini API key to get started</p>
<input type="password" id="apiKeyInput" class="api-input" placeholder="AIza..." />
```

- [ ] **Step 2: Update API key prefix validation in popup.js**

In `popup/popup.js`, change the `saveKeyBtn` click handler:

```js
if (!key.startsWith("sk-ant-")) {
  apiKeyInput.style.borderColor = "#ff3b3b";
  apiKeyInput.placeholder = "Must start with sk-ant-...";
  return;
}
```

to:

```js
if (!key.startsWith("AIza")) {
  apiKeyInput.style.borderColor = "#ff3b3b";
  apiKeyInput.placeholder = "Must start with AIza...";
  return;
}
```

---

### Task 4: Test and commit

- [ ] **Step 1: Load the extension in Chrome**

  1. Open `chrome://extensions`
  2. Enable **Developer mode** (top-right toggle)
  3. Click **Load unpacked**
  4. Select the `dark-pattern-detector` folder
  5. Confirm the extension appears with no errors

- [ ] **Step 2: Test the setup screen**

  1. Click the DarkShield extension icon
  2. Confirm the label reads "Enter your Gemini API key to get started"
  3. Confirm the placeholder shows `AIza...`
  4. Try entering a fake key not starting with `AIza` → should show red border and error placeholder
  5. Enter your real `AIzaSy...` key from Google AI Studio → should proceed to main screen

- [ ] **Step 3: Test a live scan**

  1. Navigate to any e-commerce page (e.g. amazon.com, a checkout flow)
  2. Click **Scan Page**
  3. Confirm the loading spinner appears
  4. Confirm results appear (pattern cards) or empty state ("No dark patterns detected")
  5. Confirm no errors in `chrome://extensions` → DarkShield → Service Worker console

- [ ] **Step 4: Commit**

```bash
git add background.js manifest.json popup/popup.html popup/popup.js
git commit -m "feat: swap Anthropic Claude API for Google Gemini API

- Replace Claude endpoint/headers with Gemini REST API (gemini-2.0-flash)
- Use responseMimeType: application/json for clean JSON output
- Update host_permissions to generativelanguage.googleapis.com
- Update popup key validation and copy for Gemini (AIza prefix)"
```
