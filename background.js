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
  const truncate = (val, limit) => {
    const s = JSON.stringify(val ?? []);
    return s.length > limit ? s.slice(0, limit) + "…]" : s;
  };
  const safeUrl = String(pageUrl).slice(0, 200);

  return `You are a dark pattern detection expert. Analyze the following webpage content extracted from: ${safeUrl}

Your job is to identify manipulative UX patterns ("dark patterns") that trick or pressure users.

PAGE CONTENT:
Buttons/CTAs: ${truncate(pageContent.buttons, 1000)}
Checkboxes: ${truncate(pageContent.checkboxes, 500)}
Links: ${truncate(pageContent.links, 1000)}
Form Labels: ${truncate(pageContent.forms, 500)}
Urgency Text: ${truncate(pageContent.urgencyText, 500)}
General Text: ${truncate(pageContent.generalText, 2000)}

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
    let errMsg = `API error ${response.status}`;
    try {
      const err = await response.json();
      errMsg = err.error?.message || errMsg;
    } catch {
      errMsg = (await response.text()) || errMsg;
    }
    throw new Error(errMsg);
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
        const isRateLimit = /quota exceeded|resource_exhausted/i.test(err.message);
        if (isRateLimit) {
          const match = err.message.match(/retry in (\d+(?:\.\d+)?)/i);
          const retryAfter = match ? Math.ceil(parseFloat(match[1])) : 60;
          sendResponse({ success: false, error: "RATE_LIMITED", retryAfter });
        } else {
          sendResponse({ success: false, error: err.message });
        }
      }
    })();

    return true; // async response
  }
});
