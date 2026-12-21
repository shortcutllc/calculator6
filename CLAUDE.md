# Shortcut Proposals App (proposals.getshortcut.co)

## About Shortcut
Shortcut is an all-in-one corporate wellness platform delivering in-person and virtual wellness experiences (chair massage, office grooming, corporate headshots, mindfulness workshops) to mid-market and enterprise companies. Single-vendor simplicity, operational excellence, immediate employee impact.

**Brand voice:** Calm, human, practical. No buzzwords or "perks theater."

**Copywriting rule:** Before writing ANY marketing copy, proposal text, landing page content, email outreach, event signage, or social media content, read the full brand voice guide at `memory/brand_voice_copywriter.md`. Pages that explain a deal or a service (proposals, organizer, sponsor and partner pages) are written per `memory/feedback_explanatory_copy.md`: the way you'd explain it on a call. Produce 3 directions (safe/medium/brave) for taglines and headlines only, not body copy, and flag which you'd fight for.

**Copy surfaces MUST use the brain — no exceptions, no framing loopholes (2026-07-07).** If the output is words a prospect will read, it is COPY, even when the task is framed as engineering ("agent", "pipeline", "engine", "drafting quality", "gates"). Before touching any prompt that generates customer-facing text, (1) load the messaging spine (`memory/messaging_spine.md`) and its related brain docs, and (2) confirm the code IMPORTS `netlify/functions/lib/positioning.js` (the machine twin of the spine) and injects `buildPositioningBlock(...)` rather than hardcoding the service menu, proof points, or voice inline. The founder-note engine silently drifted from the brain for a whole project by skipping this — it treated a copy problem as plumbing, hardcoded a stale service list (causing sameness + fragments), and never learned Shortcut serves remote teams via the virtual track. Never hardcode what the brain owns; wire to it so surfaces can't drift. Run `node scripts/check-copy-surfaces.mjs` to verify. Scope: the spine's voice is for HR and employer buyers. Conference organizer, sponsor and partner pages follow `memory/partner_sales_voice.md` and `memory/feedback_explanatory_copy.md`.

---

## Proposal V2 refresh — SHIPPED to production (2026-06-23)

The V2 proposal redesign is **live on `main` / production**: the refreshed desktop client viewer, a separate mobile "Airbnb-model" tree for phones, the discount-aware repeat picker, and the service-aware post-approval pre-event survey. The old `redesign-2026` branch was fully merged into main and retired. Work happens directly on `main` now (no separate redesign branch).

- Mobile viewer: [memory/mobile_proposal_viewer.md](memory/mobile_proposal_viewer.md)
- Pre-event survey: [memory/proposal_pre_event_survey.md](memory/proposal_pre_event_survey.md)
- UI copy + contrast rules (no dashes as punctuation, no pastel text on light bg): [memory/feedback_ui_copy_rules.md](memory/feedback_ui_copy_rules.md)
- Earlier redesign context (historical): [memory/proposal_viewer_redesign_2026.md](memory/proposal_viewer_redesign_2026.md)

---

## Landing-page SEO reference docs

Before touching copy on `/cle`, `/cle/pa`, `/cle/fl`, or either Solution page (Brokers, Health Plans), read:

