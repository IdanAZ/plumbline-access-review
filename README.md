# Plumbline · Access Review & SoD Analytics

**Live demo:** https://plumbline-access-review.pages.dev/

![Plumbline overview](screenshots/desktop_01_overview.png)

## What is this?

Over time, employees collect access to more and more company systems: new roles, new projects, new tools. A lot of that access is no longer needed. Some combinations are dangerous. For example, if the same person can **create a new vendor** and also **approve payments to it**, they could send money to a fake vendor without anyone noticing.

Banks and other regulated companies must check, every few months, who has access to what, and remove what is no longer needed. This check is called an **access review**, or access certification. Checking that dangerous combinations don't exist is called **segregation of duties (SoD)**.

**Plumbline** runs this review for a fictional bank, Carmel Ridge Financial:

1. **Collects access from every system.** It pulls who has which permission from 9 systems: the directories (AD, Entra ID), ERP, finance, HR, CRM, payments, treasury and the database console.
2. **Scores every access by risk.** Admin rights, access nobody has used for months, accounts of people who left, and accounts with no owner all raise the risk score.
3. **Flags dangerous combinations.** It checks every person against segregation-of-duties rules and lists the people who break them.
4. **Gives managers a simple screen.** Each manager sees their team's access with hints, and approves or revokes with one click, or several at once.
5. **Shows auditors what was reviewed and fixed.** A dashboard tracks progress, overdue reviews and removals, and produces an audit evidence pack.

The same explanation opens on a visitor's first visit and is always available from **About this demo** in the top bar or the left menu.

### What this project shows

- **Data pipeline from several sources.** HR, directories and applications are brought together into one view of who can do what.
- **Cleaning and data modeling.** Identities, accounts, permissions and roles are modeled in linked tables, including orphaned, dormant and departed accounts.
- **Risk scoring.** A transparent score ranks 885 review items so the riskiest access is reviewed first.
- **SQL analytics in the browser.** DuckDB runs real SQL on the dataset in the visitor's browser, including decisions made in this session.
- **A working product anyone can operate.** Managers, admins and auditors each get screens they can use without technical knowledge.
- **IAM/IGA business understanding.** Access certification, segregation of duties, joiner/leaver hygiene, remediation and audit evidence, as used in identity governance.

**All data is synthetic.** Every person, account and number here is generated. Nothing comes from a real company, and no vendor logos are used.

> Portfolio project by Idan Azarya, focused on data engineering for identity and access management (IAM / IGA).

## Interface
The console follows the layout of enterprise cloud consoles: a global top bar with search, a collapsible left menu, breadcrumbs, page headers with actions, dense data tables with sortable columns, row selection, filter tokens and pagination. Every KPI card, chart, table and main section has a small info button. Hover it, focus it with the keyboard, or tap it on a phone to read a plain-English explanation of what it shows and how it is calculated.

## Screenshots

| Overview | Review queue |
|---|---|
| ![Overview](screenshots/desktop_01_overview.png) | ![Review queue](screenshots/desktop_03_review_queue.png) |

| SoD analysis | Progress & SLA |
|---|---|
| ![SoD analysis](screenshots/desktop_05_sod_analysis.png) | ![Progress and SLA](screenshots/desktop_06_progress_sla.png) |

| Evidence pack | Data & SQL |
|---|---|
| ![Evidence pack](screenshots/desktop_08_evidence_pack.png) | ![SQL console](screenshots/desktop_09b_sql_console.png) |

| Phone: overview | Phone: review queue | Phone: explanation tooltip |
|---|---|---|
| ![Phone overview](screenshots/phone_01_overview.png) | ![Phone review queue](screenshots/phone_03_review_queue.png) | ![Phone tooltip](screenshots/phone_11_tooltip.png) |

## What it does

