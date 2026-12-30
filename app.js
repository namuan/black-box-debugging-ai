// Black-Box Debugging with AI — Client-Side Course Engine
// Zero server required. Ready for GitHub Pages.

const LEVELS = [
  {
    id: "level-1",
    badge: "Level 1",
    title: "The Silent Swallower",
    skill: "Targeted Logging",
    filename: "src/webhookHandler.js",
    maxDiffLines: 8,
    ticketHtml: `
      <div class="ticket-meta">
        <span class="meta-tag">Priority: High</span>
        <span class="meta-tag">Max Diff: 8 lines</span>
        <span class="meta-tag">Skill: Instrumentation</span>
      </div>
      <h3>BUG-104: Orders silently vanish on Stripe webhook</h3>
      <p>Customers are getting charged, and our webhook endpoint returns <code>200 OK</code>, yet some orders never appear in the database.</p>
      <p><strong>Reproduction Input:</strong> A valid webhook payload where <code>metadata</code> is omitted (common for mobile checkout).</p>
      <div class="callout">
        <strong>Rule:</strong> Don't rewrite the file. Use <code>console.log()</code> to find where execution silently drops out, then apply the smallest possible fix.
      </div>
    `,
    hints: [
      {
        title: "Tier 1 — Where to look",
        body: "Something is throwing an exception inside the try/catch block and getting swallowed. Add a log inside the <code>catch</code> block to print the actual error."
      },
      {
        title: "Tier 2 — Prompt to give your AI",
        body: "Ask your AI: <em>'Don't fix this yet. Suggest 3 strategic console.log statements to find why processWebhook returns 200 OK without saving the order when metadata is missing.'</em>"
      },
      {
        title: "Tier 3 — Root cause",
        body: "<code>payload.metadata.currency</code> throws a TypeError when <code>payload.metadata</code> is undefined. Default it safely (e.g. <code>payload.metadata?.currency || 'USD'</code>) and don't swallow unexpected errors."
      }
    ],
    aiPrompt: `Here is a JavaScript function that returns { status: 200 } even when it fails to save an order when payload.metadata is missing.\n\nDon't write a fix yet. Suggest 3 strategic console.log() statements I should add to trace where execution goes wrong.`,
    starterCode: `function normalizeCurrency(payload) {
  return payload.metadata.currency.toUpperCase();
}

function processWebhook(payload, db) {
  try {
    if (!payload || !payload.orderId || payload.amount <= 0) {
      return { status: 400, saved: false };
    }

    const currency = normalizeCurrency(payload);
    db.save({
      id: payload.orderId,
      amount: payload.amount,
      currency
    });

    return { status: 200, saved: true };
  } catch (err) {
    // Legacy fallback: prevent webhook retries
    return { status: 200, saved: false };
  }
}`,
    runRepro(fn) {
      const db = { records: [], save(r) { this.records.push(r); } };
      const payload = { orderId: "ORD-991", amount: 4900 }; // metadata omitted!
      const res = fn(payload, db);
      return `Result: ${JSON.stringify(res)} | DB records saved: ${db.records.length}`;
    },
    grade(fn) {
      const tests = [];
      // Test 1: Missing metadata should default to USD and save
      {
        const db = { records: [], save(r) { this.records.push(r); } };
        const res = fn({ orderId: "ORD-1", amount: 2500 }, db);
        const pass = res.status === 200 && res.saved === true && db.records.length === 1 && db.records[0].currency === "USD";
        tests.push({ name: "Saves order with default 'USD' when metadata is missing", pass });
      }
      // Test 2: Explicit lowercase currency still uppercased
      {
        const db = { records: [], save(r) { this.records.push(r); } };
        const res = fn({ orderId: "ORD-2", amount: 1500, metadata: { currency: "gbp" } }, db);
        const pass = res.status === 200 && db.records.length === 1 && db.records[0].currency === "GBP";
        tests.push({ name: "Preserves and uppercases explicit metadata.currency", pass });
      }
      // Test 3: Invalid payload still returns 400
      {
        const db = { records: [], save(r) { this.records.push(r); } };
        const res = fn({ orderId: "ORD-3", amount: -10 }, db);
        const pass = res.status === 400 && db.records.length === 0;
        tests.push({ name: "Rejects invalid amount with 400", pass });
      }
      return tests;
    },
    exportName: "processWebhook"
  },

  {
    id: "level-2",
    badge: "Level 2",
    title: "The Lying Variable",
    skill: "Concrete Tracing",
    filename: "src/cartPricing.js",
    maxDiffLines: 8,
    ticketHtml: `
      <div class="ticket-meta">
        <span class="meta-tag">Priority: High</span>
        <span class="meta-tag">Max Diff: 8 lines</span>
        <span class="meta-tag">Skill: Concrete Tracing</span>
      </div>
      <h3>BUG-219: Cart preview double-discounts customer totals</h3>
      <p>When a user previews a 20% promo code and then clicks "Checkout", the final charge is discounted <strong>twice</strong> (64% of original price instead of 80%).</p>
      <p><strong>Symptom:</strong> Calling <code>previewDiscount(cart, 0.2)</code> somehow changes the original <code>cart</code> object.</p>
      <div class="callout">
        <strong>Rule:</strong> Trace concrete values step-by-step. Do not mutate the caller's <code>cart</code> or its <code>items</code>.
      </div>
    `,
    hints: [
      {
        title: "Tier 1 — Where to look",
        body: "Log <code>cart.items[0].price</code> before and after calling <code>previewDiscount</code>. Notice that shallow-copying the outer object (<code>{ ...cart }</code>) does NOT copy the objects inside <code>items</code>."
      },
      {
        title: "Tier 2 — Prompt to give your AI",
        body: "Ask your AI: <em>'Given input cart = { items: [{ name: \"Hat\", price: 100 }] }, trace step-by-step through previewDiscount and list whether any nested object references are mutated in place.'</em>"
      },
      {
        title: "Tier 3 — Root cause",
        body: "<code>item.price = ...</code> mutates the shared item object. Use <code>cart.items.map(item => ({ ...item, price: ... }))</code> to return new item objects."
      }
    ],
    aiPrompt: `Given input cart = { items: [{ name: "Hat", price: 100 }] } and rate = 0.2, trace step-by-step through previewDiscount() and show me the exact value of cart.items[0].price before and after it runs.`,
    starterCode: `function previewDiscount(cart, rate) {
  const copy = { ...cart };
  let total = 0;

  for (const item of copy.items) {
    item.price = Math.round(item.price * (1 - rate));
    total += item.price;
  }

  return { total, items: copy.items };
}`,
    runRepro(fn) {
      const cart = { items: [{ name: "Hat", price: 100 }, { name: "Tee", price: 50 }] };
      const preview = fn(cart, 0.2);
      const checkout = fn(cart, 0.2);
      return `1st call total: ${preview.total} (expected 120)\n2nd call total: ${checkout.total} (expected 120)\nOriginal cart[0].price is now: ${cart.items[0].price} (expected 100)`;
    },
    grade(fn) {
      const tests = [];
      {
        const cart = { items: [{ name: "Hat", price: 100 }] };
        const first = fn(cart, 0.2);
        const second = fn(cart, 0.2);
        tests.push({ name: "Repeated calls return identical total (no double discount)", pass: first.total === 80 && second.total === 80 });
        tests.push({ name: "Original cart item prices are never mutated", pass: cart.items[0].price === 100 });
      }
      {
        const cart = { items: [] };
        const res = fn(cart, 0.5);
        tests.push({ name: "Handles empty cart safely", pass: res.total === 0 && res.items.length === 0 });
      }
      return tests;
    },
    exportName: "previewDiscount"
  },

  {
    id: "level-3",
    badge: "Level 3",
    title: "The Flaky Regression",
    skill: "Git Bisect & Isolation",
    filename: "src/subscription.js",
    maxDiffLines: 6,
    hasBisect: true,
    bisectCommits: [
      { id: "c1a9f0", msg: "Initial subscription check", status: "good", diff: "Base implementation: returns true if expiresAt is null (lifetime) or in future." },
      { id: "c2b4e1", msg: "Add logging helper", status: "good", diff: "Added formatUserId() utility." },
      { id: "c3d8a2", msg: "Refactor plan names", status: "good", diff: "Renamed 'pro_v1' to 'pro'." },
      { id: "c4f1c9", msg: "Optimize expiry check", status: "bad", diff: "Changed `if (!sub.expiresAt) return true;` to `const exp = new Date(sub.expiresAt || 0);`" },
      { id: "c5a2b7", msg: "Update UI copy", status: "bad", diff: "Changed button text in billing modal." },
      { id: "c6e9d4", msg: "Bump dependencies", status: "bad", diff: "Updated package-lock.json." }
    ],
    ticketHtml: `
      <div class="ticket-meta">
        <span class="meta-tag">Priority: Critical</span>
        <span class="meta-tag">Max Diff: 6 lines</span>
        <span class="meta-tag">Skill: Binary Search</span>
      </div>
      <h3>BUG-307: Lifetime members locked out after last week's release</h3>
      <p>Lifetime accounts have <code>expiresAt: null</code>. It worked in Commit #1, but broke by Commit #6.</p>
      <p><strong>Workflow:</strong> Open the <strong>🔀 Git Bisect</strong> tab to pinpoint which commit introduced the regression, then fix the exact line in <code>isSubscriptionActive</code>.</p>
    `,
    hints: [
      {
        title: "Tier 1 — Binary Search",
        body: "In the Git Bisect tab, test Commit #3 first. Since it's GOOD, the bug must be in #4, #5, or #6. Test #4 next."
      },
      {
        title: "Tier 2 — Prompt to give your AI",
        body: "Ask your AI: <em>'In JavaScript, what does new Date(null || 0) evaluate to, and why would that break a lifetime subscription check where expiresAt is null?'</em>"
      },
      {
        title: "Tier 3 — Root cause",
        body: "<code>new Date(0)</code> is January 1, 1970—which is in the past! Restore the early return: <code>if (sub.expiresAt === null) return true;</code> (when status is active)."
      }
    ],
    aiPrompt: `Commit c4f1c9 changed \`if (!sub.expiresAt) return true;\` to \`const exp = new Date(sub.expiresAt || 0);\`. Explain why this locks out lifetime users whose expiresAt is null, and give me a 1-2 line fix.`,
    starterCode: `function isSubscriptionActive(sub, nowMs) {
  if (!sub || sub.status !== "active") {
    return false;
  }

  // Regression introduced in c4f1c9
  const exp = new Date(sub.expiresAt || 0).getTime();
  return exp >= nowMs;
}`,
    runRepro(fn) {
      const now = Date.parse("2026-06-01T00:00:00Z");
      const lifetime = { status: "active", expiresAt: null };
      const res = fn(lifetime, now);
      return `Lifetime user active? ${res} (expected: true)`;
    },
    grade(fn) {
      const now = Date.parse("2026-06-01T00:00:00Z");
      return [
        { name: "Lifetime active user (expiresAt: null) returns true", pass: fn({ status: "active", expiresAt: null }, now) === true },
        { name: "Canceled lifetime user still returns false", pass: fn({ status: "canceled", expiresAt: null }, now) === false },
        { name: "Future expiry returns true", pass: fn({ status: "active", expiresAt: "2026-12-01T00:00:00Z" }, now) === true },
        { name: "Past expiry returns false", pass: fn({ status: "active", expiresAt: "2026-01-01T00:00:00Z" }, now) === false }
      ];
    },
    exportName: "isSubscriptionActive"
  },

  {
    id: "level-4",
    badge: "Level 4",
    title: "The Side-Effect Trap",
    skill: "Minimal Diffs",
    filename: "src/cancelService.js",
    maxDiffLines: 6,
    ticketHtml: `
      <div class="ticket-meta">
        <span class="meta-tag">Priority: High</span>
        <span class="meta-tag">Max Diff: 6 lines</span>
        <span class="meta-tag">Skill: Side-Effect Mapping</span>
      </div>
      <h3>BUG-412: Canceled users still see "Active" badge until cache expires</h3>
      <p><code>cancelSubscription</code> performs 3 critical side effects: updating the DB, sending a confirmation email, and invalidating the cache.</p>
      <p><strong>Symptom:</strong> The cache key being invalidated is wrong—it uses <code>user:&lt;userId&gt;</code> instead of <code>sub:&lt;sub.id&gt;</code>.</p>
      <div class="callout">
        <strong>Trap:</strong> If you ask an AI to "clean up and fix this," it often drops the email or audit log side effects, or exceeds the <strong>6-line diff limit</strong>.
      </div>
    `,
    hints: [
      {
        title: "Tier 1 — Map side effects first",
        body: "List every external call in the function: <code>db.update</code>, <code>audit.log</code>, <code>mailer.send</code>, and <code>cache.del</code>. You must keep all of them intact."
      },
      {
        title: "Tier 2 — Prompt to give your AI",
        body: "Ask your AI: <em>'List all side effects in cancelSubscription. Then give me the smallest possible 1-2 line diff to invalidate cache key sub:<sub.id> without touching any other side effect.'</em>"
      },
      {
        title: "Tier 3 — Root cause",
        body: "Change <code>cache.del(\"user:\" + sub.userId)</code> to <code>cache.del(\"sub:\" + sub.id)</code>."
      }
    ],
    aiPrompt: `Before changing anything, list all side effects in cancelSubscription(). Then give me the smallest possible diff (under 4 lines) to fix the cache invalidation key so it uses "sub:" + sub.id instead of "user:" + sub.userId.`,
    starterCode: `function cancelSubscription(sub, deps) {
  if (!sub || sub.status === "canceled") {
    return { ok: false, reason: "already_canceled" };
  }

  deps.db.update(sub.id, { status: "canceled" });
  deps.audit.log("SUB_CANCELED", sub.id);
  deps.mailer.send(sub.email, "Your subscription has been canceled");
  deps.cache.del("user:" + sub.userId);

  return { ok: true };
}`,
    runRepro(fn) {
      const deletedKeys = [];
      const deps = {
        db: { update() {} },
        audit: { log() {} },
        mailer: { send() {} },
        cache: { del(k) { deletedKeys.push(k); } }
      };
      fn({ id: "sub_77", userId: "usr_12", email: "a@b.com", status: "active" }, deps);
      return `Cache key invalidated: "${deletedKeys[0]}" (expected: "sub:sub_77")`;
    },
    grade(fn) {
      const calls = { db: 0, audit: 0, mailer: 0, cacheKey: null };
      const deps = {
        db: { update() { calls.db++; } },
        audit: { log() { calls.audit++; } },
        mailer: { send() { calls.mailer++; } },
        cache: { del(k) { calls.cacheKey = k; } }
      };
      const res = fn({ id: "sub_77", userId: "usr_12", email: "a@b.com", status: "active" }, deps);
      const res2 = fn({ id: "sub_77", status: "canceled" }, deps);

      return [
        { name: "Invalidates exact cache key 'sub:sub_77'", pass: calls.cacheKey === "sub:sub_77" },
        { name: "Preserves all 3 other side effects (DB, audit, mailer)", pass: calls.db === 1 && calls.audit === 1 && calls.mailer === 1 },
        { name: "Returns { ok: true } on success and guards already-canceled", pass: res.ok === true && res2.ok === false }
      ];
    },
    exportName: "cancelSubscription"
  },

  {
    id: "level-5",
    badge: "Level 5",
    title: "The Stale Response",
    skill: "Async Race Conditions",
    filename: "src/searchWidget.js",
    maxDiffLines: 8,
    ticketHtml: `
      <div class="ticket-meta">
        <span class="meta-tag">Priority: Critical</span>
        <span class="meta-tag">Max Diff: 8 lines</span>
        <span class="meta-tag">Skill: Async Race Conditions</span>
      </div>
      <h3>BUG-508: Fast typers see outdated search results overwrite their screen</h3>
      <p>When a user types <code>"re"</code> and quickly finishes typing <code>"react"</code>, the <code>"react"</code> request sometimes finishes first (15ms), followed by the slower <code>"re"</code> request (80ms)—overwriting the UI with stale results.</p>
      <p><strong>Symptom:</strong> Out-of-order network responses clobber newer state.</p>
      <div class="callout">
        <strong>Rule:</strong> Do not add external libraries or debounce timers. Ignore stale responses using a minimal diff (under 8 lines) so only the latest <code>search()</code> call renders.
      </div>
    `,
    hints: [
      {
        title: "Tier 1 — Where to look",
        body: "Log <code>query</code> right before <code>await fetchResults(query)</code> and right after it. You'll see <code>'react'</code> resolve <em>before</em> <code>'re'</code>."
      },
      {
        title: "Tier 2 — Prompt to give your AI",
        body: "Ask your AI: <em>'In createSearchWidget, two overlapping search() calls resolve out of order. Give me the smallest possible diff (using a request counter) to ignore stale responses without changing the function signature.'</em>"
      },
      {
        title: "Tier 3 — Root cause",
        body: "Track a counter (<code>let latestId = 0;</code>) in closure scope. Inside <code>search</code>, capture <code>const id = ++latestId;</code> before <code>await</code>, and after <code>await</code> add <code>if (id !== latestId) return;</code>."
      }
    ],
    aiPrompt: `Here is an async search widget where overlapping search() calls can resolve out of order (e.g. "re" resolves after "react") and overwrite the UI with stale results.\n\nDon't add debounce timers or rewrite the API. Give me the smallest possible diff (under 6 lines) using a request sequence ID so stale responses are ignored.`,
    starterCode: `function createSearchWidget(fetchResults, onRender) {
  return {
    async search(query) {
      const results = await fetchResults(query);
      onRender(query, results);
    }
  };
}`,
    async runRepro(fn) {
      const rendered = [];
      const delays = { re: 80, react: 15 };
      const fetchResults = (q) => new Promise((resolve) =>
        setTimeout(() => resolve([q + "-result"]), delays[q] || 10)
      );
      const widget = fn(fetchResults, (q, res) => rendered.push(q));
      await Promise.all([widget.search("re"), widget.search("react")]);
      const last = rendered[rendered.length - 1];
      return `Render order: ${JSON.stringify(rendered)}\nFinal UI showing: "${last}" (expected: "react")`;
    },
    async grade(fn) {
      const tests = [];
      // Test 1: Out-of-order responses ignore stale result
      {
        const rendered = [];
        const delays = { re: 70, react: 10 };
        const fetchResults = (q) => new Promise((resolve) =>
          setTimeout(() => resolve([q]), delays[q] || 10)
        );
        const widget = fn(fetchResults, (q) => rendered.push(q));
        await Promise.all([widget.search("re"), widget.search("react")]);
        const pass = rendered.length === 1 && rendered[0] === "react";
        tests.push({ name: "Ignores stale 're' response when 'react' resolves first", pass });
      }
      // Test 2: Sequential searches both render normally
      {
        const rendered = [];
        const fetchResults = (q) => Promise.resolve([q]);
        const widget = fn(fetchResults, (q) => rendered.push(q));
        await widget.search("vue");
        await widget.search("svelte");
        const pass = rendered.length === 2 && rendered[0] === "vue" && rendered[1] === "svelte";
        tests.push({ name: "Sequential non-overlapping searches both render", pass });
      }
      // Test 3: Three rapid overlapping calls only render the last one
      {
        const rendered = [];
        const delays = { a: 60, ab: 40, abc: 10 };
        const fetchResults = (q) => new Promise((resolve) =>
          setTimeout(() => resolve([q]), delays[q])
        );
        const widget = fn(fetchResults, (q) => rendered.push(q));
        await Promise.all([widget.search("a"), widget.search("ab"), widget.search("abc")]);
        const pass = rendered.length === 1 && rendered[0] === "abc";
        tests.push({ name: "3 overlapping calls render only the latest ('abc')", pass });
      }
      return tests;
    },
    exportName: "createSearchWidget"
  }
];

