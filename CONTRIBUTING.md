# Adding a New Debugging Level

All levels live in the `LEVELS` array inside `app.js`. No build step is required.

To add a new level:
1. Open `app.js` and append a new object to `LEVELS` with:
   - `id`, `badge`, `title`, `skill`, `filename`, `maxDiffLines`
   - `ticketHtml` (realistic bug report)
   - `hints` (3 progressive tiers)
   - `aiPrompt` (targeted investigation prompt)
   - `starterCode` (the buggy function)
   - `runRepro(fn)` (can be sync or `async`)
   - `grade(fn)` (returns array of `{ name, pass }`; can be sync or `async`)
   - `exportName` (exact function name to extract)
2. Update the initial `0 / N` counter in `index.html`.
3. Open `index.html` in your browser to test both `▶ Run & View Logs` and `✓ Run Auto-Grader`.