| Screen | What you can do |
|---|---|
| Overview | Campaign KPIs, burn-down with forecast, items that need attention |
| Campaign setup | Build a scope (apps, departments, risk, privileged-only…), choose reviewers, set SLAs, schedule a campaign |
| Review queue | Admin view of all 885 items ranked by risk. Filter by privileged, dormant, orphan, leaver, SoD and peer-outlier signals. Bulk actions and undo |
| My reviews | The reviewer workbench. Items grouped by person with peer-access hints. Approve, revoke (with a reason) or delegate, bulk-approve low-risk items, then sign off |
| SoD analysis | 11 segregation-of-duties rules, a conflict matrix, and the list of violating people. Revoke one side or accept the risk with a documented control |
| Progress & SLA | Completion, overdue items, time to decide, reviewer table, decisions per day |
| Remediation | Each revoke becomes a removal ticket: Queued → Ticket open → Removed → Verified by reconciliation |
| Evidence pack | Control checks, SHA-256 fingerprint, CSV and JSON export for auditors |
| Data & SQL | Data model diagram and a SQL console (DuckDB-WASM) with preset queries over the same data |

Decisions are stored in the browser (`localStorage`) and update every KPI, counter, SoD conflict and SQL "live" table immediately. "Reset demo data" at the bottom of the left menu clears them. The demo's "today" is fixed at **11 Dec 2026, 12:00**, which is day 12 of a 22-day campaign.

## Architecture

```
site/                  static site: no build step, no backend
├── index.html         shell, meta tags, skip link
├── style.css          enterprise-console design system (neutral palette, plum accent), responsive down to 360px
├── app.js             vanilla JS single-page app, hash router (#/overview …)
├── fonts/             self-hosted latin subsets (Inter for the console UI, JetBrains Mono for SQL and IDs; Plus Jakarta Sans and Fraunces from the first version remain in the folder but are no longer used; SIL OFL)
├── data/              the synthetic dataset
│   ├── *.csv          canonical tables (also loaded into DuckDB)
│   └── bundle.json    the same data in compact form for the UI
├── og-image.png       1200×627 share image
└── favicon.svg / favicon-32.png / apple-touch-icon.png
gen/generate.py        deterministic data generator (seeded)
test/                  end-to-end and accessibility checks (puppeteer-core, axe-core)
```