const FIELD_KIT_PROMPTS = [
  {
    title: "1. Targeted Instrumentation (Don't Fix Yet)",
    text: "Here is the symptom: [input, expected, actual]. Don't write a fix yet. Suggest 3-4 strategic console.log statements or breakpoints to narrow down where the state goes wrong."
  },
  {
    title: "2. Concrete Data Tracing",
    text: "Given exact input [paste JSON], trace step-by-step through this function and list the value of every key variable at each branch until it returns."
  },
  {
    title: "3. Isolate Into a Fast Test",
    text: "Write a minimal, self-contained unit test that isolates [functionName] and mocks its dependencies so I can reproduce this failure in under 1 second."
  },
  {
    title: "4. Side-Effect Map + Minimal Diff",
    text: "List all side effects in this function (DB, cache, network, global state). Then give me the smallest possible diff that fixes only the root cause without refactoring."
  }
];

const CHECKLIST_ITEMS = [
  "Did I reproduce the failure locally before asking AI for a fix?",
  "Did I verify the root cause with real logs or a debugger (not just AI's guess)?",
  "Are all existing side effects (DB writes, emails, cache, logs) still intact?",
  "Is the diff minimal (no unrequested 80-line refactors)?",
  "Did I leave behind a regression test that fails without my fix and passes with it?"
];

