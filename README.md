# DarkShield — AI Dark Pattern Detector

A Chrome extension that uses Google Gemini AI to detect and highlight manipulative UX patterns ("dark patterns") on any webpage in real time.

---

## What It Does

Dark patterns are deceptive UI tricks that pressure or mislead users — fake countdown timers, pre-checked subscription boxes, guilt-tripping opt-out buttons, and hidden fees. DarkShield scans the current page, sends its content to Gemini AI for analysis, and highlights every offending element directly on the page with color-coded severity badges.

---

## Features

- Detects **8 categories** of dark patterns: Fake Urgency, Confirmshaming, Pre-checked Boxes, Hidden Costs, Roach Motel, Trick Questions, Disguised Ads, and Misdirection
- Analyzes any webpage in **1–6 seconds** end-to-end
- Highlights detected elements inline with **color-coded severity badges** (High / Medium / Low)
- Shows explanations for each detected pattern in the popup
- Handles Gemini free-tier rate limits with an **automatic retry countdown**
- API key stored locally in the browser — never sent anywhere except Google's API

---

## Performance Metrics

| Metric | Value |
|--------|-------|
| End-to-end scan time | 1–6 seconds |
| Dark pattern categories detected | 8 |
| DOM signal types captured | 6 (buttons, checkboxes, links, form labels, urgency text, headings) |
| Input tokens per scan | ~900–2,200 tokens |
| Max input tokens (after truncation) | ~1,400 tokens |
| Free tier scans per day | up to 1,500 (Google AI Studio) |
| Free tier requests per minute | 15 RPM |
| Codebase size | <800 lines of vanilla JavaScript |
| External dependencies | 0 |

---

## Tech Stack

- **JavaScript** (vanilla, no frameworks)
- **Chrome Extension Manifest V3** — service worker architecture
- **Google Gemini API** (`gemini-2.0-flash`) — AI analysis with JSON response mode
- **Chrome Storage API** — local API key storage
- **CSS3** — dark theme UI with IBM Plex Sans / IBM Plex Mono

---

## Installation

1. Clone this repository
2. Open `chrome://extensions` in Chrome
3. Enable **Developer mode** (top-right toggle)
4. Click **Load unpacked** and select the `dark-pattern-detector` folder
5. Click the DarkShield icon and enter your [Google AI Studio API key](https://aistudio.google.com)

---

## How It Works

```
User clicks Scan Page
       ↓
content.js extracts DOM elements (buttons, checkboxes, links, forms, urgency text)
       ↓
background.js builds prompt and calls Gemini API (gemini-2.0-flash)
       ↓
Gemini returns JSON array of detected patterns with type, severity, selector, explanation
       ↓
content.js highlights elements on the page
popup.js renders pattern cards with severity breakdown
```

---

## Dark Pattern Categories

| Category | Description |
|----------|-------------|
| **Fake Urgency** | False scarcity or countdown timers to pressure decisions |
| **Confirmshaming** | Guilt-tripping opt-out language ("No thanks, I hate saving money") |
| **Pre-checked Box** | Checkboxes pre-checked for subscriptions or marketing |
| **Hidden Cost** | Fees or charges revealed late in the checkout process |
| **Roach Motel** | Easy to sign up, deliberately hard to cancel |
| **Trick Question** | Confusing double-negatives or misleading consent language |
| **Disguised Ad** | Ads styled to look like editorial content or search results |
| **Misdirection** | Visuals or language designed to distract from important info |

---

## Project Structure

```
dark-pattern-detector/
├── manifest.json       # Chrome Extension Manifest V3 config
├── background.js       # Service worker — Gemini API integration
├── content.js          # DOM extraction and element highlighting
├── popup/
│   ├── popup.html      # Extension popup UI
│   ├── popup.js        # Popup logic, results rendering, retry UX
│   └── popup.css       # Dark theme styling
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```
