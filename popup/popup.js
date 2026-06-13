// popup.js

const $ = id => document.getElementById(id);

const setupScreen = $("setupScreen");
const mainScreen = $("mainScreen");
const apiKeyInput = $("apiKeyInput");
const saveKeyBtn = $("saveKeyBtn");
const resetKeyBtn = $("resetKeyBtn");
const scanBtn = $("scanBtn");
const clearBtn = $("clearBtn");
const loading = $("loading");
const results = $("results");
const emptyState = $("emptyState");
const statusDot = $("statusDot");

// ─── Init ─────────────────────────────────────────────────────────────────────
chrome.storage.local.get(["apiKey"], ({ apiKey }) => {
  if (apiKey) {
    showMain();
  } else {
    showSetup();
  }
});

// ─── Screen management ────────────────────────────────────────────────────────
function showSetup() {
  setupScreen.classList.remove("hidden");
  mainScreen.classList.add("hidden");
  statusDot.className = "status-dot";
}

function showMain() {
  setupScreen.classList.add("hidden");
  mainScreen.classList.remove("hidden");
  statusDot.classList.add("active");
}

// ─── Save API key ─────────────────────────────────────────────────────────────
saveKeyBtn.addEventListener("click", () => {
  const key = apiKeyInput.value.trim();
  if (key.length < 10) {
    apiKeyInput.style.borderColor = "#ff3b3b";
    apiKeyInput.placeholder = "Enter a valid API key";
    return;
  }
  chrome.storage.local.set({ apiKey: key }, () => {
    showMain();
  });
});

resetKeyBtn.addEventListener("click", () => {
  chrome.storage.local.remove("apiKey", () => {
    showSetup();
    apiKeyInput.value = "";
  });
});

// ─── Scan ─────────────────────────────────────────────────────────────────────
scanBtn.addEventListener("click", async () => {
  setScanning(true);
  clearResults();
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    await runScan(tab);
  } catch (err) {
    showError(err.message);
  } finally {
    setScanning(false);
  }
});

async function runScan(tab) {
  // 1. Extract DOM content from content script
  let extractRes;
  try {
    extractRes = await chrome.tabs.sendMessage(tab.id, { action: "EXTRACT_CONTENT" });
  } catch (e) {
    if (e.message?.includes("Receiving end does not exist")) {
      throw new Error("Refresh the page and try again.");
    }
    throw e;
  }
  if (!extractRes?.success) throw new Error("Could not read page content.");

  // 2. Send to background for Gemini analysis
  const analysisRes = await chrome.runtime.sendMessage({
    action: "ANALYZE_PAGE",
    content: extractRes.content,
    url: tab.url
  });

  if (!analysisRes?.success) {
    if (analysisRes?.error === "NO_API_KEY") { showSetup(); return; }
    if (analysisRes?.error === "RATE_LIMITED") {
      showRateLimit(analysisRes.retryAfter ?? 60, tab);
      return;
    }
    throw new Error(analysisRes?.error || "Analysis failed.");
  }

  const patterns = analysisRes.patterns;

  // 3. Highlight on page
  if (patterns.length > 0) {
    await chrome.tabs.sendMessage(tab.id, { action: "HIGHLIGHT_PATTERNS", patterns });
  }

  // 4. Render results
  renderResults(patterns);
}

clearBtn.addEventListener("click", async () => {
  clearResults();
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  await chrome.tabs.sendMessage(tab.id, { action: "CLEAR_HIGHLIGHTS" });
});

// ─── UI Helpers ───────────────────────────────────────────────────────────────
function setScanning(on) {
  scanBtn.disabled = on;
  loading.classList.toggle("hidden", !on);
  statusDot.className = "status-dot" + (on ? " scanning" : " active");
}

function clearResults() {
  results.innerHTML = "";
  emptyState.classList.add("hidden");
}

function renderResults(patterns) {
  if (!patterns || patterns.length === 0) {
    emptyState.classList.remove("hidden");
    return;
  }

  const high = patterns.filter(p => p.severity === "high").length;
  const medium = patterns.filter(p => p.severity === "medium").length;
  const low = patterns.filter(p => p.severity === "low").length;

  results.innerHTML = `
    <div class="summary-bar">
      <div>
        <div class="summary-count">${patterns.length}</div>
        <div class="summary-label">pattern${patterns.length > 1 ? "s" : ""} found</div>
      </div>
      <div class="severity-pills">
        ${high ? `<span class="pill pill-high">${high} HIGH</span>` : ""}
        ${medium ? `<span class="pill pill-medium">${medium} MED</span>` : ""}
        ${low ? `<span class="pill pill-low">${low} LOW</span>` : ""}
      </div>
    </div>
    <div class="pattern-list">
      ${patterns.map(p => renderCard(p)).join("")}
    </div>
  `;
}

function renderCard(p) {
  const sev = p.severity || "medium";
  const elementText = p.element_text
    ? p.element_text.slice(0, 60) + (p.element_text.length > 60 ? "…" : "")
    : "Unknown element";

  return `
    <div class="pattern-card severity-${sev}">
      <div class="card-header">
        <span class="card-type">${escHtml(p.type)}</span>
        <span class="card-severity">${sev}</span>
      </div>
      <div class="card-element">"${escHtml(elementText)}"</div>
      <div class="card-explanation">${escHtml(p.explanation)}</div>
    </div>
  `;
}

function showError(msg) {
  results.innerHTML = `
    <div class="error-box">
      ⚠ Error: ${escHtml(msg)}<br><br>
      Make sure you're on a real webpage (not a chrome:// page) and your API key is valid.
    </div>
  `;
}

function showRateLimit(seconds, tab) {
  let remaining = seconds;
  function render() {
    results.innerHTML = `
      <div class="rate-limit-box">
        <div class="rate-limit-title">⏱ Rate limited</div>
        <div class="rate-limit-countdown">${remaining}s</div>
        <div class="rate-limit-hint">Gemini free tier: 15 requests / minute</div>
      </div>
    `;
  }
  render();
  setScanning(false);
  const interval = setInterval(async () => {
    remaining--;
    if (remaining <= 0) {
      clearInterval(interval);
      clearResults();
      setScanning(true);
      try { await runScan(tab); }
      catch (e) { showError(e.message); }
      finally { setScanning(false); }
    } else {
      render();
    }
  }, 1000);
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