// State
let currentLevelIdx = 0;
const savedState = JSON.parse(localStorage.getItem("bb_debug_state") || "{}");
if (!savedState.completed) savedState.completed = {};
if (!savedState.code) savedState.code = {};
if (!savedState.checklist) savedState.checklist = {};

function saveState() {
  localStorage.setItem("bb_debug_state", JSON.stringify(savedState));
}

// Compute simple line diff count (ignoring empty/console.log lines for fairness? No, count actual changed lines vs starter)
function countChangedLines(orig, current) {
  const a = orig.trim().split("\n").map(l => l.trim());
  const b = current.trim().split("\n").map(l => l.trim());
  const dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
    }
  }
  const lcs = dp[a.length][b.length];
  return (a.length - lcs) + (b.length - lcs);
}

// DOM Elements
const navEl = document.getElementById("level-nav");
const editorEl = document.getElementById("code-editor");
const consoleEl = document.getElementById("console-output");
const diffPillEl = document.getElementById("diff-indicator");

function renderSidebar() {
  navEl.innerHTML = "";
  let doneCount = 0;
  LEVELS.forEach((lvl, idx) => {
    const isDone = !!savedState.completed[lvl.id];
    if (isDone) doneCount++;
    const btn = document.createElement("button");
    btn.className = `nav-item ${idx === currentLevelIdx ? "active" : ""}`;
    btn.innerHTML = `
      <span class="status-dot ${isDone ? "done" : ""}">${isDone ? "✓" : idx + 1}</span>
      <div>
        <strong>${lvl.title}</strong>
        <small>${lvl.skill}</small>
      </div>
    `;
    btn.onclick = () => {
      showWorkspace();
      loadLevel(idx);
    };
    navEl.appendChild(btn);
  });

  document.getElementById("progress-text").textContent = `${doneCount} / ${LEVELS.length}`;
  document.getElementById("progress-fill").style.width = `${(doneCount / LEVELS.length) * 100}%`;
}

