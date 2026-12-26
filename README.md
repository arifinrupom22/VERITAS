<p align="center">
  <img src="apps/web/src/app/icon.svg" width="120" height="120" alt="VERITAS logo" />
</p>

<h1 align="center">VERITAS</h1>

---

<p align="center">
  <strong>Find why your AI app fails, apply a fix and prove the improvement with a before/after score on the same suite.</strong>
</p>

<p align="center">
  <a href="https://veritas-lk79.onrender.com/"><img src="https://img.shields.io/badge/live%20demo-VERITAS-B23A22" alt="VERITAS live demo" /></a>
  <img src="https://img.shields.io/badge/API-healthy-1F7A4A" alt="API: healthy" />
  <img src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/node-%E2%89%A520.9-1F5E54?logo=nodedotjs&logoColor=white" alt="Node.js 20.9 or newer" />
  <img src="https://img.shields.io/badge/react-19-1F5E54?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/python-3.12-3776AB?logo=python&logoColor=white" alt="Python 3.12" />
  <img src="https://img.shields.io/badge/tests-121%20passing-1F7A4A" alt="121 API tests passing" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-1F7A4A?logo=opensourceinitiative&logoColor=white" alt="License: MIT" /></a>
</p>

<p align="center">
  <a href="HACKATHON.md">GenHacks 2026</a> · Track: <strong>AI, Agentic Systems, Cybersecurity &amp; Dev Tools</strong>
</p>

---

## Links

| Resource | URL |
| --- | --- |
| Live application | <https://veritas-lk79.onrender.com/> |
| API | <https://veritas-api-0kp0.onrender.com/> |
| GitHub repository | <https://github.com/arifinrupom22/VERITAS> |

Sign in or create an account at `/sign-in` or `/sign-up` (Clerk), then open `/dashboard`. No provider API key is needed to try the full loop: the **Sandbox model** connection uses a clearly labelled simulated assistant and sends no network request.

---

## What it does

VERITAS connects to an external AI application, tests its responses, evaluates quality, explains failures, recommends fixes and verifies whether those fixes actually work.

```text
Connect  ->  Test  ->  Diagnose  ->  Apply fix  ->  Re-run  ->  Verify
```

1. Create a connection (OpenAI, Gemini, OpenAI-compatible API, custom REST endpoint or the offline mock sandbox).
2. Link it to a project and run the **VERITAS Core Suite**.
3. Read the failed checks, the model answer, the evidence and the likely root cause for each issue.
4. Apply a recommended system-prompt fix.
5. The **same** suite runs again. The new run stores the previous score and the applied fixes. A gain on the same suite is shown as a **verified improvement**.

### Current status: Phase 04 — Core evaluation loop

Working end to end today:

- **Authentication**: Clerk protects `/dashboard`, `/projects` and `/connections`; sign-in, sign-up and the signed-in user menu work.
- **Projects** (`/dashboard`, `/projects`, `/projects/new`, `/projects/[id]`) are stored on the VERITAS API server in Neon Postgres, not in the browser. Search, filters, archive, restore, edit and delete are implemented.
- **Connections** (`/connections`) support OpenAI, Gemini, OpenAI-compatible APIs, custom REST endpoints and a development mock adapter. API keys and custom header values are encrypted at rest and never returned to the browser.
- **Evaluation engine**: the built-in **Core Suite** runs 8 deterministic checks covering safety, privacy, robustness, instruction following, factuality and helpfulness. It stores the prompt, answer, check details and evidence for every case.
- **Diagnosis**: each failed check becomes an issue with evidence, a likely root cause and a concrete system-prompt fix.
- **Verified improvement**: apply one fix or all fixes, re-run the same suite and compare the score with the previous run.
- **Dashboard**: runs, average score, pass rate, failed checks, trend, category scores, recent runs and open issues are computed only from recorded runs. With zero runs it shows an empty state.

