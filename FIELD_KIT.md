# AI Debugging Field Kit

Keep this open beside your editor whenever you debug unfamiliar, legacy, or AI-generated code.

## The 4 Core Prompts

### 1. Targeted Instrumentation (Don't Fix Yet)
> Here is the symptom: [input, expected output, actual output]. Don't write a fix yet. Suggest 3–4 strategic `console.log` statements or breakpoints to narrow down where the state goes wrong.

### 2. Concrete Data Tracing
> Given exact input `[paste JSON]`, trace step-by-step through this function and list the value of every key variable at each branch until it returns.

### 3. Isolate Into a Fast Test
> Write a minimal, self-contained unit test that isolates `[functionName]` and mocks its dependencies so I can reproduce this failure in under 1 second.

### 4. Side-Effect Map + Minimal Diff
> List all side effects in this function (DB writes, cache, network calls, global state). Then give me the smallest possible diff that fixes only the root cause without refactoring.

---

## 5-Point Pre-Merge Sanity Checklist
- [ ] Did I reproduce the failure locally before asking AI for a fix?
- [ ] Did I verify the root cause with real logs or a debugger (not just AI's guess)?
- [ ] Are all existing side effects (DB writes, emails, cache, logs) still intact?
- [ ] Is the diff minimal (no unrequested 80-line refactors)?
- [ ] Did I leave behind a regression test that fails without my fix and passes with it?