function updateDiffBadge() {
  const lvl = LEVELS[currentLevelIdx];
  const diff = countChangedLines(lvl.starterCode, editorEl.value);
  diffPillEl.textContent = `Diff: ${diff} / ${lvl.maxDiffLines} lines`;
  diffPillEl.classList.toggle("over-limit", diff > lvl.maxDiffLines);
}

function loadLevel(idx) {
  currentLevelIdx = idx;
  const lvl = LEVELS[idx];

  document.getElementById("level-badge").textContent = lvl.badge;
  document.getElementById("level-title").textContent = lvl.title;
  document.getElementById("filename-label").textContent = lvl.filename;
  document.getElementById("ticket-content").innerHTML = lvl.ticketHtml;
  document.getElementById("level-prompt-text").textContent = lvl.aiPrompt;

  // Hints
  const hintsEl = document.getElementById("hints-content");
  hintsEl.innerHTML = lvl.hints.map(h => `
    <details class="hint-box">
      <summary>${h.title}</summary>
      <p>${h.body}</p>
    </details>
  `).join("");

  // Bisect tab visibility
  const bisectTabBtn = document.getElementById("tab-bisect-btn");
  if (lvl.hasBisect) {
    bisectTabBtn.classList.remove("hidden");
    renderBisect(lvl);
  } else {
    bisectTabBtn.classList.add("hidden");
  }

  // Switch back to Ticket tab
  switchTab("ticket");

  // Load saved or starter code
  editorEl.value = savedState.code[lvl.id] || lvl.starterCode;
  updateDiffBadge();
  clearConsole("Ready. Click '▶ Run & View Logs' to reproduce the bug.");
  renderSidebar();
}