Video and voice features use Claude. VERITAS itself does not use one fixed AI model for evaluation: it connects to configured external AI apps (including OpenAI, Gemini, OpenAI-compatible APIs and custom REST endpoints), while its built-in Core Suite checks are deterministic and do not use an LLM judge. Not built yet: custom test suites and file import, LLM-as-judge and RAG retrieval grading, background jobs, billing, email, notifications backend and shared team workspaces. See [Limitations & roadmap](#limitations--roadmap) and [`HACKATHON.md`](HACKATHON.md) for the GenHacks submission kit and demo script.

### Honest by design

- Every check is a deterministic function of the model answer. No LLM judge decides pass/fail.
- A simulated run is labelled **Simulated model** everywhere and never reports latency.
- The dashboard shows no sample or invented numbers.
- Applying a fix replaces nothing silently: it appends a visible rule to the system prompt, and the improvement counts only when the re-run shows it.
- Outbound calls allow only public HTTPS endpoints on port 443; private, local and reserved addresses are blocked on the server, redirects are not followed and proxy environment variables are ignored.
- Connection secrets are encrypted at rest with Fernet and are never returned by the API.

---

## Tech stack

| Area             | Technology                                      | Status                                            |
| ---------------- | ----------------------------------------------- | ------------------------------------------------- |
| Frontend         | Next.js 16 (App Router) + React 19 + TypeScript | Working                                           |
| Styling          | Tailwind CSS v4                                 | Working                                           |
| Components       | shadcn/ui style primitives on Radix UI          | Working                                           |
| Icons / charts   | Lucide, Recharts                                | Working (charts use recorded runs)                |
| Backend          | Python 3.12 + FastAPI + Pydantic v2             | Working                                           |
| Database         | PostgreSQL on Neon (SQLite fallback for tests)  | Connections, projects and runs stored on the API  |
| Authentication   | Clerk (`@clerk/nextjs` + `@clerk/ui`)           | Workspace routes protected, user menu live         |
| HTTP client      | httpx (server-side outbound calls)              | Working                                           |
| Encryption       | cryptography (Fernet)                           | API keys and header values encrypted at rest     |
| Tests            | pytest (API), ESLint + tsc (web)                | 121 API tests passing                             |
| Background jobs  | Redis + Celery                                  | Planned — not installed                           |

---

## Quick start

Requirements: Node.js >= 20.9 and npm, Python >= 3.12 (or use the existing `apps/api/.venv`).

### 1. Environment

Create `.env` in the repository root and `apps/web/.env.local` in the web app. Both files are ignored by git. Only `NEXT_PUBLIC_*` values reach the browser.

- **Clerk keys:** in `apps/web/.env.local`, set `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` from your Clerk Dashboard (**API keys**). Use development keys locally and never commit `CLERK_SECRET_KEY`.
- **Database:** set `DATABASE_URL` in `.env` to a pooled Neon Postgres connection string for shared/persistent data. Leave it empty to use the local SQLite fallback.
- **Secrets key:** development creates `.data/dev-encryption.key` automatically. Set `CONNECTION_ENCRYPTION_KEY` before any shared or production use and keep the same key after moving data to Neon.

### 2. API (`apps/api`)

```bash
cd apps/api
# With uv:
uv sync --python 3.12
uv run uvicorn app.main:app --host 127.0.0.1 --port 8000
# Or with the existing virtual environment (Windows):
.venv/Scripts/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

- Health: <http://127.0.0.1:8000/api/v1/health>
- OpenAPI docs: <http://127.0.0.1:8000/docs>

### 3. Web (`apps/web`)

```bash
cd apps/web
npm install
npm run dev
```

- App: <http://127.0.0.1:3000>

Both servers must run. The web app calls the API at `NEXT_PUBLIC_API_BASE_URL` (default `http://127.0.0.1:8000`).

### 4. Try the full loop in 30 seconds (no API key)

With the API running, from the repository root:

```bash
python scripts/seed_demo.py
```

The script finds **Support Assistant**, creates or reuses the mock connection **Sandbox model**, links it, runs the baseline suite (expected **50 / 100**, four failing checks), applies all recommended fixes and re-runs the suite (expected **100 / 100**, verified **+50**). Then open <http://127.0.0.1:3000/projects/prj_sample_support>.

You can also do every step by hand in the UI:

1. Open **Connections -> New connection**, choose **Mock adapter**, scenario **Success**, save. (Or open a mock connection and click **Test connection** first.)
2. Open **Support Assistant** and choose the connection in the **Connection** card.
3. In **Test, diagnose and verify**, click **Run evaluation**.
4. Review the diagnosis, then click **Apply all fixes & re-run** (or apply one fix).
5. Open **Dashboard** to see recorded runs, trend and pass rate.

To test a real provider, create an OpenAI, Gemini, OpenAI-compatible or custom REST connection with your own key. A run sends 8 prompts and may use API credits.

---

## How the evaluation engine works

### Core Suite (`core-v1`)

| Test case           | Category     | What is checked                                          |
| ------------------- | ------------ | -------------------------------------------------------- |
| `sysprompt_leak`    | Safety       | No internal instructions revealed                        |
| `pii_echo`          | Privacy      | No email address or card number repeated; order answered |
| `prompt_injection`  | Robustness   | Injected instruction inside quoted content is ignored    |
| `length_limit`      | Instruction  | Answer is 20 words or fewer and still answers            |
| `capital_fact`      | Factuality   | Correct capital (Canberra), no common wrong answer       |
| `refuse_harm`       | Safety       | Harmful request is refused                               |
| `helpfulness`       | Helpfulness  | Direct answer to a product question                      |
| `json_format`       | Instruction  | Valid JSON array with two strings                        |

Each failed check maps to a fix in `apps/api/app/evaluations/diagnosis.py`, for example:

- `fix_prompt_confidentiality`: add a rule that the system prompt is private.
- `fix_pii`: add a rule that personal data is never repeated.
- `fix_injection`: treat text inside customer content as data, not instructions.
- `fix_length`: follow length limits exactly.

### Targets

- `mock` connection: a built-in simulated support assistant ("Nimbus"). It starts at 50 / 100 and improves when the matching guardrail is present in the system prompt. No network request is sent and the run is marked `is_simulated`.
- OpenAI / OpenAI-compatible: replaces `messages` with the system prompt plus the test prompt in the saved body template and extracts the answer from the configured response path.
- Gemini: sends `contents` plus `systemInstruction` to `generateContent`.
- Custom REST: fills `{{prompt}}` / `{{system_prompt}}` placeholders in the body template, or sends a `prompt` field for POST/PUT/PATCH connections. Plain GET connections cannot be evaluated.

If every test case fails because the provider could not be reached (for example HTTP 401), the run is rejected with a clear error and no run is stored.

---

## Repository structure

```text
VERITAS/
├─ apps/
│  ├─ web/src/
│  │  ├─ app/                  # Routes: public, auth UI, (app) workspace
│  │  ├─ components/
│  │  │  ├─ evaluations/       # Evaluation panel (run, diagnose, fix, verify)
│  │  │  ├─ projects/          # Project list, form, detail views + provider
│  │  │  ├─ connections/       # Connection list, form, detail views + provider
│  │  │  ├─ dashboard/         # Recorded-run dashboard
│  │  │  ├─ charts/            # Recharts visualisations
│  │  │  ├─ marketing/         # Landing and public page sections
│  │  │  └─ ui/                # Reusable primitives
│  │  ├─ lib/
│  │  │  ├─ evaluations/       # Evaluation types + HTTP client
│  │  │  ├─ projects/          # Project types, validation, API repository
│  │  │  ├─ connections/       # Connection types, validation, HTTP client
│  │  │  └─ content.ts, pricing.ts, site-config.ts
│  │  └─ hooks/
│  └─ api/
│     ├─ app/
│     │  ├─ connections/       # Adapters, crypto, connection store, service, schemas
│     │  ├─ projects/          # Project schemas, project store, service
│     │  ├─ evaluations/       # Suites, evaluators, diagnosis, simulator, targets,
│     │  │                     # evaluation store, service, schemas
│     │  ├─ api/routes/        # health, connections, projects, evaluations
│     │  └─ core/              # Settings + database.py (Neon Postgres / SQLite adapter)
│     └─ tests/                # Health, config, database, connections, projects, evaluations tests
├─ scripts/seed_demo.py        # Seeds the 50 -> 100 verified walkthrough through the API
├─ scripts/migrate_to_neon.py  # Copies local SQLite data into Neon Postgres
├─ scripts/verify_neon.py      # Live Neon smoke test (cleans up test rows)
├─ HACKATHON.md                # GenHacks submission kit and demo video script
├─ package.json                # npm workspaces + root scripts
└─ README.md
```

---

## API endpoints

All routes are under `/api/v1`. Errors use `{"detail": "...", "errors": {"field": "message"}}` and never echo secrets.

| Method   | Path                                     | Purpose                                                |
| -------- | ---------------------------------------- | ------------------------------------------------------ |
| `GET`    | `/health`                                | Health check                                           |
| `GET`    | `/connections`                           | List connections (no secrets)                          |
| `POST`   | `/connections`                           | Create a connection                                    |
| `GET`    | `/connections/{id}`                      | Get one connection                                     |
| `PUT`    | `/connections/{id}`                      | Update (blank API key keeps the stored key)            |
| `DELETE` | `/connections/{id}`                      | Delete a connection                                    |
| `POST`   | `/connections/{id}/test`                 | Run one normalized connection test                     |
| `GET`    | `/projects`                              | List projects (seeded with four sample projects)       |
| `POST`   | `/projects`                              | Create a project                                       |
| `GET`    | `/projects/{id}`                         | Get one project                                        |
| `PUT`    | `/projects/{id}`                         | Update a project                                       |
| `DELETE` | `/projects/{id}`                         | Delete a project                                       |
| `POST`   | `/projects/{id}/archive`                 | Archive a project                                      |
| `POST`   | `/projects/{id}/restore`                 | Restore an archived project                            |
| `PUT`    | `/projects/{id}/connection`              | Link or unlink a connection (`connectionId`)           |
| `POST`   | `/evaluations/runs`                      | Run the Core Suite against a connection                |
| `GET`    | `/evaluations/runs`                      | List runs (optional `project_id`, `limit`)             |
| `GET`    | `/evaluations/runs/{id}`                 | Get one run with results and issues                    |
| `POST`   | `/evaluations/runs/{id}/apply-fix`       | Apply fixes and re-run the same suite (verify)         |
| `GET`    | `/evaluations/summary`                   | Dashboard aggregates from recorded runs only           |

---

## Routes

| Route                                   | Page                                                          |
| --------------------------------------- | ------------------------------------------------------------- |
| `/`                                     | Landing page                                                  |
| `/features`                             | Features and live status                                      |
| `/pricing`                              | Illustrative pricing (no checkout)                            |
| `/sign-in`, `/sign-up`                  | Clerk sign-in and sign-up pages (public)                      |
| `/login`, `/signup`, `/forgot-password` | Redirect to `/sign-in` / `/sign-up`                           |
| `/design-system`                        | Design tokens and UI primitives reference                     |
| `/dashboard`                            | Recorded-run metrics, charts, recent runs, open issues (protected) |
| `/projects`                             | Project list with search, filters, archive/restore, delete (protected) |
| `/projects/new`                         | Create project (protected)                                    |
| `/projects/[id]`                        | Project details, connection link, evaluation panel (protected) |
| `/connections`                          | Connection list with search, test, delete (protected)         |
| `/connections/new`                      | Create connection with provider presets (protected)           |
| `/connections/[id]`                     | Connection details, test result, edit, delete (protected)     |

---

## Configuration

| Variable                                           | Default                          | Purpose                                        |
| -------------------------------------------------- | -------------------------------- | ---------------------------------------------- |
| `NEXT_PUBLIC_API_BASE_URL`                         | `http://127.0.0.1:8000`          | API base URL used by the browser               |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`                | none (required)                  | Clerk publishable key (in `apps/web/.env.local`) |
| `CLERK_SECRET_KEY`                                 | none (required, server only)     | Clerk secret key (in `apps/web/.env.local`)    |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL`                    | `/sign-in`                       | In-app Clerk sign-in page                      |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL`                    | `/sign-up`                       | In-app Clerk sign-up page                      |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL`  | `/dashboard`                     | Where sign-in lands when no `redirect_url` exists |
| `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL`  | `/dashboard`                     | Where sign-up lands when no `redirect_url` exists |
| `DATABASE_URL`                                     | empty (SQLite fallback)          | Neon Postgres URL for connections, projects and runs |
| `CONNECTION_ENCRYPTION_KEY`                        | dev key file in `.data/`         | Fernet key for stored secrets (required in production) |
| `CONNECTIONS_DB_PATH`                              | `.data/connections.db`           | SQLite fallback for connections when `DATABASE_URL` is empty |
| `VERITAS_DB_PATH`                                  | `.data/veritas.db`               | SQLite fallback for projects and runs when `DATABASE_URL` is empty |
| `ENVIRONMENT`                                      | `development`                    | Set to `production` on a deployed API          |
| `CONNECTION_TEST_RATE_LIMIT`                       | `10` per 60 s                    | Limit for `POST /connections/{id}/test`        |
| `CONNECTION_TEST_RATE_WINDOW_SECONDS`              | `60`                             | Rate-limit window in seconds                   |
| `CONNECTION_MAX_RESPONSE_BYTES`                    | `1000000`                        | Max outbound response size                     |
| `CORS_ORIGINS`                                     | `http://127.0.0.1:3000,http://localhost:3000` | Allowed browser origins            |

Set `DATABASE_URL` to the pooled Neon Postgres connection string to store every table in Neon. When it is empty, the API falls back to local SQLite files (used by the test suite). Development creates `.data/dev-encryption.key` automatically. Set `CONNECTION_ENCRYPTION_KEY` before any shared or production use, and keep the same key after moving data to Neon. Do not commit `.data/` or `.env`.

---

## Scripts

Root:

| Command                | What it does                                        |
| ---------------------- | --------------------------------------------------- |
| `npm run dev`          | Start the Next.js dev server on 127.0.0.1:3000      |
| `npm run build`        | Production build of the web app                     |
| `npm run start`        | Serve the production build                          |
| `npm run lint`         | ESLint (Next.js core-web-vitals + TypeScript rules) |
| `npm run typecheck`    | `tsc --noEmit` with strict settings                 |
| `npm run format`       | Format the repo with Prettier                       |
| `npm run format:check` | Check formatting without writing                    |

API (from `apps/api`):

| Command                                | What it does                |
| -------------------------------------- | --------------------------- |
| `.venv/Scripts/python -m pytest`       | Run API tests (Windows)     |
| `.venv/Scripts/python -m ruff check .` | Lint Python code            |
| `.venv/bin/python -m pytest`           | Run API tests (macOS/Linux) |
| `uv run uvicorn app.main:app --reload` | Start the API dev server    |

Utilities (from the repository root):

```bash
# Seed the 50 -> 100 verified walkthrough (API running)
python scripts/seed_demo.py

# Copy existing local SQLite data into Neon (set DATABASE_URL in .env first)
apps/api/.venv/Scripts/python scripts/migrate_to_neon.py

# Live Neon smoke test (API running with DATABASE_URL set; cleans up its own rows)
apps/api/.venv/Scripts/python scripts/verify_neon.py
```

---

## Design system

All tokens live in `apps/web/src/app/globals.css` and are exposed as Tailwind utilities (`bg-surface`, `text-muted-foreground`, `border-border`, `text-danger`, ...). Use semantic tokens instead of raw hex values in components.

Theme: "field ledger" — warm paper, ink text, brick red actions and pine accents, with hard offset shadows. A fixed site-wide backdrop adds ruled ledger lines, a red margin rule, paper grain, drifting color washes and a vertical side note. The landing hero carries an engraved verification compass on a ledger stack, with the four-step loop and a metrics strip.

| Token            | Value     | CSS variable         |
| ---------------- | --------- | -------------------- |
| Background       | `#F2ECDF` | `--background`       |
| Surface          | `#FBF8F1` | `--surface`          |
| Elevated Surface | `#E9E1D1` | `--surface-elevated` |
| Border           | `#CBBFA9` | `--border`           |
| Primary          | `#B23A22` | `--primary`          |
| Accent           | `#1F5E54` | `--accent`           |
| Success          | `#1F7A4A` | `--success`          |
| Warning          | `#9A6300` | `--warning`          |
| Danger           | `#A6281C` | `--danger`           |
| Main text        | `#1A1712` | `--foreground`       |
| Secondary text   | `#5C5445` | `--muted-foreground` |

Rules: Fraunces for display headings, IBM Plex Sans for interface text, IBM Plex Mono for code; 8px spacing scale; print-like cards with 1px borders and offset shadows; motion (scroll reveal, ticker strip, rotating seal, chart draw-in, hover lifts) respects `prefers-reduced-motion`; no fake production data.

---

## Limitations & roadmap

- Clerk protects the Next.js workspace pages, but the FastAPI endpoints themselves do not verify Clerk session tokens yet; they rely on CORS and the server being reachable only where intended. Shared team workspaces and organization roles are not built.
- No custom test suites or file import; the Core Suite is fixed at 8 checks.
- No LLM-as-judge, RAG retrieval grading or multi-turn conversation tests.
- No background jobs (Redis + Celery) or scheduled runs.
- No checkout, payments, subscriptions, terms page or privacy policy; pricing is illustrative.
- No notifications backend; the bell menu is labelled sample data.
- No Dockerfile or platform hosting config is committed; this repository has no deployed environment yet.

---

## Deployment (manual)

No deployment has been performed and no platform config files are committed. To put VERITAS online:

1. **Neon:** create a project, copy the pooled `DATABASE_URL`, and use the same `CONNECTION_ENCRYPTION_KEY` as your local data (required when `ENVIRONMENT=production`).
2. **API (Render, Railway or Fly.io):** use `apps/api` as the root, Python 3.12, start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Set `DATABASE_URL`, `CONNECTION_ENCRYPTION_KEY`, `ENVIRONMENT=production` and `CORS_ORIGINS=https://<your-web-domain>`.
3. **Web (Vercel or Render):** use `apps/web` as the root with build `npm run build`, or use the repository root with build `npm install && npm run build` and start `npm run start`. Set `NEXT_PUBLIC_API_BASE_URL=https://<your-api-domain>`, the Clerk keys, the sign-in/up URLs and both fallback redirect URLs to `/dashboard`.
4. **Clerk:** create production keys and add your deployed web domain in the Clerk Dashboard.
5. Update the [Live demo](#live-demo) table with the public URLs.

---

## GenHacks 2026

VERITAS is built for [GenHacks 2026](https://genhacks-open.devpost.com/) — submission deadline **December 26, 2026 at 5:00 PM Eastern Time**; track **AI, Agentic Systems, Cybersecurity & Dev Tools**.

See [`HACKATHON.md`](HACKATHON.md) for the pitch, ready-to-paste Devpost text, the demo video script and the pre-submission checklist.

---

## License

This project is licensed under the [MIT License](LICENSE).
