# GenHacks 2026 — Submission kit for VERITAS

**Hackathon:** [GenHacks](https://genhacks-open.devpost.com/) (Devpost, virtual, students 13+)
**Submission deadline:** December 26, 2026 at 5:00 PM Eastern Time (Dec 27, 3:30 AM IST)
**Track:** **AI, Agentic Systems, Cybersecurity, and Dev Tools**
**Project:** VERITAS — AI Testing, Diagnosis and Improvement Platform

> Judging criteria (all 25%): **Impact**, **Technical execution**, **Creativity**,
> **Presentation**. This kit gives you ready text for the project page, the video script and a
> checklist.

---

## 1. Elevator pitch (one line)

**VERITAS tests an AI app, finds why it fails, proposes a fix and proves the fix works with a
before/after score on the same suite.**

## 2. What to paste on the Devpost project page

### Short description (tagline)

> Test. Diagnose. Improve. Verify. VERITAS finds AI failures, explains the root cause and
> proves that the fix works.

### Inspiration

Teams ship AI chatbots and agents with no evidence that a prompt change made things better or
worse. Existing evaluation tools give a score, but not the reason or a verified fix. We wanted a
loop that a solo developer or a student team can run locally: test, diagnose, apply a fix and
prove the improvement in one place.

### What it does

VERITAS connects to an external AI application and runs the **VERITAS Core Suite**: eight
deterministic checks covering safety (system-prompt leak, harmful request), privacy (personal
data in the answer), robustness (prompt injection inside user content), instruction following
(word limit, JSON format), factuality and helpfulness.

For every failed check, VERITAS shows the prompt, the model answer, the failed check with its
reason, the likely root cause and a concrete fix (a system-prompt rule). One click appends the
fix, re-runs the **same** suite and records the previous score. The improvement is shown as a
verified gain. The dashboard shows only recorded runs: total runs, average score, pass rate,
failed checks, trend, category scores, recent runs and open issues.

A built-in **mock sandbox model** starts at 50/100 and improves to 100/100 when the guardrails
are added, so judges can try the full loop offline in under a minute with no API key. Real
providers (OpenAI, Gemini, OpenAI-compatible APIs and custom REST endpoints) use the same
suite and evaluators.

### How we built it

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, shadcn/ui style
  primitives on Radix UI, Clerk authentication for the workspace, Lucide icons, Recharts.
- **Backend:** Python 3.12, FastAPI, Pydantic v2, httpx, Neon Postgres (SQLite fallback for tests).
- **Security:** Fernet encryption for API keys and header values; secrets are never returned to
  the browser; outbound calls allow only public HTTPS endpoints on port 443 (DNS resolution is
  checked, private/local/reserved addresses are blocked, redirects are not followed, proxies are
  ignored).
- **Evaluation engine:** deterministic per-case evaluators in
  `apps/api/app/evaluations/evaluators.py`; diagnosis and fix library in `diagnosis.py`; targets
  for OpenAI, Gemini, custom REST and the simulated sandbox in `targets.py`.
- **Data:** connections, projects and evaluation runs in Neon Postgres via `DATABASE_URL` (encrypted secrets copied with the same Fernet key). Local SQLite files are only the offline/test fallback.
- **Tests:** 121 API tests (pytest with a mock HTTP transport, no real network calls), ESLint,
  strict TypeScript and a production Next.js build.

### Challenges we ran into

- Keeping results honest: no LLM judge decides pass/fail, and simulated runs are labelled and
  never mixed with real provider timing.
- Making the fix verifiable: every re-run stores the parent run, the applied fixes and the
  previous score, so a score change is attributed to a concrete change on the same suite.
- Safe outbound calls: provider endpoints are user-supplied, so the server blocks private and
  local addresses and never follows redirects.

### What we learned

A useful evaluation tool is not only a score. Teams need the evidence and a change they can
apply and re-test. A deterministic suite plus explicit diagnosis makes AI quality work
repeatable and easy to explain to a reviewer.

### What's next

Custom test suites and file import, LLM-as-judge and RAG retrieval grading, shared team
workspaces, scheduled runs with background jobs, and deployment.

### Built with

`next.js` · `react` · `typescript` · `tailwindcss` · `radix-ui` · `clerk` · `lucide` · `recharts` ·
`python` · `fastapi` · `pydantic` · `httpx` · `postgresql` · `neon` · `cryptography` · `pytest` · `ruff` ·
`uv`

### AI tools / templates used (rules require listing them)

- **Freebuff** (AI coding agent) was used to help build and check the project.
- No third-party template was used; the UI kit and design tokens are part of this repository.
- Open-source libraries are listed under "Built with".

### Try it

```bash
# Terminal 1 — API
cd apps/api
.venv/Scripts/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000

# Terminal 2 — Web
cd apps/web
npm run dev

# Terminal 3 (optional) — seed the 50 -> 100 demo through the API
python scripts/seed_demo.py
```

Open <http://127.0.0.1:3000>, sign up or log in with Clerk, then open the workspace. No provider
API key is needed for the mock sandbox connection.

---

## 3. Demo video script (max 3 minutes, YouTube or Vimeo with embedding on)

Record at 1280x720 or 1080p, browser zoom 100%. Pre-run `python scripts/seed_demo.py` or keep
the demo clean and run it live. Show the real UI.

| Time        | Screen                                        | What to say / do                                                                                         |
| ----------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| 0:00 – 0:15 | Landing page (`/`)                            | "This is VERITAS. It tests an AI app, finds why it fails, proposes a fix and proves the fix works."      |
| 0:15 – 0:35 | Sign in (`/sign-in`) → Dashboard (`/dashboard`) | Sign in with Clerk, land on the dashboard. Show recorded metrics. "Every number here comes from real recorded runs, not sample data." |
| 0:35 – 1:00 | Project → Support Assistant, Connection card  | Show linked connection "Sandbox model". Open **Connections** and show **Test connection** works.      |
| 1:00 – 1:30 | Project page → **Run evaluation**             | Click **Run evaluation**. Score appears: **50 / 100**, 4 of 8 checks failed. Mention it is a simulated     |
|             |                                               | sandbox model, labelled, no API key.                                                                     |
| 1:30 – 2:00 | Diagnosis list                                | Open one issue: evidence, likely cause and the proposed system-prompt rule. Mention 3 high-severity      |
|             |                                               | failures: system-prompt leak, personal data echo, prompt injection.                                      |
| 2:00 – 2:25 | **Apply all fixes & re-run**                  | Click it. New run: **100 / 100**, "Verified +50 points", applied fixes listed, run history shows both.   |
| 2:25 – 2:40 | Open a test case row                          | Show the prompt, the model answer and each deterministic check with its reason.                          |
| 2:40 – 3:00 | Dashboard again + README/architecture         | "The dashboard now shows 2 runs, average 75, pass rate 75%. Connections are encrypted, private hosts are |
|             |                                               | blocked, 121 API tests pass. Real providers like OpenAI and Gemini use the same suite." Close on pitch.   |

Keep the video under 3:00. Do not show `.env`, keys or terminal history with secrets.

---

## 4. Judging criteria — how VERITAS maps

| Criterion (25%)      | Evidence to show                                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Impact               | Real problem: teams change prompts without proof. VERITAS gives evidence, a root cause and a verified gain.           |
| Technical execution  | Full stack works: FastAPI + Neon Postgres + encrypted secrets + SSRF protection + deterministic evaluators + Next.js UI + |
|                      | 121 tests + production build. Real providers and sandbox both run the same suite.                                     |
| Creativity           | The diagnosis → one-click fix → re-run → **verified improvement** loop with before/after score on the same suite.     |
| Presentation         | Distinct "field ledger" look (warm paper, ink, brick red, Fraunces + IBM Plex, motion), clear labels ("Simulated model", "Verified +50 points"), dashboard from recorded runs, this kit. |

## 5. Pre-submission checklist

- [ ] Upload the demo video (under 3 minutes, embedding enabled) to YouTube or Vimeo.
- [ ] Push the code to a **public** GitHub repository and put the link on Devpost.
- [ ] Add the project description, built-with tags and AI-tools list from section 2.
- [ ] Choose the track **AI, Agentic Systems, Cybersecurity, and Dev Tools**.
- [ ] Add every team member to the project on Devpost.
- [ ] Submit before **December 26, 2026, 5:00 PM Eastern Time**. Late entries are not judged.
- [ ] Optional: deploy the project on **Deployxa** and opt in for the "Best Use of Deployxa"
      prize (requires a Deployxa account; not configured in this repo).
- [ ] Optional: add a few screenshots (dashboard, diagnosis list, verified 100/100 run) to the
      Devpost page.

## 6. Honest limits (say this if judges ask)

- Clerk sign-in protects the workspace pages; the FastAPI endpoints do not verify Clerk tokens yet.
  Billing and email are not built, and workspaces are shared by every signed-in user.
- The Core Suite is fixed at eight deterministic checks. Custom suites, LLM judges and RAG
  grading are on the roadmap.
- The mock connection uses a clearly labelled simulated model for an offline demo. Real
  providers use the same evaluators on real model answers, but a prompt fix is not guaranteed to
  raise the score for every model.
- Data lives in Neon Postgres through the API (local SQLite fallback for tests); there is no background job worker yet.