function renderBisect(lvl) {
  const container = document.getElementById("bisect-list");
  container.innerHTML = "";
  lvl.bisectCommits.forEach((c, i) => {
    const row = document.createElement("div");
    row.className = "bisect-item";
    row.innerHTML = `
      <div>
        <code>#${i + 1} ${c.id}</code> — <strong>${c.msg}</strong>
        <div class="muted small hidden" id="diff-${c.id}">${c.diff}</div>
      </div>
      <button class="btn btn-secondary btn-sm" id="btn-test-${c.id}">Test Commit</button>
    `;
    container.appendChild(row);
    row.querySelector(`#btn-test-${c.id}`).onclick = (e) => {
      const btn = e.target;
      btn.outerHTML = `<span class="bisect-status ${c.status === "good" ? "bisect-good" : "bisect-bad"}">${c.status.toUpperCase()}</span>`;
      row.querySelector(`#diff-${c.id}`).classList.remove("hidden");
    };
  });
}

function clearConsole(msg) {
  consoleEl.innerHTML = msg ? `<div class="log-line muted">${msg}</div>` : "";
}

function appendLog(text, cls = "") {
  const div = document.createElement("div");
  div.className = `log-line ${cls}`;
  div.textContent = text;
  consoleEl.appendChild(div);
  consoleEl.scrollTop = consoleEl.scrollHeight;
}

