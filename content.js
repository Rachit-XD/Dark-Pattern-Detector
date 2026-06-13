// content.js — injected into every page

let highlightedElements = [];

// ─── Extract meaningful content from the page ───────────────────────────────
function extractPageContent() {
  const data = {
    buttons: [],
    checkboxes: [],
    links: [],
    forms: [],
    urgencyText: [],
    generalText: []
  };

  // Buttons and CTAs
  document.querySelectorAll("button, input[type='button'], input[type='submit'], [role='button']").forEach(el => {
    const text = el.innerText?.trim() || el.value?.trim();
    if (text) data.buttons.push({ text, selector: getSelector(el) });
  });

  // Checkboxes (pre-checked detection)
  document.querySelectorAll("input[type='checkbox']").forEach(el => {
    const label = getLabelFor(el);
    data.checkboxes.push({
      checked: el.checked,
      label,
      selector: getSelector(el)
    });
  });

  // Links
  document.querySelectorAll("a").forEach(el => {
    const text = el.innerText?.trim();
    if (text && text.length > 2 && text.length < 120) {
      data.links.push({ text, href: el.href, selector: getSelector(el) });
    }
  });

  // Form labels and legends
  document.querySelectorAll("label, legend, .form-label, [class*='label']").forEach(el => {
    const text = el.innerText?.trim();
    if (text) data.forms.push({ text, selector: getSelector(el) });
  });

  // Urgency indicators (timers, stock warnings, etc.)
  const urgencyPatterns = /(\d+\s*(left|remaining|sold|claimed|spots?|seats?)|only\s+\d+|limited time|hurry|expires?\s+in|ends?\s+in|\d+:\d+:\d+|today only|last chance|selling fast)/i;
  document.querySelectorAll("p, span, div, h1, h2, h3, h4, strong, em").forEach(el => {
    if (el.children.length === 0) {
      const text = el.innerText?.trim();
      if (text && urgencyPatterns.test(text)) {
        data.urgencyText.push({ text, selector: getSelector(el) });
      }
    }
  });

  // General visible text (headings + paragraphs)
  document.querySelectorAll("h1, h2, h3, p").forEach(el => {
    const text = el.innerText?.trim();
    if (text && text.length > 10 && text.length < 300) {
      data.generalText.push({ text, selector: getSelector(el) });
    }
  });

  // Trim arrays to avoid huge payloads
  data.buttons = data.buttons.slice(0, 30);
  data.checkboxes = data.checkboxes.slice(0, 20);
  data.links = data.links.slice(0, 40);
  data.forms = data.forms.slice(0, 30);
  data.urgencyText = data.urgencyText.slice(0, 20);
  data.generalText = data.generalText.slice(0, 40);

  return data;
}

// ─── Get a usable CSS selector for an element ────────────────────────────────
function getSelector(el) {
  if (el.id) return `#${el.id}`;
  if (el.className && typeof el.className === "string") {
    const cls = el.className.trim().split(/\s+/).slice(0, 2).join(".");
    if (cls) return `${el.tagName.toLowerCase()}.${cls}`;
  }
  return el.tagName.toLowerCase();
}

// ─── Get label text for a form element ───────────────────────────────────────
function getLabelFor(el) {
  if (el.id) {
    const label = document.querySelector(`label[for="${el.id}"]`);
    if (label) return label.innerText?.trim();
  }
  const parent = el.closest("label");
  if (parent) return parent.innerText?.trim();
  const next = el.nextElementSibling;
  if (next && next.tagName === "LABEL") return next.innerText?.trim();
  return "";
}

// ─── Highlight detected dark patterns on the page ────────────────────────────
function highlightPatterns(patterns) {
  clearHighlights();

  const colors = {
    "Fake Urgency": "#ff4444",
    "Confirmshaming": "#ff8c00",
    "Pre-checked Box": "#9b59b6",
    "Hidden Cost": "#e74c3c",
    "Roach Motel": "#c0392b",
    "Trick Question": "#e67e22",
    "Disguised Ad": "#1abc9c",
    "Misdirection": "#3498db",
    "Other": "#e74c3c"
  };

  patterns.forEach(pattern => {
    if (!pattern.selector) return;

    let elements = [];
    try {
      elements = Array.from(document.querySelectorAll(pattern.selector));
    } catch {
      // fallback: text search
      elements = findByText(pattern.element_text);
    }

    if (!elements.length && pattern.element_text) {
      elements = findByText(pattern.element_text);
    }

    elements.forEach(el => {
      const color = colors[pattern.type] || colors["Other"];
      const overlay = document.createElement("div");
      overlay.className = "darkshield-highlight";

      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;

      // Inject highlight overlay
      el.style.outline = `2px solid ${color}`;
      el.style.outlineOffset = "2px";
      el.style.position = "relative";

      // Tooltip badge
      const badge = document.createElement("span");
      badge.className = "darkshield-badge";
      badge.textContent = pattern.type;
      badge.style.cssText = `
        position: absolute;
        top: -22px;
        left: 0;
        background: ${color};
        color: white;
        font-size: 10px;
        font-family: monospace;
        padding: 2px 6px;
        border-radius: 3px;
        z-index: 999999;
        white-space: nowrap;
        pointer-events: none;
        box-shadow: 0 2px 6px rgba(0,0,0,0.3);
      `;

      const wrapper = el.parentElement;
      if (wrapper && getComputedStyle(wrapper).position === "static") {
        wrapper.style.position = "relative";
      }

      el.appendChild(badge);
      highlightedElements.push({ el, badge, originalOutline: el.dataset.originalOutline || "" });
    });
  });
}

// ─── Find elements by their visible text ─────────────────────────────────────
function findByText(text) {
  if (!text) return [];
  const results = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    if (walker.currentNode.textContent.includes(text.slice(0, 30))) {
      const parent = walker.currentNode.parentElement;
      if (parent && !results.includes(parent)) results.push(parent);
    }
  }
  return results.slice(0, 3);
}

// ─── Clear all highlights ─────────────────────────────────────────────────────
function clearHighlights() {
  highlightedElements.forEach(({ el, badge }) => {
    el.style.outline = "";
    el.style.outlineOffset = "";
    if (badge && badge.parentElement) badge.parentElement.removeChild(badge);
  });
  document.querySelectorAll(".darkshield-badge").forEach(el => el.remove());
  highlightedElements = [];
}

// ─── Message listener from popup / background ────────────────────────────────
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === "EXTRACT_CONTENT") {
    const content = extractPageContent();
    sendResponse({ success: true, content });
  }

  if (msg.action === "HIGHLIGHT_PATTERNS") {
    highlightPatterns(msg.patterns);
    sendResponse({ success: true });
  }

  if (msg.action === "CLEAR_HIGHLIGHTS") {
    clearHighlights();
    sendResponse({ success: true });
  }

  return true; // keep channel open for async
});