- **No framework, no bundler.** `app.js` renders HTML strings per view and rebinds events. State is in memory (`S`, `DB`) plus `localStorage` (`L`).
- **Derived, not stored.** KPIs, SoD conflicts, reviewer progress, remediation SLA and the evidence pack are recomputed from the seed data plus your decisions on every render, so the numbers can't drift apart.
- **SQL in the browser.** [DuckDB-WASM](https://github.com/duckdb/duckdb-wasm) 1.29.0 is loaded lazily from jsDelivr when the *Data & SQL* tab opens (about 1.3 s). The CSVs are registered as files and loaded into tables. Two *live* tables, `decisions` and `remediation`, are rebuilt from the current session before each query. The WASM binaries are 36–41 MB, over Cloudflare Pages' 25 MiB file limit, so they are loaded from the CDN. If the CDN is unreachable, only that tab shows an error with a Retry button.
- **Hosting.** Any static host works, including Cloudflare Pages: set the output directory to `site/` and use no build command.

## Data model

```
identities ──< accounts >── applications
    │             │
    │             └──< account_entitlements >── entitlements >── applications
    │                         │                     ├── sod_rules (entitlement_a, entitlement_b)
    │                         │                     └── role_entitlements >── roles
    └── manager_id (self)     │
                              └──< review_items >── campaigns
                                       ├──< decisions        (live: this session + seed)
                                       └──< remediation      (live: tickets from revokes)
```

| Table | Rows | Notes |
|---|---:|---|
| `identities` | 777 | HR attributes, manager chain, status (Active / On leave / Terminated), employment type |
| `applications` | 9 | AD, Entra ID, ERP, general ledger, HRIS, CRM, payments, treasury, DB/admin console (fictional product names) |
| `entitlements` | 50 | privileged flag, risk level 1–4, owner |
| `accounts` | 3,750 | includes 34 **orphan** accounts (no person), 13 service accounts, and enabled accounts of leavers |
| `account_entitlements` | 5,493 | `granted_via` (birthright / role / request / direct), `last_used_at` |
| `roles`, `role_entitlements` | 27 / 66 | one role per job family |
| `sod_rules` | 11 | e.g. *Vendor master maintain × Payment release*, *Payment create × Payment approve* |
| `campaigns` | 3 | Q2 and Q3 closed, Q4 2026 active |
| `review_items` | 885 | one per reviewable assignment: risk score and band, flags, SoD rules hit, peer counts, reviewer, due date |
| `decisions`, `remediation` | 410 / 46 seed | history up to "now"; extended by your actions |

### Risk score
`risk = 8 × permission risk level + privileged 14 + dormant 12 + orphan 26 + leaver 30 + SoD 20 + peer-outlier 6 + contractor 4 (+ 6 privileged service account)`, capped at 99. Bands: critical ≥ 62, high ≥ 44, medium ≥ 26, low below that. Items are sorted by this score everywhere.

**Signals:** *dormant* = permission not used for 90+ days (or never); *orphan* = account with no HR identity; *leaver* = HR says terminated but the account is enabled; *SoD* = the person holds both sides of a rule; *peer outlier* = under 8% of teammates have the permission.

## How the data is generated

`gen/generate.py` (Python 3, standard library only) builds the dataset deterministically with `random.Random(20261211)`:

1. Build the org (10 departments, 28 teams, managers and team leads) and invent names.
2. Give everyone birthright access, role access by job family, some requested extras, and a few direct "drift" grants.
3. Inject SoD conflicts for each rule and create accounts per application, with leaver, dormant and on-leave patterns.
4. Add orphan and service accounts.
5. Compute peer coverage, flags and risk scores, assign reviewers (manager, or application owner for orphan, service and leaver items) and due dates in three assignment waves.
6. Seed decisions with a per-reviewer pace so a few reviewers are overdue, then seed removal tickets for the revokes.

To regenerate: `python3 gen/generate.py` (writes `site/data/*.csv` and `site/data/bundle.json`). The same seed gives the same data every time.

## Run it

```bash
cd site
python3 -m http.server 8947      # or any static server
# open http://127.0.0.1:8947/
```

The page must be served over `http(s)://`, not opened from `file://`, because it uses `fetch`, ES modules and a Web Worker. The first visit to *Data & SQL* needs internet access for the DuckDB CDN.

### Tests
The checks use [puppeteer-core](https://pptr.dev/) with a local Chrome (path `/usr/bin/google-chrome` in the scripts; adjust if needed) and axe-core.

```bash
cd test
npm i puppeteer-core            # axe-core is installed in test/axe: (cd axe && npm i axe-core)
BASE=http://127.0.0.1:8947/ node verify.mjs   # end-to-end: full review flow, exports, all preset SQL, keyboard, phone layout
BASE=http://127.0.0.1:8947/ node a11y.mjs     # axe scan of every view at 1440px and 390px
BASE=http://127.0.0.1:8947/ node shots.mjs    # refreshes ../screenshots
BASE=http://127.0.0.1:8947/ node make_assets.mjs  # rebuilds og-image.png and the PNG favicons
```

## Accessibility
Keyboard operable end to end: skip link, visible focus rings, dialogs and drawers trap and restore focus, Esc closes, clickable rows and matrix cells respond to Enter and Space. Icon-only buttons and checkboxes have accessible names, tab and filter buttons expose `aria-pressed`, and the document title follows the view. The axe-core WCAG 2 A/AA scan reports no violations on all nine views at desktop and phone width. `prefers-reduced-motion` is respected.

## Limits (by design, it is a prototype)
- There is no backend. Decisions live in your browser only, and nothing is sent anywhere. Remind, Escalate and ticket actions are simulated and only logged.
- "Manager, then owner" two-stage review is shown as *Coming next*. This demo reviews in a single stage.
- Scheduling a campaign saves its details only; the review data stays on the Q4 2026 campaign.
- All names, companies and numbers are fictional. Any resemblance to real people or organisations is coincidental.

## License
The code and generated data are released under the MIT License (see LICENSE). The bundled fonts are under the SIL Open Font License.