function compileUserFunction(code, exportName) {
  const logs = [];
  const fakeConsole = {
    log: (...args) => logs.push(args.map(a => typeof a === "object" ? JSON.stringify(a) : String(a)).join(" ")),
    warn: (...args) => logs.push("[WARN] " + args.join(" ")),
    error: (...args) => logs.push("[ERR] " + args.join(" "))
  };
  const wrapped = new Function("console", `${code}\nreturn typeof ${exportName} === "function" ? ${exportName} : null;`);
  const fn = wrapped(fakeConsole);
  if (!fn) throw new Error(`Could not find function '${exportName}'. Do not rename it.`);
  return { fn, logs };
}

// Actions
document.getElementById("btn-run-logs").onclick = async () => {
  const lvl = LEVELS[currentLevelIdx];
  clearConsole("");
  appendLog(`$ node ${lvl.filename} (Reproduction Case)`, "log-info");
  try {
    const { fn, logs } = compileUserFunction(editorEl.value, lvl.exportName);
    const out = await lvl.runRepro(fn);
    if (logs.length) {
      appendLog("--- console.log output ---", "muted");
      logs.forEach(l => appendLog("  " + l));
    } else {
      appendLog("(No console.log output — add logs to inspect runtime state)", "muted");
    }
    appendLog("--- Reproduction Result ---", "muted");
    appendLog(out, "log-warn");
  } catch (err) {
    appendLog("Runtime/Syntax Error: " + err.message, "log-fail");
  }
};

