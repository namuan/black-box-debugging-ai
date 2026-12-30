# Black-Box Debugging with AI

A 100% client-side, zero-server interactive course that teaches developers how to debug unfamiliar, legacy, or AI-generated code systematically—using targeted logging, concrete tracing, binary search (`git bisect`), side-effect mapping, and minimal diffs.

## Curriculum (5 Interactive Labs)
1. **The Silent Swallower** (`src/webhookHandler.js`) — Targeted `console.log` instrumentation.
2. **The Lying Variable** (`src/cartPricing.js`) — Concrete input tracing & object mutation.
3. **The Flaky Regression** (`src/subscription.js`) — Interactive Git Bisect simulator.
4. **The Side-Effect Trap** (`src/cancelService.js`) — Side-effect mapping & minimal diffs.
5. **The Stale Response** (`src/searchWidget.js`) — Asynchronous race conditions.

## Built-In Guardrails
- **In-Browser Auto-Grader:** Runs hidden regression tests directly in the browser.
- **LCS Diff-Size Guardrail:** Fails submissions that exceed the per-level line diff limit, preventing whole-file AI rewrites.
- **Progressive 3-Tier Hints & Prompt Builder:** Guides learners without spoiling the root cause.
- **AI Field Kit:** Built-in prompt cards and a persistent 5-point Pre-Merge Sanity Checklist (also available in `FIELD_KIT.md`).

## Quick Setup for GitHub Pages

```bash
# 1. Unzip this repository and enter the folder
cd black-box-debugging-ai

# 2. Initialize Git and push to a new GitHub repository
git init
git add .
git commit -m "Initial commit: Black-Box Debugging with AI course"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo-name>.git
git push -u origin main
```

Then enable GitHub Pages:
1. Open your repository on GitHub and go to **Settings → Pages**.
2. Under **Build and deployment → Source**, select **GitHub Actions** (the included `.github/workflows/deploy-pages.yml` will auto-deploy on every push to `main`).
3. Your course will be live at `https://<your-username>.github.io/<your-repo-name>/`.

## Local Preview
No build step or server is required—just open `index.html` directly in any browser, or run:

```bash
python3 -m http.server 8000
```