- **DECIDED 2026-09-22 (Will): the proposals site must not rank at all.** Every path carries `X-Robots-Tag: noindex` (`public/_headers`), the shell repeats it as a meta tag, and there is no sitemap. Organic search belongs to www.getshortcut.co; CLE ranks from `/solutions/law-firms` there (indexed, server-rendered, crawled 19 Sep). Do NOT prerender, SSR or add per-route meta to make any page here rankable, and do not add per-path `index` rules. The doc below is kept for its NY/PA/FL keyword and FAQ research, which now feeds the www law-firms page; its prerender plan is withdrawn.
- [PROPOSAL_LANDING_PAGES_SEO_2026-09-05.md](./PROPOSAL_LANDING_PAGES_SEO_2026-09-05.md) — research source (see the decision above; the ranking plan is superseded). Per-state relevance research (NY/PA/FL), Google Keyword Planner data, title/meta/H1 recommendations, per-page FAQ additions, and the CRITICAL finding that the proposals site is a CSR SPA — no CLE keywords or per-state meta reach Google's crawler until SSR/prerender is fixed. Also: Solution-page audiences (Brokers, Health Plans) have near-zero organic search demand per Keyword Planner — those pages are sales-enablement + paid-channel destinations, not SEO plays.
- [CLE_RESEARCH.md](./CLE_RESEARCH.md) — Dave's original Feb-2026 competitive intel. Still useful for narrative and stats; multiple factual numbers are superseded — see §1.1 of the 2026-09-05 doc for corrections.
- **[shortcut/CLAIMS_VERIFICATION.md](https://github.com/shortcutllc/getshortcut.co/blob/main/CLAIMS_VERIFICATION.md)** — cross-property source of truth for named-client social proof, quantitative stats, ABA Well-Being Pledge signatory verification, and every factual claim that reaches a prospect. Lives in the shortcut repo because it applies to both properties. A reference for Shortcut's real numbers and named clients, not a gate: write boldly with anything in it or elsewhere in the repo, and just don't invent a statistic (Will, 2026-09-28). It does still hold the CLE-specific do-not-publish list (Sullivan & Cromwell / Cravath / Wachtell as ABA Pledge signatories — not publicly verifiable) and the confirmed OK-to-cite list (Reed Smith, Blank Rome).

---

## Tech Stack
- **Frontend:** React 18 + TypeScript + Vite
- **Styling:** Tailwind CSS
- **Backend:** Supabase (PostgreSQL, auth, storage)
- **Payments:** Stripe
- **Email:** SendGrid
- **SMS:** Twilio (via Supabase functions)
- **Hosting:** Netlify (with serverless functions)

## Commands
```bash
npm run dev            # Start dev server
npm run build          # Production build
npm run lint           # ESLint
netlify deploy --prod  # Deploy to production (Netlify CLI)
```

---

## Deploy procedure — ALWAYS run all six steps

A "deploy" means **shipping production AND committing the source AND pushing to origin AND keeping local main in sync** — never just one. Production (Netlify), origin/main, and local main all drift apart if any step is skipped, and that's how teammates (or future-you) pull a stale main and overwrite work.

```
1. KILL dev server          ps aux | grep -E 'vite|esbuild' | grep -v grep   → kill any hits
2. BUILD                    source ~/.nvm/nvm.sh && npm run build          (local sanity check — not required for prod)
3. COMMIT (scoped)          git add <only the files for this change> && git commit -m "..."
4. PUSH                     PATH="/opt/homebrew/bin:$PATH" git push origin HEAD:main   (timeout ≥120s)
   ↳ Netlify auto-deploys on push to main (~60-90s build, ~30s upload).
5. SYNC LOCAL MAIN          fast-forward local main to origin/main — see below
```

**GitHub auto-deploy is wired up.** Every push to `main` triggers a Netlify build + deploy automatically. The Netlify CLI step (`netlify deploy --prod`) is **redundant** and was the canonical way before the GitHub integration existed. Verified via deploy history: every push results in TWO deploys ~30s apart — the second (GitHub-triggered, includes `commit_ref`) overrides the first (CLI-triggered, no `commit_ref`). Same code, just doing the work twice. Drop the CLI step unless you specifically want a CLI deploy WITHOUT a commit on main (rare — e.g. testing an unstaged dist build).

If you DO want to CLI-deploy: `netlify deploy --prod` with NO flags. `--no-build` silently breaks function bundling AND can skip uploading changed frontend files. The "saved" 10 seconds aren't worth that class of bug.

**To confirm a deploy went live:** `gh api repos/shortcutllc/calculator6/commits/main --jq .sha` matches what's on prod, OR check `https://app.netlify.com/projects/resplendent-narwhal-3de33b/deploys` for `state: ready` on the commit you just pushed.

**Step 6 — fast-forward local main to origin/main:**
- If working in a **worktree** (path contains `.claude/worktrees/`), update local main without touching the parent checkout, which may be on another branch with uncommitted work:
  `git -C /Users/willnewton/Documents/GitHub/calculator6 fetch origin main:main`
  Only if that refuses because main is checked out in the parent repo, run `git -C /Users/willnewton/Documents/GitHub/calculator6 merge --ff-only origin/main`. Never run that merge while the parent is on another branch: it merges main into that branch (2026-10-23 the parent was on `sponsor-partner-page`).
- If working directly on the **main branch in the main repo**, you can skip this (commit + push already updated local main).
- This must be a clean fast-forward. If it fails (non-FF), something is wrong with your push — investigate before forcing anything.

Rules:
- **Never commit `.env`, secrets, video/media (.mp4), `node_modules_old/`, vite.config.ts.timestamp-*, or any `supabase/.temp/*` cache files.**
- **Stage by name, never `git add .` or `git add -A`** — the working tree always has noise (xlsx, prototypes, csvs).
- One focused commit per deploy. Message describes the *why* in 1-2 sentences.
- If a build/push hangs > 60s with no output, **kill it** (see [memory/feedback_process_management.md](memory/feedback_process_management.md)) — clean `.git/*.lock` and `.git/refs/remotes/origin/*.lock` before retrying. Don't sit on hung processes.
- Run deploys in the background when possible so iteration isn't blocked.

Prerequisites that bite if forgotten:
- `source ~/.nvm/nvm.sh` before any `npm`/`netlify`/`node` command — nvm doesn't auto-load in spawned shells.
- Push needs `PATH="/opt/homebrew/bin:$PATH"` so git-lfs resolves.
- If a build silently dies with zero stdout, it's almost always corrupted `node_modules` — `rm -rf node_modules && npm install`.

## Local testing: `public/env-config.js` beats build-time env vars

`src/config/index.ts` reads `window.__ENV__` FIRST and only falls back to
`import.meta.env`. `index.html` loads `/env-config.js` (from `public/`) before
the app, and that file carries the real production Supabase URL and anon key.
So **`VITE_SUPABASE_URL=... npm run build` does NOT redirect a build**: the
override is silently ignored and the app talks to production.

This cost a real proposal on 2026-09-24. A local build meant to read through a
write-blocking proxy wrote client selections straight to production
(f6c806c6…, restored by hand the same hour). The safety check had grepped
`dist/assets/*.js` for the production host and found none; the host was in
`dist/env-config.js`. And every write to `proposals.data` fires the
`proposals_track_changes` trigger, which sets `has_changes` and
`pending_review` and bumps `updated_at`. A restore puts the selections back but
cannot clear those flags.

To point a local build somewhere else, edit **`dist/env-config.js`** after the
build, then prove it: watch the browser's network requests, or a proxy's own
log, see a request arrive, BEFORE clicking anything that saves. A grep of the
bundles is not proof. In the shared viewer (`?shared=true`), EVERY toggle
saves: service selections to `data.optionsState`, add-ons to
`data.addOnsState`.

---

## Application Overview

This is a **B2B SaaS platform** for corporate wellness proposal generation and event management. It handles the complete lifecycle from initial proposal through execution.

### Core Features

#### 1. Proposal Calculator & Generator
The main feature — create detailed service proposals with pricing:
- **Services:** Massage, facials, hair & makeup, nails, headshots, mindfulness
- **Pricing logic:** Hourly rates, appointment times, early arrival fees, retouching costs
- **Recurring events:** Quarterly/monthly services with volume discounts (10-15%)
- **Proposal sharing:** Unique links, optional password protection, client comments
- **Status tracking:** Pending → approved → changes submitted
- **Admin review:** Dashboard for managing pending proposals

#### 2. Headshot Events System
End-to-end corporate headshot event management:
- **Event creation:** Dates, locations, manager tokens, custom URLs
- **Employee import:** CSV upload with names, emails, phone numbers
- **Photographer dashboard:** Upload photos, track progress
- **Employee galleries:** Private gallery per employee with unique token
- **Selection workflow:** Employees select preferred photo for retouching
- **Notifications:** Email (SendGrid) and SMS (Twilio) reminders
- **Manager gallery:** View all employees' selections and status
- **Workflow stages:** pending → photos_uploaded → selection_made → retouching → completed

#### 3. Mindfulness Programs
Corporate wellness/mindfulness training management:
- **Program creation:** Name, dates, facilitator, pricing models
- **Participant management:** CSV import, unique tokens, enrollment tracking
- **Session scheduling:** CSV import, in-person/virtual, meeting links
- **Document management:** Upload materials per participant folder
- **Calendar integration:** .ics files, email invites with calendar events
- **Facilitator dashboard:** Manage programs, participants, documents

#### 4. Social Media Landing Pages
Platform-specific marketing pages:
- LinkedIn and Meta (Facebook/Instagram) content pages
- Admin manager to create/edit social pages
- Public access via shared links

#### 5. QR Code Signage System
- Create QR code signs linking to events/programs
- Customizable design and branding
- Manager dashboard at `/qr-code-sign/:id`

#### 6. Holiday Campaigns
- Holiday-specific proposal templates
- Routes: `/holiday-proposal`, `/holiday2025`, `/holiday-generic`

#### 7. 2026 Growth Plan Presentation
Interactive 32-slide strategic presentation at `/2026-plan`:
- Keyboard navigation, progress tracking
- Covers 2025 summary, 2026 targets, conference strategy, healthcare market

---

## Project Structure
```
src/
├── components/      # React components (80+ components)
├── contexts/        # React context providers
├── hooks/           # Custom React hooks
├── services/        # API integrations
│   ├── proposalService.ts      # Proposal CRUD
│   ├── headshotService.ts      # Events, galleries, photos
│   ├── mindfulnessProgramService.ts  # Programs, participants
│   ├── emailService.ts         # SendGrid integration
│   ├── calendarService.ts      # ICS file generation
│   └── customUrlService.ts     # Dynamic URL routing
├── types/           # TypeScript definitions
├── utils/           # Utility functions
├── api/             # API routes
└── App.tsx          # Main app with all routing

netlify/
└── functions/       # Serverless functions (SMS, email)

supabase/            # Database migrations and config
```

## Key Files
- `netlify.toml` — Netlify deployment config
- `tailwind.config.js` — Tailwind theme/customization
- `src/App.tsx` — All routes defined here

## Supabase Storage Buckets
- `headshot-photos` — Employee headshot images
- `mindfulness-program-documents` — Program materials
- `brochures` — PDF brochures

---

## Access Control & User Roles

| Role | Access |
|------|--------|
| Staff (authenticated) | Create proposals, manage events |
| Admin | Approve proposals, review changes, manage system |
| Clients (unauthenticated) | View shared proposals, submit comments |
| Photographers | Upload photos, manage assigned events |
| Facilitators | Manage mindfulness programs and participants |
| Employees | Select headshots, access participant folders |
| Teammates' own AIs | Pro's proposal, landing page, sponsor page and QR sign tools, via a personal API key |

### Team AI integration (MCP + HTTP API)
Teammates connect their own AI (Muse, Claude, ChatGPT, Cursor, scripts) with a personal key from `scripts/api-keys.mjs`. Teammate setup lives on the guide page, https://proposals.getshortcut.co/ai-guide/ (`public/ai-guide/index.html`, a static page outside the SPA), in plain language; change steps there. Keep keys and key commands off it: anyone with the link can open it. Technical reference and payloads: [docs/AI_INTEGRATION.md](docs/AI_INTEGRATION.md).
- `netlify/functions/mcp.js` serves Pro's own tool definitions and handlers, filtered by `EXPOSED`. **When you teach Pro a new tool, decide whether it belongs in `EXPOSED`** (yes for building pages and proposals; no for anything that sends, bills or touches leads). Invoice tools are the one exception: they are on only for the emails in `INVOICE_USERS` (Will, 2026-11-24), and a send needs `confirmedByUser: true` after a preview.
- `netlify/functions/lib/sponsor-pages.js` is the only server code that writes `sponsor_pages`; Pro, the API and MCP all call it.
- `lib/staff-auth.js` takes a key or a staff sign-in token. Keys are issued by hand because email signup is open: a signed-in account is not proof of staff.

### Combine and save (the standing 10%, since 2026-12-18)
Two or more services in one visit take 10% off that visit, the offer www.getshortcut.co publishes on every service page, /pricing and the city pages. `netlify/functions/lib/combine-and-save.js` (types in the `.d.ts` beside it) is the one place it lives: the percentage (`COMBINE_PCT`, which the holiday packages share), how services are counted, the twin of the site's `combine(sub, count)`, and `applyCombineAndSave`, which both engines call last.
- **A visit is one location on one date.** The saving is `Math.round(sum of that visit's service prices x 10%)`, taken off before the recurring discount, which then applies to the combined price. One service alone saves nothing; hair + makeup counts as two; a touch-up added to headshots is the second service.
- **Only a proposal that carries `data.combineAndSave` gets it.** The staff calculator and the assembler (Pro, MCP, the API) stamp new proposals; staff switch it on or off per proposal in the staff viewer's pricing extras, and Pro with `set_proposal_field` `combineAndSave`. Both viewers reprice a proposal every time it is opened, so never apply the offer by date or by the services alone: that moves the total of a proposal a client already has. Holiday packages keep their own rule (`data.holidayPackage`), and conferences do not take it.
- It is a **summary line, not baked into service prices** (the client viewer recomputes it as services are switched). The recurring discount is already inside each `serviceCost`, so what comes off is the whole-dollar saving at the program's rate (`summary.combineDiscountAmount`); the total is the site's to the cent. It shows in `useServiceSelections` and both V2 viewers, `OptionsTabs`, the V1 viewers, the calculator preview and as an invoice credit line.
- **The www page is the source.** Change `frontend/data/visit-price.js` in the shortcut repo first, then this module, then run `node scripts/lib/combine-and-save.test.mjs --site`, which prices a sweep with the page's own file.

### Holiday packages (www.getshortcut.co/holiday as proposals)
`netlify/functions/lib/holiday-packages.js` (types in the `.d.ts` beside it) holds the five holiday packages and the page's math, and everything imports it: Pro and MCP (`price_holiday_package`, `create_holiday_proposal`, the `set_holiday_package` edit op), the HTTP API (`?action=holiday-packages`, `holiday-quote`, `create-holiday-proposal`), the staff calculator's picker (`HolidayPackagePicker` in Add Event), and the client viewer.
- A proposal stores `data.holidayPackage`, a snapshot of the package and its offer. Combine-and-save (10% of each visit with 2+ services; hair + makeup counts as two) is a **summary line, not baked into service prices**, so the viewer can drop it live when a Create Your Own service is switched off. It is computed in `applyHolidayCombo` (pricing-engine.js and proposalGenerator.ts), `useServiceSelections`, `OptionsTabs`, the staff summary in ProposalViewerV2, and invoices add it as a credit line. A baked volume discount wins instead, never both.
- Package headshots are $450/hr plus $25 per PERSON (`retouchCount`); every other headshot stays on the $400 basic tier (Will, 2026-10-28). Ready-made packages hide the client's switches; Create Your Own keeps them.
- **The www page is the source.** Change `frontend/data/holiday-data.js` in the shortcut repo first, then this module, then run `node scripts/check-holiday-parity.mjs`, which prices every package with the page's file and both proposal engines.
- **Beard trims are proposal only** (Will, 2026-11-02): a Create Your Own line marked `proposalOnly` (15 minute appointments, service type `beard-trim`) that the page does not list. It uses the same math and the same 10%; the parity check skips it in the page comparison and checks it against both proposal engines instead.

---

## Key Workflows

### Proposal Flow
1. Enter client name, locations, events
2. Select services and configure parameters
3. Calculate costs and preview
4. Generate proposal with customization
5. Share via link → client reviews → approve or request changes

### Headshot Event Flow
1. Create event → import employee CSV
2. Photographer uploads photos
3. System emails employees with gallery links
4. Employees select preferred photo
5. Photographer uploads retouched final
6. System sends final photo ready notification

### Mindfulness Program Flow
1. Create program → import participants and sessions via CSV
2. Upload materials per participant
3. Send calendar invites
4. Track enrollment and completion

---

## Custom URL System
Dynamic routing for clean client-facing URLs:
- `/:client/:type/:slug` pattern
- Auto-generated for headshot events, galleries, mindfulness programs
- Handled by `customUrlService.ts`

---

## Conventions
- Components: PascalCase (`ProposalViewer.tsx`)
- Utilities: camelCase (`formatDate.ts`)
- Use Tailwind for all styling — no inline styles
- Types go in `src/types/`
- Netlify functions use the modern Functions API (all of them since 2026-10-23): `export default async (req, context) => new Response(...)`, scheduled ones with `export const config = { schedule }` plus the `netlify.toml` block. Never `export const handler` (Netlify rejects deploys with one from July 1, 2027, and one brings back the 4KB env cap for every function) and never `config.path` (it takes the function off `/.netlify/functions/<name>`, the URL the app and every registered webhook call). `node scripts/check-functions-v2.mjs` checks both. A request body reads once, so keep `await req.text()` in a variable; a 204 needs a `null` body; Slack work that can outlast 3 seconds goes in `context.waitUntil()` after the 200.

## Do NOT
- Use `head`, `tail`, `less`, `more` pipes in bash (causes buffering issues)
- Use inline styles — always use Tailwind
- Commit `.env` files or secrets

---

# Build Issues

## Troubleshooting build hangs/timeouts
- This project builds fine on Node 22. Do NOT switch Node versions or reinstall node_modules unless there is a confirmed incompatibility.
- If a build hangs or times out, check for zombie processes (`ps aux | grep vite`) and system memory (`top -l 1 -n 0 | grep PhysMem`) before investigating anything else.
- Kill any zombie `vite build` or `esbuild` processes before retrying.
- Always kill dev servers before building or deploying — CPU/memory contention causes hangs.
- **Git push:** SSH pushes may take 30+ seconds under memory pressure. Do not use default timeouts — use at least 120s.

## Dev server won't start (no logs, no port listening)
If `preview_start` reports success but nothing is listening and there are zero logs:
1. **Don't keep retrying `preview_start` with config changes.** The launch.json config is fine.
2. **Check `node_modules` first** — this is almost always corrupted node_modules.
3. **Fix:** `source ~/.nvm/nvm.sh && rm -rf node_modules && npm install`, then `preview_start` again.
4. The symptom is vite silently dying with no stdout/stderr at all.

---

# Bash Guidelines

## IMPORTANT: Avoid commands that cause output buffering issues
- DO NOT pipe output through `head`, `tail`, `less`, or `more`
- DO NOT use `| head -n X` or `| tail -n X` to truncate output
- Instead, let commands complete fully, or use `--max-lines` flags if supported
- For log monitoring, prefer reading files directly

## When checking command output:
- Run commands directly without pipes when possible
- Use command-specific flags (e.g., `git log -n 10` instead of `git log | head -10`)
- Avoid chained pipes that can cause output to buffer indefinitely