document.getElementById("btn-grade").onclick = async () => {
  const lvl = LEVELS[currentLevelIdx];
  clearConsole("");
  appendLog(`Running Auto-Grader for ${lvl.badge}...`, "log-info");

  const diff = countChangedLines(lvl.starterCode, editorEl.value);
  const diffPass = diff <= lvl.maxDiffLines;
  appendLog(
    `${diffPass ? "✓" : "✗"} Diff-size guardrail: ${diff} / ${lvl.maxDiffLines} lines changed`,
    diffPass ? "log-pass" : "log-fail"
  );

  try {
    const { fn } = compileUserFunction(editorEl.value, lvl.exportName);
    const results = await lvl.grade(fn);
    let allTestsPass = true;
    results.forEach(r => {
      if (!r.pass) allTestsPass = false;
      appendLog(`${r.pass ? "✓" : "✗"} ${r.name}`, r.pass ? "log-pass" : "log-fail");
    });

    if (allTestsPass && diffPass) {
      appendLog(`\n🎉 ${lvl.badge} PASSED! Minimal fix verified.`, "log-pass");
      savedState.completed[lvl.id] = true;
      saveState();
      renderSidebar();
    } else if (allTestsPass && !diffPass) {
      appendLog(`\n⚠️ Tests passed, but your diff is too large (${diff} lines). Remove extra logs/refactors to stay under ${lvl.maxDiffLines} lines.`, "log-warn");
    } else {
      appendLog(`\n✗ Some hidden regression tests failed. Check your edge cases.`, "log-fail");
    }
  } catch (err) {
    appendLog("Error: " + err.message, "log-fail");
  }
};

document.getElementById("btn-reset").onclick = () => {
  const lvl = LEVELS[currentLevelIdx];
  editorEl.value = lvl.starterCode;
  delete savedState.code[lvl.id];
  saveState();
  updateDiffBadge();
  clearConsole("Code reset to original state.");
};

document.getElementById("btn-clear-console").onclick = () => clearConsole("");

editorEl.addEventListener("input", () => {
  const lvl = LEVELS[currentLevelIdx];
  savedState.code[lvl.id] = editorEl.value;
  saveState();
  updateDiffBadge();
});

// Tabs
function switchTab(tabName) {
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t.dataset.tab === tabName));
  document.querySelectorAll(".tab-panel").forEach(p => p.classList.toggle("active", p.id === `panel-${tabName}`));
}

document.querySelectorAll(".tab").forEach(tab => {
  tab.onclick = () => switchTab(tab.dataset.tab);
});

document.getElementById("btn-copy-level-prompt").onclick = () => {
  navigator.clipboard.writeText(document.getElementById("level-prompt-text").textContent);
  const btn = document.getElementById("btn-copy-level-prompt");
  btn.textContent = "Copied!";
  setTimeout(() => (btn.textContent = "Copy Prompt"), 1500);
};

// Field Kit View
function showFieldKit() {
  document.getElementById("workspace-view").classList.add("hidden");
  document.getElementById("field-kit-view").classList.remove("hidden");
}

function showWorkspace() {
  document.getElementById("field-kit-view").classList.add("hidden");
  document.getElementById("workspace-view").classList.remove("hidden");
}

document.getElementById("btn-field-kit").onclick = showFieldKit;
document.getElementById("btn-back-to-course").onclick = showWorkspace;

function initFieldKit() {
  const promptsEl = document.getElementById("fk-prompts");
  promptsEl.innerHTML = FIELD_KIT_PROMPTS.map((p, i) => `
    <div class="prompt-card">
      <strong>${p.title}</strong>
      <pre style="margin-top:8px">${p.text}</pre>
      <button class="btn btn-secondary btn-sm" data-copy-idx="${i}">Copy Prompt</button>
    </div>
  `).join("");

  promptsEl.querySelectorAll("button").forEach(btn => {
    btn.onclick = () => {
      const text = FIELD_KIT_PROMPTS[btn.dataset.copyIdx].text;
      navigator.clipboard.writeText(text);
      btn.textContent = "Copied!";
      setTimeout(() => (btn.textContent = "Copy Prompt"), 1500);
    };
  });

  const checklistEl = document.getElementById("fk-checklist");
  checklistEl.innerHTML = CHECKLIST_ITEMS.map((item, i) => `
    <label class="check-item">
      <input type="checkbox" data-chk="${i}" ${savedState.checklist[i] ? "checked" : ""} />
      <span>${item}</span>
    </label>
  `).join("");

  checklistEl.querySelectorAll("input").forEach(inp => {
    inp.onchange = () => {
      savedState.checklist[inp.dataset.chk] = inp.checked;
      saveState();
    };
  });
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const isLight = theme === "light";
  document.getElementById("theme-toggle-icon").textContent = isLight ? "🌙" : "☀️";
  document.getElementById("theme-toggle-label").textContent = isLight ? "Dark Theme" : "Light Theme";
  document.getElementById("btn-theme-toggle").setAttribute("aria-pressed", String(isLight));
}

function currentTheme() {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

applyTheme(currentTheme());

document.getElementById("btn-theme-toggle").onclick = () => {
  const next = currentTheme() === "light" ? "dark" : "light";
  localStorage.setItem("bb_debug_theme", next);
  applyTheme(next);
};

window.matchMedia("(prefers-color-scheme: light)").addEventListener("change", (e) => {
  if (!localStorage.getItem("bb_debug_theme")) applyTheme(e.matches ? "light" : "dark");
});

// Boot
initFieldKit();
loadLevel(0);
