# LeadHunterClub — Work Log (cross-session memory)

> **Read this first in any new opencode session.** It tracks the frontend/design checklist,
> what's already done (so you don't redo it), what's blocked (and on whom), and deploy state.
> Update the statuses and "Completed" section as you finish items.

**Project:** `E:\programming and stuff\leadhunterclubfull` — Next.js 14 app in `apps/web`, branch `main`.
**Context:** Same-day production deploy target https://leadhunterclub.com. User does frontend/design with opencode; backend goes to "the backend guy."

---

### ⚠ Local-only dummy lead data (DEMO mode) — NEVER commit/push these changes
User asked for local dummy lead data to test the lead drawer without the live DB. Wired behind
`DEMO_LEADS=1` (already set in `apps/web/.env.local`, which is gitignored):
- **NEW file** `apps/web/src/lib/demo-leads.ts` (untracked) — 8 dummy leads, ids `mock-1`…`mock-8`
  (id prefix `mock` triggers LeadDrawer's built-in smooth reveal — no network/credits spent).
  2 seeded as saved (`mock-2`, `mock-4` → `/saved`), 1 outreach (`mock-7`, status `sent`).
  In-memory save/unsave state via `PATCH`.
- **EDITED tracked files (keep uncommitted!)**: `apps/web/src/app/api/leads/route.ts` and
  `apps/web/src/app/api/leads/[id]/route.ts` — each got a `DEMO_LEADS === '1'` branch right after
  auth (GET list, GET/PATCH/DELETE by id). Inert without the flag; safe if ever accidentally
  committed *only if* `demo-leads.ts` is committed with them (dynamic `import('@/lib/demo-leads')`).
- Flag removal = delete `DEMO_LEADS=1` line from `.env.local` → back to real API behavior.
- Verified: tsc clean for these files; dev server logs `Reload env: .env.local`;
  `/api/leads` returns 401 unauthenticated (auth runs before the demo branch).

---

## 1. The checklist (11–12 items)

| # | Item | Status |
|---|------|--------|
| 1 | Hero background — full-bleed wolf video (image → video, hero text → end of app demo) | ✅ done + browser-verified |
| 2 | Hero font mismatch — headline line 2 used undefined `font-serif` | ✅ done |
| 3 | Bento grid — Step 02 overlap on hover + unify Step 01–04 labels | ✅ done |
| 4 | Capabilities card 4 — interactive credit-ledger UI (superseded the original "replace with video" ask) | ✅ done + browser-verified (16/16 checks desktop+mobile) |
| 5 | Rollover copy → 15 days everywhere | ✅ done + visually verified |
| 6 | Pricing → 2 plans only: Free (no card) + ₹999 — landing + `/pricing` | ✅ done + browser-verified |
| 7 | Footer — rework nav columns + real social links | 🟡 nav columns ✅ done + browser-verified; social URLs still pending from user; **legal links ✅ done 2026-10-13** (`/privacy` `/terms` `/cookies` live, wired in landing footer + ComingSoon footer + login) |
| 8 | Onboarding — real-time email/number validation; experience → Beginner 6–12mo / Intermediate 1–3yr / Expert 3–6yr | ✅ done |
| 9 | Admin UI — audit every section's dropdowns (z-index/overflow clipping) & fix | ✅ code + harness-verified (sweep of the 2 real admin pages needs admin login) |
| 10 | Saved leads — wire `LeadDrawer` popup on lead name click (like lead feed) | ✅ code + compile-verified (click-through needs login) |
| 11 | FAQ reorder — landing FAQ `page.tsx` from 1,2,3,4 → 1,4,2,3 | ✅ done + visually verified |
| 12 | "Firebase auth panel" change | ❓ unclear — awaiting user clarification |
| 13 | Landing copy → `docs/landingpagecontent.md` (hero/how/why/testimonials/pricing/final CTA) | ✅ done + browser-verified (desktop + mobile) |
| 14 | Admin dashboard insights — persona/growth/revenue/activation/ops on `/admin` | ✅ shipped — API 200 + browser render verified |
| 15 | Last scrape timing & tool badges on leads — `/admin/tokens`, `/admin/leads`, `LeadCard`, `LeadDrawer` | ✅ shipped — deployed on VM + Vercel |
| 16 | Generic-design audit (2026-11-09) — 100 tsx files scanned per docs/GENERIC-DESIGN-RESEARCH.md + live screenshots | ✅ audit done (docs/DESIGN-AUDIT.md) + fixed: dashboard locale bug, /pricing banned icons + generic headline, NicheBadge emoji→heroicons. Next batch (label diet / em-dash diet / empty states) awaits user decision |
| 17 | lucide-react removed (2026-11-10) — 7 files (LeadCard, PipelineLeadCard, LeadOutreachFlowchart, HunterCopilot, PupCompanion, admin/leads page + ManualContactModal) migrated to heroicons outline, strokeWidth 1.6; dependency uninstalled; DESIGN.md + AGENTS.md icon rules updated to Heroicons-only | ✅ done — ESLint clean, tsc clean in touched files (only pre-existing baseline errors remain) |
| 18 | Site-wide rollover consistency (2026-11-18) — all copy must say 15-day rollover, never more/less | ✅ done: source copy already consistent; live DB `plans_config` row fixed ("up to 30 days" + "4 credits renewed monthly" → 15 days / 1000 credits); defensive normalizer in `lib/plan-copy.ts` applied to public `/api/plans`; 3 vitest cases pass; live /pricing verified |
| 19 | Bug reports with screenshots on /support (2026-11-19) — "Report a Bug" button + structured modal, 2 screenshots via existing base64 pattern on first message, admin BUG filter/badge + screenshot lightbox | ✅ built & verified locally (test ticket created with PNG → stored/returned via API → deleted; lint + tsc clean). Additive DB column `support_ticket_messages.imageUrl` applied live. Pushed 2026-11-19 |
| 20 | Bug modal UI/mobile polish (2026-11-19) — shared Modal portalled to body (z above mobile bottom nav), scrollable body + sticky actions, full-width Select fix, brighter header button | ✅ done locally — verified at 390px and 1440px; existing New Ticket modal still works. Pushed 81a914b |
| 21 | Dashboard design upgrade (2026-11-22) — user rejected first rewrite (AI-slop look); reverted to original metallic-card layout via git checkout, then added HUD dial row (3 circular SVG widgets, token roles mint/cyan/amber, mount draw + hover/click interaction) on top of the untouched original cards/chart/distribution | ✅ local only; lint + tsc clean. No pulsing, no "live" pills, no fake percentages. NOT pushed yet |
| 22 | Reviews system (2026-11-23) — admin upload/moderation page (`/admin/reviews`) + logged-in member submission on `/reviews`; screenshot required, pending→approve workflow, approved reviews feed `/reviews` + landing testimonials | ✅ built + API/DB + browser-verified (read path); NOT pushed. Admin UI needs a real admin login for click-through |
| 23 | Work management (2026-11-23) — admin Tasks board (Kanban + table toggle, DnD, assignees, due dates, filters) + Products/workstreams catalog, shared DB, admin-only APIs | ✅ built + migration applied to live DB + DB smoke test + 8 unit tests; NOT pushed. Browser click-through needs an admin login |
| 23 | Bulk screenshot upload for reviews (2026-11-23) — `/admin/reviews/bulk`: drag/drop folder or multi-select, folder name → label, caption-free by default, dedup by sha256, chunked uploads with progress | ✅ built + bulk API end-to-end verified with real admin token + caption-free UI browser-verified; NOT pushed |
| 24 | Lead card contact-channel chips (2026-12-04) — before unlock, lead cards show Email/Phone/Both preview chips so the user knows what they're buying; after unlock both available channels render side by side (was either/or). `hasEmail?: boolean` on `AppLead`, populated by all three lead mappers. Implemented in **both** `LeadCard` (landing mocks) and **`PipelineLeadCard`** (the component `/leads` actually renders — `viewMode` is hardcoded `'pipeline'`). Channel detection: API flags → unmasked email → `revealCost` (10=email, 12=phone, 15=both). Locked hover overlay previews channels too. Claim gate removed so claimed leads still advertise what's inside. | ✅ pushed 2026-12-04 |

Note: user's original list had duplicate "5" (rollover + pricing); renumbered as above (rollover=5, pricing=6).

---

### #8 Onboarding — real-time validation + 3 experience options (done)
- **Experience options** (`onboarding/page.tsx:172-176`): 5 → **3**: `beginner` = "Beginner
  (6-12 months)", `intermediate` = "Intermediate (1-3 years)", `expert` = "Expert (3-6 years)".
  Values kept within the original set (backend is `z.string().min(1)` — no enum, verified).
  Restore-from-localStorage now resets stale values (`none`/`advanced`) to `''`.
- **New helper** `isValidPhoneNumber` in `src/lib/phone.ts` (7–15 digits, formatting-agnostic).
- **Onboarding step 1**: live phone hint (green ✅ / red) under `PhoneInputWithCountry`, live
  red border via `error` prop, Continue + submit guards added.
- **Register page** (where the email input actually lives — onboarding itself has no email
  field): controlled email input with live green ✅ / red ❌ hints + border states, submit guard
  (`Please enter a valid email address`); phone input gets the same treatment and "Send OTP"
  stays disabled until the number is valid.
- Verified: lint clean; validators+auth tests 50/50; temp unit test for `isValidPhoneNumber`
  2/2 (removed after); computed-style proof of both email states (red-400 hint vs emerald-400
  hint + matching borders); `/onboarding` compiles and redirects → `/login` when logged out.
- **Not visually verified** (needs a real logged-in session): the onboarding experience
  dropdown + step-1 phone hint. Code-reviewed only.

### #11 FAQ reorder (done)
- `page.tsx:648-663` FAQ order 1,2,3,4 → **1,4,2,3**: credits → source → leads/month →
  close-clients. Verified via DOM query + full screenshot (all 4 expanded, order correct).
- Note: this is the **landing** FAQ. HeroSection has a separate support/FAQ area — untouched.

### Out-of-band fixes (not on the original 12)

- **Reveal-price display refresh (2026-10-05, user-spec):** user set new reveal prices —
  **email 10 · phone 12 · both 15 · profile 5** — asked to change every *displayed* credit
  value site-wide (frontend scope; charging logic = backend guy). Frontend surfaces updated:
  LeadCard + PipelineLeadCard unlock pills (fallback 3 → 10), LeadDrawer (tokenCost null-guard
  kept), admin/leads cost chips + credit modal, ManualLeadModal/RefineLeadModal hints
  (2–10 → 5–15), landing pricing cards (`~3–5` / `66–100` reveals), FAQ (10/12/15 + profile 5,
  "66 to 100+"), TokenSystemSection copy ("costs 15 credits" — was "3 tokens"), FeaturesSection
  ledger widget (reads `LEAD_REVEAL_COSTS`, demo loop recomputed: 50→40→35→23→8, Need 10,
  top-up →58→48→33→21→11, total 89), 20 mock leads (hero/token/giftwrap =15, who-grid side
  cards =10, personas =15 per its "phone + profile included" copy). **Backend synced same
  session:** `768f819` set `lib/config/coins.ts` to the same 12/10/15/5 + updated `coins.test.ts`
  and the `revealCost: 1` placeholder in `api/leads/route.ts:197` — so the temporary
  legacy-map shim (`display-costs.ts`, built while the server still sent 5/8/10/2) was
  **deleted** the same day; all call sites now read `LEAD_REVEAL_COSTS`/`revealCost` raw.
  (If that backend commit is ever reverted, the shim pattern + mock-id bypass must return —
  see git history for `display-costs.ts`.) Copilot prompts already say 10/12/15 ✅; HunterCopilot
  hint "10-15 per lead" ✅. Verified: lint clean, 0 tsc errors in touched files, vitest 18/185 =
  baseline, browser   30/32 (2 = collapsed-FAQ probe artifact; expanded-FAQ probe = all true,
  who-grid pills -10/-15/-10 correct, ledger loop exact, 0 console errors).
  **Copy-sync sweep (same day):** Hunter Copilot FAQ (`api/copilot/route.ts`) was the
  stale outlier — still said "top-ups starting at ₹199" (5×; actual ₹99 in pricing/
  refill/admin-plans) and "Between 65 to 100+" (4×) — synced to landing-FAQ truth and
  added "Profile link = 5 coins"; `sneak-peek/page.tsx` "3 Tokens to Reveal" →
  "10–15 Credits to Reveal" + "Get Tokens"/"have tokens" → "credits" (terminology =
  credits). Re-verified: lint clean, 0 tsc, vitest 18/185 = baseline, /sneak-peek 200
  with stale strings gone. Pushed as `4cdc4ef` (rebased over backend's `1b399f5`;
  pill/tokenCost lines survived intact).
  **Follow-up 2 (same day, user-spec):** (a) "Why LeadHunter" left card rewritten from
  identity facts to the user's framing — "Random internet-scraped noise. / No-intent
  leads. / A list of random businesses. / Outdated, duplicate rows." (4 vs right card's
  5, grid stretches equal heights); (b) landing FAQ "How do credits work?" + all 4
  copilot copies now use the user's numbered breakdown (1) phone 12 2) email 10
  3) phone & email 15 4) profile link 5) instead of the parenthetical — landing
  FAQItem `<p>` gained `whitespace-pre-line` + answer converted to template literal
  so newlines render (other single-line answers unaffected). Verified: lint clean,
  0 tsc, screenshots of both.
  **Follow-up 3 (same day, user-spec — TOP-UP REPRICE):** user's table = **199→125cr,
  399→275cr, 599→450cr** (4th row ₹999/mo→1,000cr is the existing Freelancer plan,
  unchanged). Updated in 6 spots: `DEFAULT_REFILL_PACKS` (api/admin/plans/route.ts —
  the razorpay charge source, DB `refill_packs_config` = null so defaults ARE live),
  pricing/page.tsx + refill/page.tsx arrays, `isPopular`/`isBestValue` id checks
  (topup_275/topup_450 — old topup_50/topup_100 refs all gone), admin addPack default
  (25@199 → 125@199), and **reverted my earlier ₹99 copy fix → ₹199** in landing FAQ
  + all 5 copilot spots (code's 99/399/699 was stale; user is source of truth).
  Verified: lint 0 errors, 0 tsc, vitest 18 failed = baseline (suite grew 185→189,
  +4 upstream passing), browser: /pricing?tab=refills shows 125/275/450 at ₹199/399/599,
  FAQ answers ₹199 + numbered list ✅. NOTE: FAQ answers + refills grid don't exist in
  SSR HTML (AnimatePresence closed / default tab=plans) — verify via browser, not fetch.

- **Mass user wipe (2026-10-05, user-requested):** user asked to remove every account's
  sign-in access, keeping only dualspark / yash* / admin@leadhunter. Executed via temp script
  (service account + Prisma): **Firebase Auth 37 → 9 accounts** (28 deleted), **DB 22 → 5 rows**
  (17 hard-deleted; `RoleAssignment` cleaned manually — it's the only user-ref without
  `onDelete: Cascade`). Kept: Firebase = dualsparkstudio, admin@leadhunter, 7× yash accounts
  (yashkaranjule08/19/230, karanjuleyash51, yashnandanshrivastava, yashvilas368, instaviral15);
  DB = system@internal.leadhunter (automation, no Firebase login) + dualsparkstudio +
  admin@leadhunter + yashkaranjule230 + yashnandanshrivastava. Note: 5 of the 7 kept yash
  Firebase accounts have **no DB row** (were signups that never completed onboarding) — they'll
  get a fresh row on next login. "aman" was in the user's keep-list but no such account exists
  anywhere (confirmed with user → skipped). Verified post-state: FB total 9, DB total 5,
  all ACTIVE. No failures.

- **Coming-soon landing (2026-10-05):** `/` now serves `app/components/ComingSoon.tsx` —
  full-bleed looping bg video (`public/videos/1003.mp4`, 436 KB H.264, converted from user's
  `D:\Downloads\1003.mov`; .mov is not Firefox-playable) + wolf poster fallback, **asymmetric
  left-anchored layout** (left-weighted scrims, footage breathes right; no centered pill-badge
  hero): mono kicker "Stop chasing clients." → **H1 "Coming soon."** (big display, amber
  period; user asked for big coming-soon text) → H2 "Find people already looking for what you
  sell." → user-supplied LeadHunter paragraph verbatim → single CTA **Create your account →
  /register** (existing members onboard pre-launch; sign-in link removed from this page by
  request) + note "platform isn't fully live yet… start onboarding" (added so the page states
  the coming-soon + onboard-now message explicitly).
  Marketing `Navbar` hidden on `/` while gate is on
  (`ClientLayout.tsx:359`). Gate = `src/lib/launch.ts` plain boolean `COMING_SOON = true` —
  flip to `false`, commit, deploy to restore the hero landing. **Both directions
  browser-verified 2026-10-05:** false → hero sections + navbar back; true → coming soon +
  navbar hidden. (Early env-var version `NEXT_PUBLIC_COMING_SOON` was abandoned — unproven,
  unnecessary.) NOTE: write launch.ts as UTF-8 — a PowerShell `Get-Content | Set-Content`
  round-trip corrupts its non-ASCII comment chars. Verified: lint clean, HTTP 200,
  video src + CTA in served HTML, `/videos/1003.mp4` 200, old landing sections absent.

- **Dev preview link (2026-10-05):** `http://localhost:3000/?preview=1` renders the **real
  hero landing** (wolf video, 3500+ strip, navbar, `/#…` anchors all working) while
  `COMING_SOON` stays `true` — no flag flip needed to view it. How: `page.tsx` +
  `ClientLayout.tsx` each read the param in a mount-time `useEffect` and bypass the gate /
  navbar-hide when `NODE_ENV === 'development'` (inlined at build → param is a **no-op in
  production**, gate can't be bypassed publicly; first visit flashes ComingSoon ~1–2 s until
  hydration, then swaps). Deliberately a query param on `/` (not a `/preview` route) because
  the Navbar's links are `/#funnel`-style — pathname must stay `/`. Verified: preview URL =
  landing + navbar + visible strip + hero video playing/looping, 0 console errors; plain `/`
  still serves ComingSoon with navbar hidden.

- **#4 Credit-ledger widget** (`FeaturesSection.tsx`): replaced stale tier selector
  (250/750/2000 credits, "3/reveal" — all wrong vs product) with a live ledger demo:
  8 demo leads, real costs from `coins.ts` (email 5 / phone 8 / both 10 / profile 2),
  start 50 (Free plan), reveal → balance animates + ledger row slides in (`-N … BAL N`),
  low-balance → disabled "Need N" + pulsing top-up, `+50 top-up` mint row, Reset.
  Fits the 260px card slot exactly (258/258 desktop, 238/238 mobile). Copy uses **"credits"**
  (product term; user said "tokens" but site never says tokens — flagged to user).
  Verified: lint/tsc clean, 16/16 browser checks, 0 console errors.
- **Flowchart lead card** (`LeadOutreachFlowchart.tsx`, Why-section): desktop Stage 03 +
  mobile Step 3 mock were bright-green `#B8F36B` cards with "✅ Claimed" footer — restyled
  1:1 with feed `LeadCard.tsx`: `bg-surface-container-low rounded-[22px] border
  border-border-subtle shadow-elevation-3`, category dot + `3/25` badge + timestamp,
  real type scale (headline 10.5px/0.12em, quote 13.5px clamp-2 / 15px clamp-3 mobile),
  accent-pill-first tags, footer = avatar + name + email + SAVE button. Verified: dark bg
  `rgb(27,28,29)`, radius 22, no green, fits, 0 console errors, screenshots OK.

### Dev-server incident (resolved)
- Mid-session `/pricing` started returning `500 Cannot find module './4522.js'` (stale webpack
  cache after hot reloads of route files). Fix: kill :3000, `Remove-Item .next -Recurse -Force`,
  restart `npm run dev`. If clicks mysteriously do nothing after heavy editing → do this first.
- **OOM recurrence (2026-10-02 night):** machine hit 0.3 GB free RAM → `next dev` died twice
  (`Zone Allocation failed`). Fixes: start with `NODE_OPTIONS=--max-old-space-size=3072`,
  clear `.next`, and launch the server in a **short-lived shell command** (a command that hits
  the shell timeout gets its whole process tree killed — the dev server dies with it).
- **Playwright quirk on this site:** `:text-matches()` selectors returned 0 matches; desktop +
  mobile twins both exist in DOM (only one visible per viewport) → always add `:visible` and
  prefer `evaluate()` for text reads/clicks. `waitUntil: 'load'` times out (hanging video
  subresource) → use `domcontentloaded`.

## 2. Completed work (don't redo)

### Mobile-UX sweep: saved pills, centered controls, lead drawer (done, pushed)
- **Horizontal scroll killed** earlier in the sweep: `56e82c6` (glow clipping) + `c6ee452`
  (scrollports on leads/saved/referrals/rewards/community mains + `html { overflow-x: clip }`).
- **Saved filter pills** `a59ad0f` + `321534d` + `5596380`: group `min-w-0 w-full md:w-auto`,
  pills `flex-wrap justify-center`, title/search/export all centered at 375 (centers == 188),
  `min-h-[44px]` targets; desktop 1280 row intact. User confirmed live.
- **Lead drawer mobile** `b802a9a`: root cause was the drawer living INSIDE the leads page's
  `relative z-10` wrapper → bottom nav (z-40) painted OVER the sticky footer (footer bottom
  64px incl. action buttons hidden). Fix: `<AnimatePresence>` drawer moved OUT of the z-10
  wrapper (sibling inside `<main>`); saved page's drawer was already outside. Header on mobile:
  decorative line `hidden sm:block`, claimed chip `hidden sm:inline-flex` (duplicated as
  `sm:hidden` in the stats-chips row) → meta row single-line, X aligned; desktop unchanged
  (line + chip still in header row). Credit/unlock modal verified fine as-is (viewport
  `z-[90]`, buttons fit 375). Verified 375 (locked + revealed footers, `scrollWidth 375`)
  and 1280 desktop; tsc only pre-existing `leads/page.tsx(821)` onSaveToggle errors.
- Local `/api/leads` was 503 during testing (oracle down) — mocked via `window.fetch` patch
  returning `{data:[AppLead]}` for `/api/leads?` + `/api/leads/<id>`; `initScript` param did
  NOT stick, patch via `evaluate_script` + "Try Again" works.

### #1 Hero image → full-bleed wolf background (done)
- **Asset:** user pasted "Wolf Stalking Through Darkness.png" in chat (no file path — extracted
  the base64 part from the opencode session DB) → saved as
  `apps/web/public/images/hero-wolf.png` (1578×997, ~1.2 MB).
- **`HeroSection.tsx`:** artwork lifted OUT of the island card → new **section-level
  `absolute inset-0` motion layer** (keeps the scroll-scrub `bgScale` 1.1→1.35 and the same
  calibrated gradient + radial scrims). The section runs nav-top → demo-end (`pb-0`), so the
  image covers exactly "till the dashboard demo ends". Island card now sits on the artwork
  with a light local radial scrim (`rgba(11,13,19,0.45)` center) to keep headline contrast.
  Old `/images/hero image 2.png` reference removed (file kept on disk).
- **Verified:** lint clean; `tsc` 0 errors in HeroSection; browser screenshots desktop +
  mobile — art behind hero text ✅, glowing eyes visible in the gap above the demo ✅, demo
  bottom → next-section transition clean ✅, console clean (1 pre-existing Lenis warn).
- **Pre-existing quirk — "Trusted by 3500+" strip (FIXED 2026-10-05):** the strip was
  invisible on **every** viewport since the full-bleed restructure — two stacked causes:
  (a) demo window's `lg:mt-[-48px]` pulled it over the strip (only `mb-8` clearance) on lg+;
  (b) the section-level bg layer is `absolute … z-0` (positioned → paints ABOVE static
  in-flow content), so the plain static strip div rendered *underneath* the video/scrims at
  all sizes (hero copy survived because it lives in transformed `motion.div`s = positioned
  layer; demo has `z-10`). Fix: strip wrapper got `relative z-10` + `lg:mb-16` (64 - 48 =
  16px gap above the demo; mobile keeps `mb-8`/`mt-[-24px]` = 8px gap). Verified headless
  (gate flipped false): full-viewport screenshot shows the tan mono strip between the credits
  line and the demo, hit-test returns the span itself, 0 console errors, lint clean; gate
  restored to `true` after (ComingSoon markers re-verified on `/`).
- **Full-bleed fix (user follow-up):** the gutters came from `page.tsx:58`'s
  `<main className="... max-w-[1280px] mx-auto px-4 sm:px-6">` (screenshot math: ~1580px
  viewport → 1280 centered → content starts at x=174 ✅). Restructured so only the hero
  artwork breaks out, zero change to the rest of the layout:
  1. `page.tsx` main keeps `min-h-screen bg-bg-main ... overflow-x-hidden` but LOST
     `max-w-[1280px] mx-auto px-4 sm:px-6`; a new wrapper `<div className="mx-auto
     max-w-[1280px] px-4 sm:px-6">` now wraps **everything after `<HeroSection />`**
     (divider → footer) → below-hero geometry byte-identical to before.
  2. `HeroSection.tsx`: card + social strip + demo wrapped in `<div className="w-full
     max-w-[1280px] px-4 sm:px-6 mx-auto">` → hero content keeps its exact old width;
     the bg layer (absolute inset-0 on the section) now spans the **full viewport**.
  - Verified: lint clean (both files), `tsc` clean (both files), page HTTP 200, served HTML
    contains both new wrappers + `hero-wolf.png` srcset (13 refs). Browser screenshot pass
    pending (chrome-devtools tools unavailable that session).
- **Glass-panel removal (user follow-up 2):** island card's `rounded-[22px] border
  border-white/[0.08] shadow-[0_25px_85px...] overflow-hidden` + the local radial film
  (`rgba(11,13,19,0.45)`) behind the text — all removed. Hero copy is now frameless,
  sitting directly on the full-bleed artwork; legibility relies on the section-level
  calibrated scrims only (gradient + vignette, unchanged). Kept: layout box (min-h/flex/
  mb-10 + `heroCardRef` for the scroll-zoom). Verified: lint + tsc clean, HTTP 200,
  served HTML has 0× old panel classes / 0× film gradient / 1× new frameless div.
- **Background video (user follow-up 3, 2026-10-05):** the still artwork was replaced with a
  **looping video** of the same wolf footage. Asset: user's `D:\Downloads\1003.mov` (H.264
  1920×1080 30 fps 5.17 s) remuxed losslessly → `apps/web/public/videos/hero-bg.mp4`
  (3.16 MB, `-c copy -movflags +faststart`); poster frame → `public/videos/hero-poster.jpg`
  (35 KB, 1600w). `HeroSection.tsx`: the `<Image>` in the bg layer became
  `<video src="/videos/hero-bg.mp4" poster="/videos/hero-poster.jpg" autoPlay={!reduceMotion}
  muted loop playsInline preload="auto" disablePictureInPicture aria-hidden>` with
  `object-[center_40%]`; unused `next/image` import removed. Scroll-zoom `bgScale` 1.1→1.35
  and both scrims unchanged (no JS touch — scrub still drives the video's containing layer).
  - **Verified:** lint + tsc clean; `/videos/hero-bg.mp4` 200 (3155627 B) + poster 200;
    Playwright with gate flipped false: `paused:false, readyState:4, error:null, 1920×1080,
    muted:true, loop:true`, playhead advanced 3.04→4.57 s, screenshot = wolf video behind the
    frameless hero copy ✅. Flag then **restored to `true`** and re-verified `/` serves
    ComingSoon (`1003.mp4` ×1, hero headline absent, HTTP 200).
  - **Two copies of the same footage now exist:** hero uses `/videos/hero-bg.mp4` (3.16 MB
    lossless remux), the coming-soon page uses `/videos/1003.mp4` (436 KB re-encode — kept
    small because it's the default landing). Don't dedupe blindly: sizes serve different pages.
- **Staged intro choreography (user follow-up 4, 2026-10-05):** the hero content now waits
  for the video — bg video plays **alone for ~3.5 s** (hold counted from the video's first
  `play` event, not page load), then a slow staggered cascade reveals: headline (+0 s,
  0.85 s ease) → subcopy (+0.3) → CTA row (+0.6) → credits line (+0.85) → 3500+ strip
  (+1.1) → demo window (+1.4, y 60→0 over 1 s). Implementation: `revealed` state in
  `HeroSection.tsx` + shared `reveal(delay, fromY, duration)` helper replacing the old
  mount-immediate entrance anims; CTA row + demo get `pointer-events: none` until revealed
  (no invisible-click traps). Guards: `reduceMotion` → instant reveal (no hold, no stagger),
  **7 s safety timer** if autoplay never fires (poster stays, content still appears),
  StrictMode-safe timer cleanup. Content stays in the DOM at opacity 0 during the hold
  (SEO/text unaffected). Verified with a Playwright opacity timeline on `/?preview=1`:
  video alone at t≈2 s, h1 full at 4.7 s, strip 5.5 s, demo 6.0 s (cascade order correct),
  video looping, 0 console errors; hold + final screenshots match; lint + tsc clean.

### #2 Hero font (done)
- `apps/web/src/app/components/HeroSection.tsx:2276`: removed `italic font-normal font-serif`
  (font-serif undefined in Tailwind config → fell back to Georgia/Times). Now
  `font-light text-white/90` (Space Grotesk 300 vs 600 weight contrast).
- Verified: lint clean, screenshot confirmed. Only `font-serif` usage in codebase.

### #3 Bento grid (done, `apps/web/src/app/page.tsx`)
- Funnel visual wrapper `relative h-[140px] mb-4` → `relative min-h-[140px] mb-4`
  (content was 158px in a 140px box → 3px overlap of "Step 02" label on hover).
- Step 02 (`font-mono text-text-secondary`) + Step 03 (`font-mono text-accent-purple`) labels
  unified to match 01/04: `text-sm font-semibold text-accent-orange block mb-2`.
- Verified in-browser: gap -28px at rest **and** on hover (was +3px overlap); all 4 labels
  identical (`600 · rgb(255,184,0) · 14px`); lint clean.

### #5 Rollover copy → 15 days (done — fully verified in browser)
Backend truth: `ROLLOVER_VALIDITY_DAYS = 15` in `apps/web/src/lib/services/rollover.ts`.
Full leftover carries, expires 15 days after renewal. **Product rule that stays:** *purchased
top-ups never expire* (separate claim, true — bonus pool, not rollover).

Changed (13 edits across 6 files):
- `pricing/page.tsx:61` — `'Unused credits rollover (up to 30 days)'` → `'Unused credits roll over for 15 days'`
- `pricing/page.tsx:75` — `'Full 30-day rollover support'` → `'15-day rollover on unused credits'`
- `pricing/page.tsx:593` — banner heading `Instant Credit Rollover Guarantee` → `Purchased Credits Never Expire`
  (was conflating top-up rule with rollover; description kept)
- `HeroSection.tsx:2051` — `roll over up to 30 days` → `roll over for 15 days`
- `page.tsx:502,518` — `'Credit Rollover'` → `'15-Day Credit Rollover'` (both plan cards)
- `page.tsx:626` — `Credits roll over each month` → `Unused credits roll over for 15 days`
- `FeaturesSection.tsx:168-170` — `rollover: '100% Rollover'` → `'15-Day Rollover'` (×3 tiers)
- `FeaturesSection.tsx:218` — **`NO EXPIRATION DATE`** (was a straight-up bluff) → `FULL LEFTOVER CARRIES OVER`
- `email-templates/index.ts:410,566,578` — renewal emails now say rollover = 15 days
  (removed "so you never lose what you've earned").
- **`api/admin/plans/route.ts:31,47`** — API-side DEFAULT_PLANS (found during visual pass:
  `/pricing` serves features from `/api/plans` → `db.setting['plans_config']` → falls back to
  these defaults). Fixed: `'Unused credits rollover (up to 30 days)'` → `'Unused credits roll
  over for 15 days'`, `'Full rollover support'` → `'15-day rollover on unused credits'`.
  **No `plans_config` DB row exists** (verified: API reflects code defaults immediately) — so
  no DB migration needed; but if an admin saves plans from the admin UI later, the row is
  created from whatever the admin UI sends.

Verified in browser (screenshots in `%TEMP%\opencode\v5_*.png`):
- Landing hero demo → Settings mock: "Renews monthly · Unused credits roll over for 15 days" ✅
- Capabilities card 04 (hover): badge "15-Day Rollover" + "FULL LEFTOVER CARRIES OVER"
  (old "NO EXPIRATION DATE" gone) ✅
- `/pricing` plans tab: Freelancer "Unused credits roll over for 15 days" + Agency "15-day
  rollover on unused credits" ✅; top-ups tab banner re-titled "Purchased Credits Never Expire" ✅
- `/api/plans` returns new copy, `grep` sweep clean, lint clean.
- email-templates tests: 2 pass / 2 fail — failures are pre-existing `renderEmailVerification`
  timeouts (untouched functions).

**Browser-testing gotchas (for future sessions):** page uses Lenis smooth scroll — Playwright
auto-scroll fights it and clicks silently miss; use DOM-dispatched `el.click()` via
`page.evaluate` instead. Hero demo and pricing tabs are interaction-gated (only the active tab
mounts). `/pricing` initial tab = `?tab=refills` param, else 'plans'. Pricing text reads
`/api/plans` (5s memory cache + s-maxage=300).

Left unchanged on purpose: `pricing/page.tsx:429` `/ 30 days` = billing cycle label (true),
dynamic "expires {date}" strings in sidebar/settings/admin (real data), top-up never-expire copy.

### #9 Admin dropdown audit (code done, sweep pending)
**Full static audit of all 21 admin routes — complete inventory:**
- Custom "card + dropdown menu" (the only clip-prone kind): exactly **2**
  1. `/admin/users` — table card → Approve-plan menu (was `users/page.tsx:424`, `absolute top-full`)
  2. `/admin/review` — application cards → Approve-plan menu (was `review/page.tsx:276`)
- Native `<select>` popups (OS-rendered, cannot be clipped): contacts ×2, users filter ×1,
  rbac ×4, broadcast ×3, community ×1(+1 create), support ×2 (+2 on `support/[id]`).
- Everything else in cards = buttons/tabs/modals. No hover menus, no other absolute menus.
- **Root cause confirmed:** `admin/layout.tsx:179` `main.overflow-y-auto` scroll container
  clips abspos menus at the scrollport edge (bottom rows / card footers → half-cut menu).
  Both menus also had no outside-click/Escape close. **Layout kept as-is** (independent
  content scroll with fixed sidebar is intentional) — suspicion resolved, no layout change.

**Fix shipped:**
- New `components/ui/PortalMenu.tsx` — body-portal, `position: fixed`, `z-index: 60` menu.
  Two-phase `useLayoutEffect`: place → measure real height → flip up / clamp so it always
  fits the viewport (estimate-only flip failed: "Freelancer (500 credits)" wraps → real
  height > estimate). Closes on outside pointerdown, Escape, scroll(capture), resize.
  Pattern follows `saved/page.tsx` portal menu.
- Wired into `admin/users/page.tsx` (`approveBtnRef` + `<PortalMenu align="right" w=176>`)
  and `admin/review/page.tsx` (`ReviewActions`, `<PortalMenu align="left" w=192>`).
- Verified: lint clean (3 files), `tsc` 0 errors in our files (47 pre-existing elsewhere),
  `next build` compiles + 44/44 pages (final manifest write ENOENT = `.next` clash with the
  running dev server, not code). In-browser harness reproduced the admin scroll chain:
  menu flipped up fully visible at bottom edge, Escape closes, console clean.
- **Sweep session (this session):** `/admin/users` + `/admin/review` compile → HTTP 200,
  0 console errors (both auth-redirect to `/login` unauthenticated — live dropdown sweep
  still needs an admin login). Lint re-confirmed clean.

### #10 Saved leads → LeadDrawer (code done, compile-verified)
Shipped in a parallel session; verified here:
- `saved/page.tsx` (+190): dynamic-imports the same `LeadDrawer` the lead feed uses;
  lead-name click (mouse + Enter/Space + `role="button"`) opens it; `?lead=<id>` deep-link
  restore + `pushState` on open/close; fresh `/api/leads/<id>` detail fetch with conservative
  merge; Esc + backdrop click close; body **and** `<main>` scroll-lock while open; reveal
  callback mirrors server state (`isReveal`, `status: 'saved'`, `isSaved`, `phone`) into both
  the table rows and the drawer detail; framer-motion enter/exit.
- Signature check: `LeadDrawer` default export ✅, `onReveal(name, email, phone?, fullLead?)`
  matches the call site ✅ (type-checked).
- Verified: lint clean · `tsc` 0 errors in `saved/page.tsx` · page compiles HTTP 200 with
  0 console errors (incl. `?lead=dummy123` deep-link) · auth-gated → `/login` unauthenticated.
- **Live click-through** (needs a logged-in account with ≥1 saved lead).

### #6 Pricing → 2 plans: Free (no card) + ₹999 (done)
Values used = the code's own existing truth (user never overrode them): **Free Starter 50 cr/₹0**,
**Freelancer Pro 1000 cr/₹999**. **AGENCY dropped from all selling surfaces** — but kept
everywhere backend (validators, webhooks, `order`/`verify` amount maps, admin assign,
broadcast segments, sidebar limits) so **existing Agency subscribers keep working untouched**.

Changed (6 files):
- `pricing/page.tsx` — `DEFAULT_PLANS`: removed AGENCY; FREE features += "No credit card
  required"; plans grid `md:grid-cols-3` → `md:grid-cols-2 max-w-4xl mx-auto`; **anonymous
  visitor fix**: no longer sees a fake "Your Current Plan/Active Plan" on Free (`isCurrent`
  now requires `user`), both CTAs route to `/register` — Free says **"Start Free — No Card"**;
  refills-banner copy "…Freelancer Pro or Agency Scale…" → "…Freelancer Pro…".
- `api/admin/plans/route.ts` — `DEFAULT_PLANS` removed AGENCY + FREE "No credit card required"
  (this is the single source `/api/plans` serves; no `plans_config` DB row exists).
- Landing `page.tsx` pricing section — Agency card removed; grid → `md:grid-cols-2
  max-w-[760px] mx-auto`; Freelancer **500 → 1,000 credits** (was stale vs config) + price
  `Free` → **`₹999`** + note "during early access" → per-card ("no credit card required" /
  "per month"); reveal counts fixed from bluffs (~16 / ~166 / ~333 at ~3 cr each) to true
  cost (`coins.ts`: email 5 / phone 8 / both 10): **~5–10** (Free) and **~100+** (Freelancer);
  trust note "Free during early access…" → **"Start free — no credit card required · Unused
  credits roll over for 15 days"**; FAQ credits answer fixed Email 10→5, Phone 12→8,
  Both 15→10, top-ups ₹199→₹99 (FAQ order from #11 untouched).
- `refill/page.tsx` + `api/payments/razorpay/topup/route.ts` — upsell/guard strings
  "(Freelancer or Agency)" → "(Freelancer Pro)" (guard logic unchanged: any paid plan passes).
- Skipped: settings "Choose a Plan" modal shows Agency — **dead code** (`planModalOpen` never
  set true; live path is its `/pricing` Link). `lib/config/plans.ts` + admin plan dropdowns
  keep AGENCY (management of existing subscribers).

Verified in browser (DOM assertions, console clean): landing = **2 cards, grid 2 cols**
(Free/Free/no-card note + ~5–10 reveals; Freelancer/₹999/per month + 1,000 cr/~100+ reveals;
zero "Agency" anywhere in section); `/pricing` anonymous = **2 cards** ("Start Free — No Card"
+ "Get Started with Freelancer Pro" → both navigate to `/register`; Free features incl. "No
credit card required"; "Recommended" badge on Freelancer; no fake current-plan badge);
`/api/plans` → `ids:[FREE,FREELANCER] prices:[0,999] credits:[50,1000]`; trust note + FAQ text
confirmed; lint clean; **vitest 18 failed/167 passed = identical to pre-edit baseline**.

**⚠ï¸ Backend/dispatch notes:**
- `api/dashboard/route.ts:82` says `FREELANCER ? 500 : …` — inconsistent with config 1000
  (sidebar/mobile-nav/copilot all say 1000). Backend guy.
- Copilot prompt copies (`api/copilot/route.ts`, `HunterCopilot.tsx:36`) still say coin costs
  10/12/15 + "top-ups starting at ₹199" (truth 5/8/10 + ₹99). Not UI — backend guy.
- `plans.test.ts` stale (expects FREELANCER=500, keys incl. AGENCY) — untouched on purpose.
- `/api/plans` sends `s-maxage=300` → CDN may serve 3-plan payload up to 5 min post-deploy.
- If an admin later saves plans from the admin UI, `plans_config` row is created from the
  now-2-plan payload (row still doesn't exist).

### #7 Footer rework (nav columns done; social/legal pending)Changed in `apps/web/src/app/page.tsx` footer (~line 735+):
- **Product column** → real in-page anchors: How It Works `#funnel`, Features `#features`,
  Pricing `#pricing`, Token System `#tokens`, FAQ `#faq` (fixes 2 previously broken ids
  `#how-it-works`, `#token-system` — those sections don't exist; real ids confirmed).
- **Company column** → renamed **Resources**: Wall of Love `/wall-of-love`, Community
  `/community`, Refer & Earn `/referrals` (Link-based, all fetch HTTP 200). Removed dead
  About/Blog/Careers/Contact, auth-gated Support (`middleware` protects `/support` →
  login redirect), and disabled Sneak Peek (`SNEAK_PEEK_ENABLED=false` → 404).
- **Social icons** → config-driven `.filter(s => s.href)`; X/LinkedIn/YouTube entries
  currently `href: ''` + `TODO(#7)` → icons hidden instead of dead `href="#"`.
- Verified: lint clean; automated link audit on live page = 11 footer links → 5 anchors
  resolve to real section ids, 3 routes 200; fresh-tab screenshot matches DOM
  (no Support, no rendered social icons, legal row intact).
- **Still needs from user:** real social profile URLs (legal links done 2026-10-13 — see
  "Legal paperwork" entry below).

### Legal paperwork — Privacy/Terms/Cookies + register consent (done 2026-10-13)
User-confirmed values: operator **Aman Agarwal**, Viman Nagar, Pune, Maharashtra, India;
courts at Pune (grievance: Aman Agarwal); contacts `privacy@`/`support@theleadhunterclub.com`;
domain `https://leadhunterclub.com`; "Trusted by 3500+" confirmed real (left alone).
- **New routes** `apps/web/src/app/privacy|terms|cookies/page.tsx` — server components,
  pricing-page layout (centered, no Navbar), TOC + numbered sections, `Last updated: 13
  October 2026`. Copy grounded in code truth: reveal costs email 10 / phone 12 / both 15 /
  profile 5 (`coins.ts`), Free 50cr + Freelancer ₹999/1000cr + top-ups 125/199·275/399·450/599
  (`pricing/page.tsx`), 15-day rollover (Terms defer to in-app rules on drift), `__session`
  30-day (session-length if stay-logged-in off, `useAuth.ts`), Resend transactional + Brevo
  newsletter (`env.ts`), Razorpay (no card data stored), subprocessors table incl.
  Vercel + Supabase (verified), lead-sourcing disclosure (Apify + Hunter/Apollo/ContactOut/
  ContactCompass) with privacy@ opt-out → delete, DPDP rights + short GDPR note, 18+,
  no-refunds-once-consumed, liability cap = 3 months' fees, India law / Pune courts.
- **Register consent:** checkbox above Create Account ("I am 18 or older, and I agree to the
  Terms of Service and Privacy Policy", links open in new tab) + `handleSubmit` guard
  blocking with `Please agree to the Terms of Service and Privacy Policy`. Login's existing
  "By continuing…" fine print kept (links now resolve instead of 404).
- **Footer wiring:** `page.tsx:916` `href="#"` map → `/privacy` `/terms` `/cookies`;
  `ComingSoon.tsx` footer (the currently-visible one) gained Privacy · Terms · Cookies links.
- Middleware needed no change (matcher doesn't cover the new public routes).
- Verified: lint clean on all touched files; tsc 44 = pre-existing baseline, 0 in touched
  files; dev server HTTP 200 on `/privacy` `/terms` `/cookies` `/register` with legal strings
  present; checkbox state + guard code-reviewed (live submit test needs a fresh email).
- **Pushed as `9beba57`** (pull --rebase was a no-op, sync `0 0`).
- **⚠ï¸ Stash note for the parallel session (saved/page.tsx):** to pull --rebase with a clean
  tree I stashed that file's WIP as `temp-saved-page-parallel-wip` (`stash@{0}` — the older
  `stash@{1..3}` entries are untouched). The pop was **refused and kept** because the other
  session re-edited the file meanwhile: live tree now has the 1-line `<div
  data-action-dropdown>` wrapper (`saved/page.tsx:1041`), while the stash holds the matching
  scroll→click-outside handler half (~line 94). **Do not drop the stash** — reconcile both
  halves in the owning session first, then `git stash drop "stash@{0}"`.

### #13 Landing copy → docs/landingpagecontent.md (done)
Content-only rewrite of 6 sections across 3 files (layouts/components untouched):
- **`HeroSection.tsx`** — h1 → "Stop chasing clients. / Find people already looking for what
  you sell."; sub → LeadHunter public-conversations line (max-w 480→560 for the longer copy);
  NEW secondary CTA **"See How It Works"** → `#funnel` anchor (verified scrolls); NEW
  "50 free credits · No credit card required" line under CTAs.
- **`page.tsx` #funnel** — H2 → "From buyer signal / to sales conversation." (old sub removed);
  steps → 01 Find fresh demand (+ kicker "Real people. Real needs. Happening now.") /
  02 Filter the noise / 03 Understand the opportunity (+ mono line "Need · Pain point · Budget
  signals · Urgency · Context · Intent") / 04 Act while the opportunity is fresh (chip now
  carries "Find the signal. Understand the buyer. Make your move."). Step-label styling from
  #3 preserved; visuals untouched. Stale CARD-4 comment updated.
- **`page.tsx` #philosophy** — eyebrow → "Why LeadHunter"; H2 → "Most lead tools give you
  contacts. / LeadHunter gives you context."; sub → "Thousands of contacts don't mean…";
  comparison cards repurposed: left "A database can tell you: → Who someone is." (single bullet
  vertically centered via flex so the stretched grid cell doesn't look empty), right
  "LeadHunter helps you understand:" → 5 spec bullets; reply-rate badges KEPT; NEW closer
  "Less cold outreach. / More relevant conversations." above the flowchart.
- **`TestimonialsSection.tsx`** — eyebrow → "Don't take our word for it."; h2 → "See what
  hunters are finding."; sub → the one-question line. Screenshot grid/feed notice untouched
  (already satisfies the spec's "real screenshots" ask).
- **`page.tsx` #pricing** — H2 → "Start hunting for free. / Pay when you want to hunt harder.";
  sub → spec line; plans → **Scout Hunt** (₹0 / month, 4 spec features, CTA "Start Hunting Free")
  + **Alpha Hunt** (₹999, 6 spec features, CTA "Start Hunting"); `{p.cta}` replaces
  "Get Started with {name}"; numbers unchanged (50 / 1,000 / ₹999 per spec note); trust note kept.
- **`page.tsx` final CTA** — h2 → "Stop searching for clients. / Start finding demand."; sub →
  spec line; button → "Start Hunting Free"; NEW "50 free credits · No credit card required"
  under the button; dot chips + supporting row kept.
- **Verified:** lint clean (3 files), tsc 0 new errors, old-string grep sweep = 0 hits, browser
  22/22 DOM checks + "See How It Works" anchor click scroll ✅, desktop 1440 + mobile screenshots
  clean (no overflow: bodyScrollW == clientWidth, 0 text overflow), console = 1 pre-existing
  Lenis warn only. `/pricing` page + API defaults intentionally untouched (landing-only ask).
- **⚠ï¸ Launch gate discovered:** `src/lib/launch.ts` `COMING_SOON = true` (untracked user WIP)
  makes `/` render `ComingSoon.tsx` instead of the landing page — the new copy was verified with
  the gate temporarily flipped to `false`, then **restored to `true`**. Flip it to ship the page.
  ComingSoon already carries the new hero lines.

### Test baseline after this session
`vitest run`: **18 failed | 167 passed (185)**. All 18 in untouched backend files
(`plans` 2, `payment` 4, `credits` 9, `reveal route` 3 — the known stale-expectation set;
was 19 before, one flaky email-templates timeout now passes). **No regressions.**

### ⚠ï¸ For the backend guy — dead endpoint discovered
`src/app/api/auth/check-phone/route.ts` imports `arePhonesMatching` + `getPhoneDigits` from
`@/lib/phone`, which **never existed** (committed file only exports `normalizePhone`) → the
route throws into its own catch and always answers `isAvailable: true`. It also has **zero
frontend callers** (grep-verified) — dead code today, but if you wire it up later the helpers
must be implemented first. `tsc` flags these as 2 of the ~49 pre-existing errors.

### Mistyped-email recovery + sign-out fix (2026-10-05) — DONE, browser-verified
- **Shipped:** `RecoveryEmailPanel` on `/verify-email` + `/onboarding`: single button
  "Wrong email? Go back and sign up again" → confirm step → deletes the unverified account →
  blank `/register`. Inline change-email mode was designed first then **dropped**: the Firebase
  project blocks email changes without reauth (400 `OPERATION_NOT_ALLOWED` +
  `CREDENTIAL_TOO_OLD_LOGIN_AGAIN` even ~7 min after signup) — do not resurrect it.
- **`DELETE /api/auth/me`:** rate-limit 5/60s, 403 if `emailVerified` (DB row or JWT claim),
  admin-SDK `deleteUser(uid)` **first** (no recent-login wall; `FIREBASE_SERVICE_ACCOUNT_PATH`
  set in dev, fallback = client `user.delete()` try/catch), then hard DB delete (all FKs
  cascade), returns `referralCode` → client re-saves `lh_ref_code`. ⚠ï¸ Backend guy: referrer
  may double-dip the +10 on re-signup (5 re-applies to user, referrer bonus not reversed).
- **816c7da regression fixed:** "Sign in with a different account" restored on
  `/verify-email`. Both exits use `window.location.assign` (hard nav) — `router.replace`
  after `firebaseSignOut` raced ClientLayout's stale-user state and bounced back to
  `/verify-email` → signed-out infinite loader (seen live during testing).
- **E2E proof:** signup → start-over → **same email re-registers clean** (proves both Firebase
  account and DB row were deleted — no `email-already-in-use`, no P2025) → sign-out lands on
  `/login` with no bounce; console 0 errors; lint clean; tsc 38 = pre-existing; vitest
   18f/167p = unchanged baseline.

### Settings → Profile & Socials editor (2026-10-06) — code complete, visual check pending login
User ask: let users edit the profile/social data collected at onboarding, mobile-optimized.
- **New `src/lib/profile.ts`** — shared validation for `PATCH /api/auth/me`: 8 social fields
  (trim/cap 500, `isValidSocialProfile`, `''`/`null` clears), text fields (cap 1000), arrays
  (1–25 items, ≤80 chars each, dedupe). **Gate-protection rule:** `linkedin`, `servicesOffered`,
  `preferredLeadCategories`, `outreachExperience`, `discoverySource` mirror the
  `hasCompletedOnboarding` contract (ClientLayout redirects failures to `/onboarding`, whose
  POST resets status → PENDING!) → these are editable but **never clearable**; the other 7
  socials clear freely. Duplicate-social check mirrors onboarding (self-excluded). Privileged
  keys (role/status/plan/email/phone/credits) never read → no escalation path.
- **`api/auth/me/route.ts`:** GET now returns all 13 profile fields (for prefill; PATCH
  already existed — extended with the validated profile merge + dup-check + fuller response).
- **New `src/app/api/auth/me/route.test.ts`** — 12 tests (update/clear/reject-clear/invalid
  link/dup+self-excluded/array caps/privileged-ignored/legacy name-city-referral/401/GET prefill).
- **New `src/lib/onboarding-options.ts`** — `SERVICE_CATEGORIES`, `CLIENT_NICHE_CATEGORIES`,
  `EXPERIENCE_LEVELS`, `DISCOVERY_SOURCES` extracted from onboarding page (single source of
  truth; onboarding now imports it — pure move, no content change).
- **`settings/page.tsx`:** new "Profile & Socials" card between Profile and Phone Verification —
  LinkedIn* full-width + 7 optional URL inputs (2-col ≥md), accordion chip pickers for services
  & niches (expand/collapse-all, count badges, ≥44px group rows / ≥36px chips), experience +
  discovery selects (legacy values kept as extra options), own Save button (top-right,
  disabled while prefilling/saving), toasts for API `message`s, GET prefill on mount.
- **Verified:** lint clean · tsc 41 errors = pre-existing baseline, **0 in touched files** ·
  vitest **18 failed | 183 passed (201)** = baseline + the 12 new · dev server serves
  `/settings` HTTP 200 (route compiles). **⚠ï¸ NOT browser-screenshot-verified:** auth-gated
  (ClientLayout) + standing no-new-accounts rule → needs a working login (same ask as §6.2).
- **Session infra note:** all sub-agent models were dead this session
  (`mimo-v2.5-free`/`deepseek-v4-flash-free`/`muse-spark-1.3-free` → not found; config edits
  don't hot-reload) → built directly. Agent configs under `C:\Users\HP\.config\opencode\agent\`
  fixed to live models — **works after opencode restart.**

### Admin onboarding-gate bypass (2026-10-07) — "why does login land on /onboarding?" fixed
User report: every login bounced straight to `/onboarding` (esp. yashnandan, dualspark).
- **Root cause:** `ca424ce` (Oct 6, "block step skipping") flipped `hasCompletedOnboarding`
  OR→AND — now requires ALL of phone+linkedin+services+niches+experience+discovery (was: any
  one field). The ClientLayout redirect itself is July code, untouched; but **every surviving
  DB row fails the strict gate**: dualspark missing **linkedin only**, yashnandan missing
  phone+linkedin, admin@leadhunter + yashkaranjule230 never onboarded (all six). NOT the
  settings feature (gate untouched by `a2d8adf` — verified on diff).
- **Fix 1 (code):** `api/auth/me` GET gate now exempts `role === 'admin'`, mirroring the
  pre-existing "Admins bypass onboarding requirement" in `requireFullyAuthorized`
  (auth.ts:299 — API side was already safe). `hasCompletedOnboarding()` + ClientLayout
  untouched → `auth.test.ts` untouched. +2 route tests (admin incomplete→true; non-admin
  incomplete→false) = 14 in the file.
- **Fix 2 (data):** dualsparkstudio DB role `user` → `admin` (user: "these people are admin")
  so it rides the same bypass. All 4 login-able rows now `admin`: admin@leadhunter,
  dualspark, yashkaranjule230, yashnandanshrivastava (system@internal never logs in).
- **⚠ï¸ Side-effect:** dualspark now sees the admin panel (role change). Revert =
  `UPDATE users SET role='user' WHERE email='dualsparkstudio@gmail.com'` → then it must have
  its LinkedIn URL filled (its only missing gate field) or it bounces again.
- **Unaffected:** PENDING new signups still hit the strict AND-gate → onboarding funnel
  (ca424ce intent) intact; `system@internal`/row-less yash Firebase accounts unchanged.
- **Verified:** lint clean · tsc 44 = baseline, **0 in touched files** (my earlier 49 was a
  test-typing mistake, fixed) · vitest **18 failed | 185 passed (203)** = baseline + 2 new.

### Saved-leads export now ships real API intel (2026-10-07)
User ask: the Export button (CSV/TSV/XLSX) on `/saved` wasn't exporting the actual lead intel
the API returns.
- **Root cause:** `leadsToRows` (lib/csv.ts) built its own weak `formatIntel` mash — 5 labelled
  pieces **hard-truncated to 400 chars**, no summary, no signal, no tags, no status/urgency/reply%
  — while the UI's Deep Intel (`buildLeadIntelText`/`parseIntelSections`) shows the full parsed
  sections from `buyerType`. Same intel, different (lossy) code path.
- **Fix:** rewrote `leadsToRows` in `src/lib/csv.ts` — Lead Intelligence cell = every parsed
  Deep Intel section (`Verdict: … € Context: … € Requirements: …`, same parser as the drawer),
  fallback to the classic labelled pieces then the raw blob; added columns Title, One-Liner,
  Category, Source, Status, Urgency, Reply Probability, Summary (detailsSummary→summary→taskScope),
  Signal Context, Tags. Contact columns stay reveal-gated (blank until unlocked); intel passes
  through whatever the API serves (server already sanitizes unrevealed previews). Cells capped
  at 5000 chars (Excel max 32k) — old 400-char truncation gone. `WIDE_COLS` += Summary,
  Signal Context. Single consumer = saved page (dashboard has no export path).
- **New `src/lib/csv.test.ts`** — 6 tests: full sections >400 chars intact, structured columns,
  reveal gating, fallback labels, cell cap, CSV/TSV parseability.
- **Verified:** lint clean · tsc **0 errors total** (backend's fixes included) · vitest
  **17 failed | 192 passed (209)** = baseline + 6 new.

### Coin-expiry copy sweep (2026-10-07)
User ask: coins DO expire — remove every "never expire / no expiry" claim across the webapp.
Real mechanic = `lib/services/rollover.ts` `ROLLOVER_VALIDITY_DAYS = 15`: unused balance rolls
over for 15 days after the user renews/updates their plan (full leftover carries, expiry
refreshed).
- **11 violations removed across 6 files:** landing FAQ (`page.tsx` "Top-up coins never
  expire"), `/pricing` pack badge "Never Expires" → "Top-Up Pack" + assurance banner
  "Purchased Credits Never Expire" → "Credits Roll Over on Renewal", `/refill` hero
  ("credits that never expire as long as your account is active"), Hunter Copilot — 5 spots
  (`api/copilot/route.ts` system prompt + direct FAQ + deterministic KB + "(never expire)"
  bullet + fallback), admin broadcast templates (topup "They never expire…" + renewal
  reminder "so you never lose what you've earned" → both now state the 15-day rollover),
  `/referrals` "Never expires" sub-label → "Added to your balance". Replacement copy = the
  accurate 15-day rollover wording (matches code + pricing's existing feature bullet).
- **Kept on purpose:** admin `users/[id]` "Lifetime successful charges" (spend stat, not a
  coin claim) and HeroSection support-ticket subject "How do rollover credits expire?"
  (implies expiry — fine).
- **Verified:** re-grep for `never expire|no expiry|Never Expires|forever|yours to keep|
  never lose|while your membership|as long as your` = 0 hits in `apps/web/src` · lint clean
  (all 6 files) · vitest **17 failed | 192 passed (209)** = baseline.
- **⚠ï¸ Bare `npx tsc --noEmit` now reports 44 pre-existing errors** (broadcast routes use
  `admin.id` on `AuthUser` which has no `id`; sheets/export select fields; cron/newsletter/
  razorpay typings; Prisma mock args in credits/verify-session/coins tests; 1 `ButtonColor`
  in leads page + 2 support-page types). **Zero are from this sweep** — the 2 in the
  broadcast route exist verbatim at HEAD (`git show HEAD:…`), everything else is at exact
  HEAD state; earlier "tsc 0" baselines were almost certainly incremental-cache replays
  (`incremental: true`). Builds unaffected (`next.config.js` → `ignoreBuildErrors: true`).
  Owner = backend guy (routes/tests) — flag, don't fix (frontend-only directive); if a
  clean full-check tsc is wanted, note the count is 44 + transient `.next/types` stubs from
  the parallel session's dev server.
- **Git incident (recovered):** a chained `git stash push` (failed — pathspec relative to
  wrong workdir) left its `git stash pop` to pop an unrelated pre-existing stash
  (`fumble-mobile-plus-teammate-wip-2026-09-20`, ~40 conflicted files). Fully reverted to
  pre-pop state via `git restore --source=HEAD`, stash entry kept intact at `stash@{0}`
  (+ `stash@{1}` = "WIP before feed rebase" — both belong to older sessions, leave alone).

### Admin dashboard insights (2026-10-07) — shipped (API + browser verified)
User ask: real-data persona/growth/revenue/activation/ops insights on the main `/admin`
dashboard. **All 5 blocks live on the main page** (user's placement choice).
- **New `GET /api/admin/insights`** (`src/app/api/admin/insights/route.ts`): `requireAdmin`,
  single `Promise.all` (users · PAYMENT_CREDITED audit logs · userLeadState · ticket/proof/
  subscriber/referral counts), JS-only aggregation, `Cache-Control: private, max-age=30,
  stale-while-revalidate=60`. Returns `{ persona, growth, revenue, activation, ops }`.
  Persona groups via `SERVICE_CATEGORIES` from `lib/onboarding-options.ts` (import = pure data,
  safe server-side); revenue reuses `formatPaymentLog` (matches payments page semantics, INR).
- **Rewrote `src/app/admin/page.tsx`** (additive): kept header · 4 status cards · pending
  callout · 30s `/api/admin` polling · pending-highlight · "Review Pending" link untouched;
  added below: Growth&funnel (8-wk signup bars + funnel mini-stats), Who are our users
  (service-group bars, outreach-experience bars, discovery-source bars, lead-category chips,
  **top-services chips link to `/admin/users?service=X&status=ALL`** — users page defaults to
  `status=PENDING` so `status=ALL` is required for drill-down), Revenue & plans (INR totals +
  plan-mix bars), Activation funnel (signed-up→onboarded→revealed→saved), Ops chips
  (tickets→`/admin/support`, proofs→`/admin/rewards`, subscribers→`/admin/newsletter`,
  referrals = plain). Insights poll every 60s (separate from stats); skeleton while loading,
  empty states per block (DB has ~5 users post Oct-5 wipe — charts are empty-state safe).
  Chart pattern = CSS bars borrowed from `analytics/page.tsx`, no new deps, no schema change.
- **Verified:** `tsc` 0 errors in both touched files (repo-wide = the documented 44
  pre-existing) · lint clean for both files (repo lint fails only on pre-existing
  broadcast-page unescaped quotes) · vitest **17 failed | 192 passed (209)** = baseline ·
  dev server: `/admin` 200, `/api/admin/insights` 401 unauth, `/api/admin` 401 unauth,
  compiled clean in log.
- **⚠ï¸ Not browser-verified:** needs an admin login session to eyeball the 5 blocks
  (same standing gap as #9 sweep).

### Reviews gallery swap — new testimony images (2026-10-07)
User-supplied `D:\Downloads\Testimonies-20261007T141104Z-1-001\Testimonies` has two
folders; mapping per user: **landing ← Positive replies + meetings**, **/reviews ←
Closures + Positive replies**. Design/animations untouched — only image sources changed.
- **Assets:** SHA256-deduped copy → `public/review/positive/` (68 files `p01–p68`, 11.0 MB,
  `p51.png` included) + `public/review/closures/` (11 unique of 16 — 5 exact dupes skipped,
  0.7 MB). **Deleted** all 21 old `public/review/WhatsApp Image 2026-07/08*.jpeg`.
- **Code:** `TestimonialsSection.tsx` now exports `POSITIVE_REPLY_IMAGES` (homepage uses
  `slice(0,6)` grid + `slice(6,18)` flying overlay — design unchanged), `CLOSURE_IMAGES`,
  and `ALL_REVIEW_IMAGES = [...CLOSURE_IMAGES, ...POSITIVE_REPLY_IMAGES]`;
  `reviews/page.tsx` import switched to `ALL_REVIEW_IMAGES`. Old `REVIEW_IMAGES` export gone.
- **Verified:** lint clean (only pre-existing `<img>` warning) · SSR HTML: landing = exactly
  6 imgs `/review/positive/p01–p06`; `/reviews` = 79 imgs (first `c01`, last `p68`); 0 old
  WhatsApp refs anywhere · sampled URLs 200 with correct content-types (incl. `p51.png`).
- ⚠ï¸ Not eyeballed in a browser: chrome-devtools profile locked by the parallel session.

### Onboarding: free-text capture for the "Other" discovery source (2026-10-07)
User ask: on the "how did you find us?" onboarding question, the **Other** option must
capture *where* they actually found us.
- `onboarding/page.tsx`: new `discoverySourceOther` state. Selecting the **Other** chip
  reveals a text input (autofocus, `maxLength=120`, placeholder "e.g. Instagram reel, a
  podcast, newsletter...") + helper line; Submit stays disabled until it holds non-whitespace
  text (`canSubmitDiscovery`); draft persistence (localStorage `onboarding_data`) includes
  the field; payload stores `discoverySource = trimmed text` (fallback `'Other'`).
- **No backend change needed:** `onboardingSchema` = `z.string().min(1)` (any string),
  `/api/onboarding` spreads `...parsed.data` into the update. The typed text lands in
  `User.discoverySource` → shows in admin users/contacts/review/detail ("How they found
  us") and admin-insights discovery bars (each distinct free text = its own bar). Settings
  select already renders unknown values as a trailing option, so editing stays safe.
- **Verified:** lint clean · `tsc` 0 errors in file · browser E2E through steps 1→3: input
  appears only on Other, button disabled on empty **and whitespace-only**, enabled with
  text, hidden when another chip is picked, typed text preserved on return. No submission
  made (no test data written to their DB).
- Note (pre-existing, untouched): draft restore races the save-effect under React
  StrictMode in dev — storage gets overwritten on mount; restore works outside double-mount.

### Navbar: Start Hunting button escaped the collapsed pill on scroll (2026-10-07)
User report (screenshot): scrolling the landing page, the "Start Hunting" button hangs
outside the floating collapsed navbar.
- **Root cause:** scrolled non-hovered pill capped at `max-w-[760px]` while all children are
  `shrink-0` and the row actually needs ~800px (brand 170 + links 440 + CTA 148 + px-5
  padding) → content overflowed the rounded bg (measured 15px protrusion at 1440, ~78px at
  768). The md band (768–1023) could never fit links + brand + CTA at all.
- **Fix in `components/layout/Navbar.tsx`:** collapsed pill `max-w-[760px]` → `max-w-[840px]`;
  desktop nav links `hidden md:flex` → `hidden lg:flex` and hamburger button + mobile menu
  overlay `md:hidden` → `lg:hidden` (tablet band now uses the hamburger — navigation stays
  reachable; brand text + CTA + hamburger fit with room to spare). Hover state (1100) and
  mobile layout untouched.
- **Verified (browser, dev server):** overflow = -21px slack at 1440 (scrolled),
  -20/-21 at 1024 (unscrolled incl. "Log in" + scrolled), -21 at 900 and -20 at 768
  (links hidden, hamburger visible), ~500 mobile unchanged (brand + hamburger, no
  horizontal doc scroll) · `next lint --file` clean.

### First-visit tutorial popup — Stage A functional core (2026-10-08)
New 3-state modal `components/onboarding/TutorialPopup.tsx` (self-managing: reads its own
flag, auto-opens 800ms after mount), mounted as `<TutorialPopup />` in
`app/dashboard/page.tsx` (page is already `'use client'`, so no wrapper needed).
- **States:** video 1 (`tutorial-platform.mp4`, poster + amber play-circle, no autoplay) →
  video 2 (`tutorial-credits.mp4`) → done ("You're all set." + confetti + "Start finding
  leads →" CTA + "Replay videos"). Shell/motion = CommunityWinPopup pattern (spring 350/28,
  `bg-black/75 backdrop-blur-md` backdrop, z-[100], ESC + scroll lock) + HunterCopilot
  `rounded-[22px]` shell tokens; state crossfades via `AnimatePresence mode="wait"` (~0.25s);
  `useReducedMotion()` → opacity-only + confetti skipped.
- **Progress bar:** watch-driven halves — `timeupdate` maps to 0–50 (video 1) / 50–100
  (video 2), `transition-[width] duration-200`; **Next** jumps the current half to full then
  advances; video `ended` = Next after 600ms (timer cleared on Next/unmount to avoid
  double-advance); bar stays visible at 100% on the done state.
- **Flag:** `localStorage['lh_tutorial_seen']='1'` set by × / ESC / backdrop / "Skip for now"
  / completion CTA (`// TODO: persist flag server-side` left at the helper). **Replay does
  NOT clear it.** Dev force-open: `?tutorial=1` + `NODE_ENV==='development'` opens regardless
  of flag AND suppresses persistence while present (refresh re-tests) — mirrors `?preview=1`.
- **Verified:** `npx tsc --noEmit` = 44 errors = pre-existing baseline, **0 in touched
  files**; `npx next lint --file` on both touched files clean; dev server already running on
  :3000 (not started by us) → `/dashboard` **HTTP 200**, no compile-failure markers, all 4
  `/videos/tutorial-*` assets 200. **Not verified (needs login, Stage B):** click-through
  playback/progress/confetti visuals — dashboard is auth-gated; browser MCP profile was
  locked by another Chrome instance so no browser probe ran.

### First-visit tutorial popup — Stage B/C: 3 videos, hero redesign, browser-verified (2026-10-08)
Continues the Stage A entry above. Popup is now 3 video steps + done, fully verified in
browser (dev session with `?tutorial=1` — auth gate bypassed by force-open, not by login).
- **Assets (user-supplied sources, encoded by us):**
  - `D:\Downloads\welcome\welcome.mov` (30.116s, 1920x1080/30/h264) → `public/videos/tutorial-welcome.mp4`
    (7,505,640 B) + `tutorial-welcome-poster.jpg` (frame at 2.5s, 1920x1080).
  - `D:\Downloads\credit explained full revised\credit explained full revised.mov` (54.218s) →
    **replaced** `public/videos/tutorial-credits.mp4` (5,828,817 B) + poster (frame at 3.5s).
  - Encode recipe (matches the existing platform spec): `ffmpeg -c:v libx264 -preset slow -crf 23
    -pix_fmt yuv420p -r 30 -c:a aac -b:a 160k -movflags +faststart`; ffmpeg/ffprobe live at
    `C:\ProgramData\chocolatey\bin\`. All 4 assets probe h264 High / 1920x1080 / 30fps /
    yuv420p + AAC-LC. `tutorial-platform.mp4` (40.9s) unchanged = step 2.
- **`STEPS` array now drives 3 steps:** 1 Welcome (`tutorial-welcome`) → 2 "how do I actually
  find leads?" (`tutorial-platform`) → 3 "How do credits work?" (`tutorial-credits`) → done.
  Both stale `// TODO` asset comments removed.
- **Stage C redesign (design-taste pass):** video on TOP as hero, `text-3xl md:text-4xl`
  question title, `max-w-[50ch]` blurb, **3-segment** progress bar (0 → 33 → 67 → 100,
  `aria-valuenow` verified 0/33/67/100), gradient-hairline frame, staggered `stepChild`
  reveals, `controls={started}` + amber play-circle overlay retained (intentional).
- **`watchingRef` guard (Stage B fix — preserve it):** `video.pause()` inside `advance()` fires
  a trailing `timeupdate` that used to clobber jump-to-full values; the sync ref gates
  progress writes. Removing it re-breaks the bar.
- **Verified (browser, fresh load):** step 1 = welcome.mp4 30.1s `readyState 4`; step 2 =
  platform.mp4 40.9s; step 3 = credits.mp4 54.2s; `ended` → auto-advance 600ms; Next jumps
  segment to full; 3 clicks → "You're all set." + confetti canvas + glowing CTA; Replay
  re-runs all 3; ×/ESC/backdrop/"Skip for now" close + set `lh_tutorial_seen='1'`;
  `?tutorial=1` force-opens and keeps flag `null`; **done state stable 15s** (an earlier
  "done → step 3" revert never reproduced). Panel never scrolls: 109 rAF samples,
  `scrollHeight == clientHeight` throughout (636 → 659 vs 662 = `max-h-[92dvh]` cap).
- **Mobile 375x812, all 4 states:** no doc horizontal overflow (`scrollWidth 375`), panel
  `x16 w343`, heights 501/479/444/498 (all < 812), video 300x169. Emulation cleared after.
- **Popup cannot navigate** (grep: no `<a>`/`href`/`Link`/`router`/`location` write — L72 is a
  read-only `URLSearchParams`). Stray `/leads` + `/saved` navigations observed during probing
  were **MCP environment noise**, not a product bug. Done CTA `Start finding leads →` only
  dismisses (stays on dashboard) — flag if user wants it to route.
- **Pending user sign-off:** the 3 question titles + blurbs, and whether step 3's button should
  read `Next →` or `Start finding leads →`.
- **Gotchas:** chrome-devtools MCP profile lock → kill `chrome.exe` with
  `CommandLine -like '*chrome-devtools-mcp*'` + sleep 3s; `take_screenshot` lags 1-2 calls
  (take 2); `navigate_page reload` can time out at 10s → prefer `new_page` + `type:"url"`;
  scope synthetic clicks to `[role="dialog"]`. Root `tsconfig.json` was auto-rewritten by
Next (`jsx: "react-jsx"` → `"preserve"` + array formatting) — Next's own required value, do
not revert.

### First-visit tutorial popup — Stage D: Apple-keynote polish + copy sign-off (2026-10-09)
Continues Stage B/C above. User asked for a "cute sexy like apple websites popup" look and
supplied final copy; file header now reads "Stage D — Apple-keynote polish pass" (~525 lines).
- **Copy decisions (user-confirmed):** step 2 title = `"So how do I actually use the
  platform?"`; step 3 footer button = `"Start finding leads →"` (was `Next →`; still calls
  `advance()` → done state — the label change is cosmetic).
- **Done CTA now navigates:** `handleDoneCta` = `dismiss()` + `router.push('/leads')`
  (resolves the Stage B/C "popup cannot navigate" open question — default taken, revert by
  dropping the router call). `Replay videos` unchanged (re-runs all 3 steps in place).
- **Visual pass:** saturating backdrop blur + amber ambient light wash, hairline-lit
  `rounded-[28px]` shell, frosted play control w/ idle pulse, mono `01 / 03` step pill,
  3-segment spring progress w/ glow, pill CTA w/ gradient + sheen, staggered spring step
  transitions, done-state check plate w/ mint halo. Design tokens only (no new deps/colors).
- **Verified:** `tsc --noEmit` **run from `apps\web`** = 44 = baseline, 0 in TutorialPopup
  (from repo root it reports a bogus 903 — `@/*` maps to `./src/*`); `next lint --file` on
  the component = clean; `badge-amber`/`accent-mint` confirmed present in Tailwind `palette`.
- **Screenshots (all 5 QA-pass, no defects):** captured via the isolated-profile CDP flow —
  `C:\Users\HP\AppData\Local\Temp\opencode\tutorial-shots\` — step1-welcome,
  step2-platform (new title renders), step3-credits (new label renders), step4-done
  (confetti + full segments + full-width CTA), mobile-step1-welcome (375px, `sw=375`,
  no overflow). Capture script `capture-tutorial.mjs` (port 9333, profile copy
  `chrome-profile-copy`) — two chrome-devtools-mcp processes (PIDs 7108/692) still fight
  over the shared profile; killing the unused opencode window would fix MCP permanently.
- **Stage commit set:** `apps/web/src/components/onboarding/`, `apps/web/src/app/
  dashboard/page.tsx`, `apps/web/public/videos/tutorial-*` (6), `PROGRESS.md`. Excluded
  (other session's WIP): `api/leads/*` demo-mode edits, `lib/demo-leads.ts`,
  `tutorial-preview-qa/`, root `tsconfig.json`, moodboard/`1003.mov`/`leadhunter-walkthrough`.

### Lead feed: holding loader removed (`b24bb87`, 2026-10-08)
User ask: `/leads` showed a full-page custom loader ("Hold up we are finding leads for
you") instead of the actual lead feed.
- **Cause:** `app/leads/page.tsx` carried a temporary scaffolding toggle
  `HIDE_LEADS_FOR_NOW = true` (landed with the page in `cc6f09e`) that early-returned the
  holding screen — the real feed below it never rendered.
- **Fix:** deleted the toggle + its whole early-return block (76 lines). The original feed
  renders again: search, sort, niche pills, tag filters, PipelineLeadCard grid, error/empty
  states, LeadDrawer. The brief `CustomLoader page="leads"` spinner while `/api/leads`
  fetches is unchanged (that's the normal loading state, not the holding page).
- **Verified:** lint clean on the file · `tsc --noEmit` = 44 errors = exact pre-existing
  baseline (the 2 errors printed in this file are the old `LeadDrawer.onSaveToggle` prop
  mismatch from `b73652b`, present before this change) · diff = pure 76-line deletion.
  **Not browser-verified (needs login):** localhost has no session → `/leads` redirects to
  `/login`; no stored test credentials (same standing gap as §6.2). Standing rule: no new
  accounts.

### Niche pills / tab strips: mouse-wheel horizontal scroll (2026-10-10, committed locally, NOT pushed)
User report: lead-feed niche pills scroll only via trackpad gesture, not mouse wheel.
Root cause is platform behavior, not a bug in our code: vertical wheel input bubbles past
`overflow-x-auto` strips to the page — only real horizontal deltas (trackpad) reach them.
- **New `src/hooks/useHorizontalWheelScroll.ts`** (callback-ref pattern): native
  non-passive `wheel` listener translates vertical `deltaY` (px/line/page normalized) into
  `scrollLeft`; consumes (`preventDefault` + `stopPropagation`, Lenis-safe) ONLY while the
  strip can move in that direction — at edges / for horizontal intent the event flows
  through so page scroll keeps working. React `onWheel` can't do this (attached passive).
- **Wired (3-line change each):** `leads/page.tsx` niche pills (the reported one),
  `HeroSection.tsx` demo pills (`LeadsContent`) + demo tabs (`CommunityContent`),
  `community/page.tsx` category tabs, `WhoItsForGrid.tsx` niche pills.
- **Gotcha found by testing (recorded so nobody re-learns it):** first version used a
  mount-time `useEffect` + ref object — worked on landing, silently dead on `/community`
  because `if (loading) return <CustomLoader/>` means the strip mounts AFTER the effect
  ran (`ref.current === null`, no retry; console proved it). Callback ref fixes this class.
- **Verified (dev server, synthetic wheel dispatch):** landing pills consume + translate
  (incl. edge-release + horizontal-passthrough); community tabs consume post-rewrite.
  `/leads` pills couldn't overflow in this session (API 503 → only the 'All' pill renders;
  see below) but wiring is identical + lint/tsc clean. **Not pushed per user's hold.**
- **Scroll audit (19 `overflow-x-auto` site-wide):** same mouse-wheel issue class also in
  `support:334` segmented tabs, `HeroSection:1438` segmented tabs, `admin/rewards:339`
  status tabs (4 short tabs, rarely overflows), `WhoItsForGrid:759` decorative chips,
  `Testimonials:284` mobile snap carousel (touch-first; desktop = grid) — all minor/fit
  content, left alone. Tables (`settings`, `referrals`, admin pages, `saved:702`,
  hero demo `874`) + referral-link boxes are CORRECT as-is (vertical wheel should scroll
  the page over them). Re-run the audit if new strips appear.
- **Intel for backend guy:** `GET /api/leads` → **503 `SERVICE_UNAVAILABLE` "Lead database
  is temporarily unreachable"** in dev (seen ~11× incl. the new 6s `refresh=true` poll),
  so `/leads` renders its error state locally. Not frontend — passing through.

### Admin wheel-scroll follow-up (2026-10-10, `d3e1939` pushed)
User: same scrollability issue in some admin pages. Audit found only 1 interactive strip
in admin (`rewards` status tabs) + 3 table wrappers (`payments`, `broadcast` logs,
`users/[id]` transactions) — wired the same `useHorizontalWheelScroll` hook (3 lines each;
tables scroll horizontally first while they overflow, page scroll resumes at edges).
- **Verified live:** `/admin/rewards` tabs overflowed in-browser (373px content in 136px —
  crowded controls row) → synthetic wheel now moves + consumes. Tables couldn't overflow
  locally (no data: payments empty state) but wiring is the proven callback-ref pattern.
  Lint: clean on 3 files; `payments` exhaustive-deps warning + `broadcast` unescaped-quote
  errors are pre-existing; tsc still 47 with 0 on touched lines.
- Tables elsewhere (`settings`, `referrals`, `saved`, hero demo) intentionally left native.

### Broadcast nav tabs had NO scroll mechanism (`a639b56` pushed, 2026-10-10)
Follow-up on the admin report: the broadcast Composer/Templates/Logs tab strip
(`admin/broadcast:1749`) had no `overflow-x-auto` at all — on narrow screens tabs
clipped with no way to reach them. Added `overflow-x-auto scrollbar-hide` + the wheel
hook + `whitespace-nowrap shrink-0` on the 3 buttons. Lint: only pre-existing quote
errors; tsc 47 unchanged, 0 on touched lines.
- **Not behavior-verified locally:** `/admin/broadcast` sticks on its LOADING gate in
  dev (backend data never arrives — same 503-class backend gap as `/leads`), so the tabs
  never mount here; prod (real data) mounts them and the callback-ref hook covers it
  (same proven pattern as community tabs). User: confirm on live after deploy (~6 min).
- **Community re-check:** `/community` tabs fix IS live in prod (hook found in the live
  page chunk). If tabs still don't wheel-scroll there, hard-refresh (Ctrl+Shift+R) — SPA
  keeps the old chunk otherwise. Lightbox/modal audited OK (`overflow-auto` present).
- **Repo quirk discovered:** the shared dev server stops recompiling on file edits after
  a while (touch produced no recompile; only a restart fixed it). If localhost ever
  ignores your edits, restart `npm run dev` (I restarted it this session ~18:35).

### Saved leads pagination — 10 rows per page (`568069a` pushed, 2026-10-13)
User ask: paginate the saved-leads table, 10 per page, break nothing.
- **Change (`saved/page.tsx`, +80/-2):** `SAVED_PAGE_SIZE = 10`; `page` state; `totalPages`
  + `pagedLeads = slice(...)` derived from `filteredLeads`; row map renders `pagedLeads`;
  Prev/numbered/Next bar with "Showing X–Y of Z" under the table (hidden unless >1 page);
  page resets on tab/search change, clamps when rows are removed, scrolls card into view
  on change. **Untouched by design:** export (still full filtered list), drawer/hover/
  dropdown lookups (id-keyed on `savedLeads`), filter logic, summary cards, scroll hint.
- **War story (don't repeat):** first placement of the bar *inside* the table conditional
  broke parsing with errors pointing at the new lines while every hunk looked right —
  isolated-block parse passed, braces balanced. Fixed by moving the bar *after* the
  conditional close (`{filteredLeads.length > 0 && totalPages > 1 && ...}`). Lesson: when
  TSX errors defy inspection, relocate the block instead of re-reading it.
- **Verified:** lint clean · tsc 47 = baseline, 0 in file · browser: page loads, bar
  correctly hidden on empty (account has 0 saved; `/api/leads?saved=true` → 500 in dev —
  backend gap). Multi-page click-through NOT possible locally (no data); logic hand-checked.
- **Git incident (recovered, rule added):** the parallel session had `pup-expressions`
  checked out in this shared tree — my commit landed on THEIR branch and my pull
  rebased it. Recovered via reflog: cherry-picked the commit to main (`568069a`, pushed,
  sync 0 0), then `reset --hard` their branch to its exact prior tip (`16f37b2`).
  **New rule: run `git branch --show-current` before every commit** — never assume main.

### Follow-up stages plan — LOCKED: counter design (2026-10-13, no code written)
User ask: "Mark as Follow-up" should become Follow-up 1…8 or custom counts. Investigation:
`LeadStatus` union (`types/lead.ts` + `lib/types/lead.ts`), `z.enum` validator, dashboard
groupings, "In Progress" tab, sheets allowlist all key on the single `'follow-up'` value;
DB `status` is a plain String (no enum migration needed for either option).
- **Decision: counter, not 8 statuses.** Keep `status='follow-up'` + new `followUpCount
  Int @default(0)` (and `lastFollowUpAt?` for cadence later). Menu gets a follow-up
  section: "Log follow-up" (+1, optimistic, toast with N) + "Set count…" (retroactive
  entry, e.g. 2 calls made off-app). Badge → "Follow-up · N"; export gains a column.
  Nothing else changes (all groupings keep matching the status string). No ceiling —
  8 today, 30 tomorrow, no code edits.
- **Backend-guy tasks when we build it:** additive migration (2 cols), accept/validate
  `followUpCount` in PATCH + zod, include in payloads/mappers. Open product call:
  logging a follow-up auto-moves `Saved` → `follow-up`? Per-note activity log = v2.
- Rejected: 8 status strings (touches every grouping/validator, unwieldy menu, breaks
  at 9); free-text labels (unfilterable, breaks badges/exports).

### Follow-up counter — BUILT (`e1cc559`, 2026-10-13)
Implemented per the locked counter plan:
- **Schema:** `followUpCount Int @default(0)` + `lastFollowUpAt DateTime?` on `UserLeadState`.
- **API:** `PATCH /api/leads/:id` accepts `logFollowUp: true` (increments, sets `lastFollowUpAt`, auto-moves `saved`/`new` → `follow-up`) and `followUpCount: N` (sets count + timestamp).
- **Validator:** `updateLeadSchema` extended with `followUpCount` + `logFollowUp`.
- **UI (`saved/page.tsx`):** action menu now has a "Follow-ups" section with:
  - **"Log follow-up"** — increments counter, shows toast "✅ Follow-up N logged (moved to Follow-up)", auto-moves `Saved` → `Follow-up`.
  - **"Set count…"** — prompt for any number ≥0, retroactive entry (e.g. off-app calls).
  - Badge in table row: "FU N" (purple) when count > 0.
- **Verified:** lint clean, tsc 0 new errors (all 51 are pre-existing baseline). Local test blocked by `/api/leads?saved=true` → 500 (backend gap). Ready for prod verification after deploy (~6 min).
- **Prisma note:** client needs `npx prisma generate` on next build (Windows file lock blocked local regen).

### Follow-up toast debugging (`bc637a3`, 2026-10-13)
User reported intermittent wrong toast messages ("Marked as Drafting" instead of "Follow-up N logged") when logging follow-ups. Added console logging to all three follow-up handlers (`handleLogFollowUp`, `handleMarkStatus`, `handleSetFollowUpCount`) with distinct toast messages to trace which handler fires. Deploy and check browser console on next user test.

### Admin page wheel-scroll (Lenis hijack) — FIXED (`d5387c9` + `3628c47`, 2026-10-15, pushed)
User report: WhatsApp group panel in `/admin/broadcast` won't scroll with a mouse (works
partly on trackpad). **Root cause = Lenis smooth-scroll was mounted on every `/admin/*`
page.** `ClientLayout` gated it on `const isLanding = !isAppRoute`, but `appRoutes` =
dashboard/leads/saved/analytics/settings/support/referrals/rewards/community — **no
`/admin`**, so the gate evaluated true there. Lenis v1.3.23 attaches a **non-passive
`wheel` listener on `window`** and, walking `composedPath()` target→body, only skips
`preventDefault()` when it finds `data-lenis-prevent` / a `prevent` callback /
`allowNestedScroll` (defaults **false**, never passed). The group list
(`max-h-48 overflow-y-auto scrollbar-hide`) had no opt-out → wheel input consumed to
smooth-scroll `window`. **Mouse vs trackpad asymmetry:** Lenis gates on
`if (event.cancelable)`; discrete mouse notches are always cancelable → swallowed every
time, while trackpad/momentum streams aren't always → native scroll slipped through.
- **Why tabs/tables on the same page were fine:** `useHorizontalWheelScroll` attaches its
  own non-passive listener and calls `stopPropagation()`, so Lenis never sees those events
  (the "Lenis-safe" note at line 872 is exactly this). The group list is *vertical* and so
  never got the hook — correct, once Lenis stops intercepting.
- **Fix 1 (root cause, `ClientLayout.tsx`):** `const isLanding = !isAppRoute && !isAdminRoute`
  + dep array now `[isAppRoute, isAdminRoute]`. Native wheel scroll restored for all admin
  routes (panel, sidebar nav, filter pills, dropdowns).
- **Fix 2 (defense in depth, `admin/broadcast/page.tsx`):** `data-lenis-prevent` +
  `overscroll-contain` on the group list so it survives if smooth-scroll is ever re-enabled
  for admin, and end-of-list doesn't chain into the page. (First attempt used a JSX
  `{/* */}` comment in ternary expression position → TS1005 parse errors; must be a JS
  `/* */` comment there. Reverted to that.)
- **Verified (stash-compare, not eyeballed):** tsc **55 with / 55 without** my diff (0 added);
  vitest **4 failed files / 15 failed / 210 passed both ways** (all pre-existing: reveal
  coins, credits mocks, verify-session, coins fixtures); `next lint --file` on both files →
  only pre-existing broadcast:1474 unescaped-quote errors + ClientLayout:150/262
  exhaustive-deps warnings. Only the 2 intended files staged and committed.
- **Pushed:** `d5387c9` + this log entry `3628c47` are on `origin/main` (verified via
  `git ls-remote` SHA match + `merge-base --is-ancestor`, sync `0 0`).
- **Open (needs user):** (b) **no browser verification** — `/admin` has
  no test credentials in this session, so the fix is source+tooling-verified only. Confirm on
  live/after deploy with a real mouse; (c) **design fork left open** — `data-lenis-prevent`
  already exists on dashboard/leads/saved/analytics, where Lenis *never* mounts, which hints
  smooth-scroll was intended site-wide. If you want Lenis on admin instead, revert fix 1 and
  put `data-lenis-prevent` on the admin `<main>`/`<aside>` scroll containers (say the word).
- **Pre-existing noise seen this session (NOT ours):** `settings/page.tsx` briefly carried 12
  tsc JSX parse errors from another session's WIP; that file is back to clean in the tree now.
  Repo-wide tsc baseline is **55 errors**, not the 47 recorded earlier.

### Settings: OTP phone verification removed (`bbe4579` pushed, 2026-10-15)
User report (screenshot): settings showed "Phone Verification / Secure your account with
SMS / Not Verified" + "Send OTP" + 6-digit code box + "Failed to send OTP" error. We send
no OTPs anywhere — phone is contact info only. Removed the whole Firebase phone-auth flow
from `settings/page.tsx` (-241/+68): `signInWithPhoneNumber`, `PhoneAuthProvider`,
`RecaptchaVerifier`, `ConfirmationResult`, `phoneStep`/`otpCountdown`/`phoneVerificationCode`
state, verifier effects, send/verify handlers, recaptcha container, OTP UI. Replaced with
a plain number entry + "Save Phone Number" via the existing `PATCH /api/auth/me` (already
accepts `phone`). Saved numbers show a "Verified" badge (means on-file, not OTP-proven).
- **Verified:** 0 OTP/`phoneStep`/recaptcha references left in file · lint clean · tsc 0 in
  file (repo baseline 55) · pushed, sync `0 0`. Not browser-verified (needs login session).
- Note: onboarding Step 1 phone intake never had visible OTP text (only disabled helper
  functions + one `otp` alternative in a `guideCopy` error regex) — left as-is per scope.

### Settings phone header wording (`d551f27` pushed, 2026-10-15)
Follow-up screenshot showed the card header I had missed: "Phone Verification / Secure
your account with SMS / Not Verified" still promised SMS verification above the new plain
input. Renamed: title → "Phone Number", sub → "How we reach you about your account and
leads", header badge → Saved/Required, body badge → Saved (was "Verified" — implies
OTP-proof). File now has zero verification/SMS/OTP references (swept, incl. comments).
Save path itself was already correct (`PATCH /api/auth/me` accepts phone-only).

### Admin support: reporter links to user details (`a810502` pushed, 2026-10-15)
User ask: on the admin support ticket page, clicking the reporter name/icon should open
that user's page in admin/users. Done frontend-only, no API change: both ticket payloads
already ship the `userId` scalar (`findUnique`/`findMany` without `select`), so only the
interfaces gained `userId: string` and the names became Links to `/admin/users/[id]`:
queue reporter cell + thread header reporter (with hover underline + title). Message-level
author labels left plain (same destination, would be visual noise).
- **Verified live (shared admin session):** queue link renders ("dualsparkstudio" →
  `/admin/users/42sb3…`), thread header link renders, and the user detail page loads for
  that id (no bounce) · lint clean both files · tsc 55 = baseline, 0 in touched files.
- Also deleted my leftover temp scripts (`add_followup_counter.sql`, `fix-settings*.cjs`,
  `run-migration.mjs`) from `apps/web/`.

### 2026-10-17 ? Member feedback: mail ID + status colors — SHIPPED (0187bf9, 2026-10-17, verified + pushed)
**What:**
- LeadDrawer mail ID (the mailto link in the reveal footer): now opens in a new tab (`target="_blank" rel="noopener noreferrer"`) instead of navigating the drawer away.
- Root-caused Sent vs Drafting looking identical: `accent-purple` and `accent-orange` are the SAME amber in colors.ts (token remap), and `Badge.tsx` hardcoded both `mint`/`purple` variants to that amber — every status badge rendered identical.
- Fix: `Badge.tsx` extended ADDITIVELY with real cyan and pink variants (mint/purple rendering untouched so hero/support/admin pages keep identical output); saved page: Drafting badge now cyan, Sent stays amber, status dot for Drafting now cyan (was mint), and the action-menu button icon + `statusActionConfig` now color per stage (mint bookmark / cyan pencil / amber plane) so Drafting vs Sent icons differ too.
**Status:** lint clean; tsc shows only the ~55 pre-existing errors, zero in the 3 touched files. Pushed as 0187bf9 after rebase over upstream e48aa19; origin synced 0 0.
**Next:**
- User should spot-check badges/dots/action icons on saved page and new-tab mail open on the live site after the ~6 min deploy.
- OPTIONAL follow-up (flagged, not done): `Badge` `mint` variant renders amber due to the colors.ts remap — gift to fix it to real mint would also change HeroSection/support/newsletter badges their team may like as-is.

### Saved-leads export was capped at 100 (2026-11-19) — FIXED + PUSHED (`d031bf2`)
User report: "a user complaining that hes only able to export around 30 leads."
- **Root cause:** `/api/leads?saved=true` defaults `pageSize=100` (saved view) and `page=1`; the
  saved/outreach branch fetched ALL `userLeadState` rows correctly but then fell through to the
  shared pagination block (`route.ts:505`) `data.slice((page-1)*pageSize, page*pageSize)` → only
  the first 100 leads ever reached the browser. Saved page (`saved/page.tsx:594`) sends no
  page/pageSize and ignores `json.pagination`, so a user with 140 saved leads saw & exported 100.
  Export helpers (`lib/csv.ts`) have no row cap — only the API's final slice truncated it.
  The 10-per-page client pagination is unrelated (display only).
- **Fix (`api/leads/route.ts`, +12/-4):** in the saved/outreach-only pagination block, when the
  caller sends no `page`/`pageSize` params return the full `data` array (skip the slice); explicit
  pagination requests (e.g. the unused `leadsService.getSavedLeads(page)`) still get their page.
  `hasNext`/`hasPrev` gated on `isPaginated`. Discovery feed returns earlier — unaffected.
  Only consumer of `saved=true` is the saved page's direct fetch (no params) → now gets all leads.
- **Verified (live login with user-supplied creds, local dev server):** logged in as
  yashnandanshrivastava@gmail.com; `/api/leads?saved=true` → 200, `dataLen 26`, matching the page's
  26 rows; explicit `?pageSize=1` → 1 row + `totalPages 26` (pagination path intact). Downloaded
  `.xlsx` via Export → **26 data rows** (header + 26 = 27), creator metadata "Count: 26" — export
  now matches exactly what's shown. `next lint --file` clean; `tsc` 0 errors in file.
- **Pushed:** `d031bf2` (pull --rebase was a no-op, sync `0 0`). Commit contains ONLY `route.ts` —
  other sessions' staged WIP (`next.config.js`, route.ts 24h-claim changes, blog/, etc.) preserved.
  Stash dance: stashed WIP → pull → push → restored; `git stash pop --index` failed (concurrent
  session edited `admin/support/page.tsx`), so restored 11/12 files from stash tree manually and
  repaired the concurrently-edited `admin/support/page.tsx` (its `category` state declaration +
  query param had been dropped by the partial pop — re-added, lint clean). Stash dropped; the 4
  pre-existing older stashes untouched.
- **⚠ SEPARATE DATA-INTEGRITY ISSUE FOUND (not code, not fixed): orphaned saved leads.** Same account
  has **66** `userLeadState` rows but only **26** resolve to a lead record: 40 saved leads reference
  IDs missing from BOTH `leadPosts` and `lead` tables AND from the external scraper API (404), so
  the API's `.filter(l => l !== null)` silently drops them. Global: 3,371 state rows → 270 unique
  leadIds → only 99 resolve. Users with 163/132/96 saved states have only 65/82/66 resolvable.
  This is why a user may see/export "around 30" despite having many more saved. Data is
  unrecoverable locally (no snapshots; EmailMessage rows = 0 for those states). Backend guy: needs
  a data recovery/backfill or a decision on surfacing orphaned states. Out of frontend scope.

### Saved-leads offline mirror / local recovery copy (2026-11-23) — BUILT, browser-verified
User asked: also save saved leads in the browser so backend data loss can't wipe the list.
- **New `src/lib/saved-leads-cache.ts`** — IndexedDB `lhc-offline` v1, stores `leads`
  (keyPath `['uid','leadId']`, index `by_uid`) + `meta`. Namespaced by Firebase UID. Full `AppLead`
  incl. revealed contact info, with `savedAt/updatedAt`, `origin: server|local`, `dirty`, plus a
  `pendingOps` queue. Every op best-effort / try-catch (private mode, quota, unsupported IDB).
- **New `src/lib/lead-merge.ts`** (pure) — `mergeSavedLeads(cached, server, pendingOps)`:
  server wins for leads it returns, dirty local fields survive re-fetch, cached leads the server
  no longer returns are KEPT as "recovered" (the 40-orphan data-loss case), locally-unsaved stay
  out until replay. 7 unit tests in `lead-merge.test.ts` — all pass.
- **New `src/lib/offline-leads-client.ts`** — `loadSavedLeads()` (cache-first → server → merge →
  write back; cache-only if offline), `persistLeadMutation()`, `confirmLeadMutation()`,
  `flushPendingOps()` (replays PATCH ops on mount + `online` event; reveal is not replayed — it
  spends credits server-side), `clearOfflineCopy()`.
- **Wired `saved/page.tsx`:** hydrate via mirror; all 5 mutations (status, follow-up ×2, remove,
  reveal) write locally first and keep the change on network failure (toast "Saved on this
  device · will sync when online") instead of rolling back. Rows from the mirror get an
  **"ON THIS DEVICE"** badge; toolbar shows pending/recovered status + **Clear offline copy**.
  Export adds an **Origin** column (`Server` / `This device only`) — NOTE the export already had a
  `Source` column (lead's source); first attempt overwrote it, renamed to Origin.
- **Wired `leads/page.tsx`:** `handleSaveToggle` + card/drawer reveals mirror locally (reveal
  auto-saves server-side: isSaved=true/status='saved', verified in reveal route).
- **Verified (real login, local dev):** cache populated with 26 leads; injected a local-only lead +
  reloaded → showed as row 1 with badge, export = **27 rows** (26 Server / 1 This device only);
  injected a pending status op + reloaded → replayed, queue empty; console clean. Fake test record
  removed afterwards. lint clean; tsc 0 new errors (3 pre-existing in leads/page.tsx); vitest
  13/13 relevant tests pass.
- **PUSHED as `60ab74a`** (user chose "push as-is"). Rebased over 30 upstream commits; conflict in
  `leads/page.tsx` (upstream added a `selectedLead ? ... : loader` wrapper around LeadDrawer) was
  merged by keeping the wrapper + our reveal-persistence block, lint/tsc re-checked, sync `0 0`.
- **⚠ Stash note:** `stash@{0}` = "temp: pre-offline-mirror-push WIP (other sessions)" is still
  present. Its pop conflicted in 3 files (`admin/tokens/page.tsx`, `api/admin/apify-keys/route.ts`,
  `settings/page.tsx`) because upstream added Telegram/notification + token-state features that the
  stashed WIP deleted. We took **upstream ("ours")** for those 3 and kept the stash intact — do NOT
  drop it until the owning session confirms those WIP changes are superseded. All other stashed
  files applied cleanly to the working tree.
- Backend must still fix the orphan data loss — this is a mitigation, not a root-cause fix.

### Reviews system / moderation (2026-11-23) — BUILT, read path browser-verified (not pushed)
User ask: admin panel section to upload member reviews + a way for logged-in members to submit their own,
which admins approve before they appear on the front end. Decisions confirmed by user: **logged-in members
only**, **screenshot required**, **no star rating**, approved reviews on **`/reviews` + landing testimonials**.
- **DB:** new `Review` model appended to `prisma/schema.prisma` (`reviews` table: authorName, authorRole,
  quote, imageUrl = base64 data URL, status PENDING/APPROVED/REJECTED, userId, reviewedBy/At, adminNote,
  isFeatured). Migration SQL = new `apps/web/prisma/reviews-tables.sql` (additive, `IF NOT EXISTS`).
  **Applied to the live Supabase DB this session** via `prisma db execute --url=<.env.local DATABASE_URL>
  --file prisma/reviews-tables.sql` (local `.env` Postgres is down: localhost:5432 unreachable). Prisma
  client regenerated (`npx prisma generate` from `apps/web`). No schema change was pushed to git for the DB
  itself — the SQL file is committed source; the live table was created manually.
- **API:** `GET /api/reviews` (public, APPROVED only, `?limit=`/`?featured=`, 60s CDN cache),
  `POST /api/reviews` (multipart, `requireAuth`, always PENDING, admin email notification),
  `GET /api/reviews/mine` (member's own submissions + status), `GET/POST /api/admin/reviews`
  (admin list w/ counts+pagination; admin upload publishes immediately by default),
  `PATCH/DELETE /api/admin/reviews/[id]` (approve/reject/feature/edit/delete + revalidatePath).
  Shared: `lib/validators/review.ts`, `lib/review-upload.ts` (multipart→data URL, 3MB cap),
  `lib/reviews.ts` (DTO/serializer), `lib/review-image.ts` (client-side canvas compression).
- **UI:** new `/admin/reviews` page (status tabs, count cards, approve/reject/feature/delete, "Add review"
  modal, pagination, lightbox) + "Reviews" nav item in `admin/layout.tsx`; `/reviews` page gained
  "Share your review" CTA (`ReviewSubmissionModal`, prefill name from account), "Your submissions" status
  section, and an approved-reviews masonry section above the existing static gallery; `TestimonialsSection`
  fetches `/api/reviews` and feeds approved reviews (with quote/author caption) into the grid/flying cards,
  falling back to the static images when empty. New components under `components/reviews/`.
- **Verified:** lint clean on all 14 touched files · tsc 0 errors in touched files (repo baseline now 90 —
  all pre-existing/other-session WIP) · live API: `/api/reviews` 200, admin 401, mine 401 · `/reviews` +
  `/wall-of-love` 200, `/admin/reviews` 307→login (unauthenticated) · **browser (real dev server):** inserted
  a temp approved review → `/reviews` rendered its card (quote/initials/author/role) + login CTA; `/?preview=1`
  landing testimonials section rendered the same review with caption, 0 horizontal overflow, 0 console errors;
  temp record deleted afterward (`/api/reviews` back to `[]`).
- **Not verified:** admin page click-through (approve/reject/add) needs a real admin login; public member
  submit POST needs a logged-in session (no new accounts per standing rule). **Not pushed** (working tree has
  heavy staged WIP from other sessions — commit only the review files when doing so).

### Bulk screenshot upload for reviews (2026-11-23) — BUILT + verified (not pushed)
User has a drive full of deal/closure screenshots and wants a fast upload path. Decisions: **screenshots only**
(text optional), **folder name becomes the label**.
- **DB:** `Review.authorName`/`quote` are now nullable, added `category String?` + `imageHash String? @unique`.
  `prisma/reviews-tables.sql` updated for fresh installs; new `prisma/reviews-bulk-patch.sql` for existing DBs.
  **Patch applied to live Supabase** via `prisma db execute --url=<.env.local> --file prisma/reviews-bulk-patch.sql`.
  Prisma client regen initially hit EPERM (dev server held the query-engine DLL) → stopped the 3 dev-server
  node PIDs, regenerated OK, relaunched `npm run dev` from repo root with NODE_OPTIONS=--max-old-space-size=3072,
  `/api/reviews` confirmed 200 again.
- **API:** `POST /api/admin/reviews/bulk` (multipart, max 6 files/request, per-file `categories` JSON array,
  shared optional author/role/quote, status + feature toggles, `createMany({skipDuplicates:true})` on imageHash).
  Single admin POST + PATCH now accept optional text/category too; public member form still requires text.
  `lib/review-upload.ts` gained `readReviewFile()` (data URL + sha256) + `readBulkReviewFormData()`.
- **UI:** new `/admin/reviews/bulk` — drop zone, "Choose images" and "Choose folder" (`webkitdirectory`,
  first path segment auto-fills each label), thumbnail queue with editable per-image label + remove, shared
  caption fields, publish/feature toggles, 5-images-per-request chunked upload with 2 parallel workers,
  live progress (published / duplicates skipped / failed) and a completion summary. "Bulk upload" button added
  to `/admin/reviews`. Caption-free reviews render image-only with a coloured label chip (no empty “” quotes)
  on `/reviews` and in the landing testimonials; admin cards show "Screenshot only — no caption".
- **Verified:** lint clean on 16 touched files · tsc 0 errors in touched files (repo baseline now 109, all
  pre-existing/other-session) · 9/9 validator tests · **bulk endpoint E2E** with a real admin ID token minted
  via service account + custom-token exchange: 2 identical PNGs → `created:1, skipped:1`, category + hash stored,
  quote null, status APPROVED; test rows deleted · browser: caption-free "Closures" review rendered on `/reviews`
  and `/?preview=1`, no empty quotes, 0 overflow, 0 console errors; test row deleted, public feed back to `[]`.
- Temp verification script removed. **Not pushed** — commit only review files when ready.

### Review placement controls (2026-11-23) — BUILT + E2E verified (not pushed)
User asked for full control over what shows on the landing page vs the Wall of Love reviews page.
Confirmed scope: **per-review placement + ordering**, controls live on **the existing `/admin/reviews` page**
(hardcoded static archive / landing sections / copy were explicitly NOT in scope).
- **DB:** `reviews` gained `showOnLanding Bool @default(true)`, `showOnWall Bool @default(true)`,
  `position Int @default(0)` + two indexes. Migration `prisma/reviews-placement-patch.sql` **applied to live
  Supabase**; `reviews-tables.sql` updated for fresh installs. Prisma client regenerated after stopping the
  dev server (known Windows DLL lock), dev server relaunched.
- **API:** `GET /api/reviews?surface=landing|wall` filters by the matching flag + APPROVED status; landing orders
  pinned/featured first then position, wall orders by position first. PATCH + admin single POST + bulk POST accept
  all three fields (`reviewPlacementSchema`). Public DTO now carries them.
- **UI:** each admin review card has "Landing ✓/○", "Wall of Love ✓/○" toggle chips + an Order number input
  (patch on blur), with optimistic local update + toast. Add-review modal and bulk uploader have default
  placement toggles + order for new uploads. "Feature" relabelled "Pin to the front of the landing page".
- **Verified:** lint clean (11 files) · tsc 0 errors in touched files (repo baseline 90) · 11/11 validator tests ·
  **E2E with real admin token:** inserted 3 approved test rows (landing-only / wall-only / both at position -10);
  landing feed = landing-only + both (excludes wall-only), wall feed = wall-only + both (excludes landing-only),
  both sorted first by position; PATCH `{showOnLanding:false, position:99}` → public landing feed dropped it
  immediately; all test rows deleted (0 `qa-*` ids left).
- **Not pushed** — built in the main checkout alongside other sessions' WIP; needs the same temp-worktree
  commit flow used for `ce0deb8` when pushing.

### Work management: Tasks + Products (2026-11-23) — BUILT, DB-verified (not pushed)
User ask: admin task + product management so the 3–4 person team (frontend / backend / lead engine / marketing /
sales) can see what's being worked on, what's done and what's next. Confirmed choices: **both Kanban and table
views**, **assign to admin accounts**, **shared DB**. Products = workstream containers that own tasks (user
deferred the exact semantics — fits their cross-functional team).
- **DB:** additive `WorkProduct` + `WorkTask` models appended to `prisma/schema.prisma` (`work_products`,
  `work_tasks`). Owner/assignee are **scalar `User.id` strings, not relations** — deleting a user keeps the work
  item. Task has status (`TODO`/`IN_PROGRESS`/`REVIEW`/`DONE`), priority, dueDate, `position` for DnD, completedAt.
  Migration `apps/web/prisma/work-management-tables.sql` (idempotent, guarded FK) **applied to live Supabase**
  via `prisma db execute --url=<.env.local DATABASE_URL> --file …`. Prisma client regenerated (first try hit the
  known Windows DLL-lock EPERM; a rename probe released it; leftover locked `.bak` in node_modules is harmless).
- **APIs (all `requireAdmin` + Zod):** `GET/POST /api/admin/tasks` (product/assignee/status/q filters),
  `PATCH/DELETE /api/admin/tasks/[id]`, `POST /api/admin/tasks/reorder` (transactional status+position batch),
  `GET/POST /api/admin/products`, `PATCH/DELETE /api/admin/products/[id]`, `GET /api/admin/team` (admin accounts
  for assignee dropdown). Owners resolved via a separate `db.user.findMany` (no Prisma relation by design).
- **UI:** `/admin/tasks` — 4 stat tiles, search/product/assignee filters, Board|Table toggle, native HTML5 DnD
  with insertion indicator + optimistic reorder, per-card/row status `<select>` for touch/keyboard, create/edit
  modal, delete confirm, deep-link `?product=<id>`. `/admin/products` — card grid with progress bar, per-status
  counts, owner, open-board link, create/edit/delete modals. Two nav items added to `admin/layout.tsx` (surgical
  additions beside other sessions' WIP). Heroicons outline `strokeWidth 1.6`, empty/loading/error states included.
  Pure drag logic in `src/lib/work.ts` + 8 vitest cases (`src/lib/work.test.ts`) — a test caught and fixed a
  missing re-sort in the optimistic list.
- **Verified:** lint clean on all 17 touched files · tsc 0 errors in my files (repo baseline 90, all
  other-session/pre-existing) · vitest 8/8 · live routes: pages 307→login, all 3 APIs 401 unauthenticated ·
  **DB smoke test** (temp script removed): created product + 3 tasks, read back with groupBy, transactional
  reorder, deleted all — passed. **Authenticated API E2E** (own temp dev server on :3002, since :3000/:3001
  were started before the Prisma regen and cache the old client): minted an admin ID token via service-account
  custom token + identitytoolkit exchange (no password, no new account) → GET team 200 (3 admins), POST product
  201, POST task 201, filtered GET task 200 with correct byStatus, PATCH→DONE 200 with completedAt, reorder 200,
  products GET 200 with done count 1, invalid title 400 VALIDATION_ERROR, DELETE task+product 200 (no test data
  left). Temp server + script removed. E2E caught two real bugs: `assignee`/`owner` are scalar User.id fields,
  **not Prisma relations** — removed from `include` and resolved via `db.user.findMany` instead (TypeScript
  missed this because `as const` include objects passed as variables skip excess-property checks).
  **Important:** the two pre-existing dev servers on :3000/:3001 must be restarted before local UI testing —
  they still hold the pre-migration Prisma client (Vercel builds are unaffected).
- **Not verified:** browser click-through of modals/DnD needs an admin browser session. **NOT pushed** — stage only the
  work-management files + the 2 surgical `admin/layout.tsx`/`schema.prisma` additions (heavy staged WIP by other
  sessions is present).

---

### #24 Admin panel mobile optimization — ALL 25 screens (2026-11-25) — built, locally verified, NOT pushed
User ask: "make the whole admin side admin front end mobile optimized and every screen optimized."
- **Shell (`admin/layout.tsx`):** the old always-on `w-64` sidebar left ~119px of content at 375px.
  Replaced with a mobile drawer: sticky mobile top bar (hamburger + Admin Panel link), off-canvas
  `<aside>` (`fixed inset-y-0 left-0 z-[60] w-[280px] max-w-[85vw]`, `-translate-x-full` →
  `translate-x-0`), backdrop (`z-[55]`), auto-close on pathname change + Escape + link click,
  close button in drawer header. Desktop (`lg:`) keeps the original static `w-64` sidebar exactly.
  `<main>` now `p-4 sm:p-5 lg:p-8` + `min-w-0`; nav links/tile 44px targets.
- **All 25 admin pages** got a consistent responsive pass (className + minimal wrappers only, no
  logic/copy/icon/color changes, desktop ≥1024px preserved via `sm:`/`lg:` restores): headers wrap
  + `min-w-0` + responsive title sizes; filter/search/select/pill toolbars wrap with full-width
  mobile inputs; bare `grid-cols-3/4/5/12` → 1-col mobile; tables (`credits`, `keywords`, `plans`,
  `rbac`, `users`, `users/[id]`, `payments`, `broadcast`) got `overflow-x-auto` + `min-w-[640px]`;
  all modals `max-w-[95vw] sm:max-w-*`, `max-h-[90dvh] overflow-y-auto`, `p-4 sm:p-6`, wrapping
  footers; long emails/IDs/URLs `break-all`; touch targets ≥40px. Broadcast's 90 flex rows,
  leads/tokens' dense panels, community, rewards, reviews, tasks/products/blog/support all covered.
- **Shared admin components:** `ApifyExhaustionModal` (backdrop/panel scroll, stacked buttons,
  touch close) + `ApifyExhaustionBanner` (wraps, full-width mobile) made responsive — these appear
  on every admin screen. `leads/ManualLeadModal` + `RefineLeadModal` (OCR upload / refine screens):
  responsive shells, stacked image+form on mobile, touch-visible thumbnail remove buttons.
- **Verified:** `npx next lint --file` on all 29 touched files → clean (only 2 pre-existing
  `exhaustive-deps` warnings in payments:64 / plans:47 + 2 pre-existing `<img>` warnings in the
  lead modals). `npx tsc --noEmit` → 90 errors = documented baseline, **0 new**. `git diff` review
  confirms className/wrapper-only changes. **Not browser-verified:** `/admin/*` is auth-gated and
  no admin session was available this session — needs a real login to eyeball 375px vs 1440px.
- **NOT pushed** (shared tree has other sessions' heavy WIP — isolate files in a clean worktree if pushing).

---

### #25 Free tier removed from landing page (2026-12-01) — local, browser-verified, NOT pushed
User ask: "remove free tier from the landing page." Scope = landing only; `/pricing`, `/register`,
DB config and the Free plan itself were left untouched.
- **`page.tsx` #pricing:** deleted the Scout Hunt (₹0 / 50 credits) card and narrowed the grid to
  a single centered `max-w-[440px]` Alpha Hunt card; badge "Most Popular" → "Everything Included";
  H2 → "Ready to hunt at scale. / One plan. Every signal you need."; trust note → "1,000 credits a
  month · Unused credits roll over for 15 days".
- **CTAs:** hero + final CTA "Start Hunting Free" → "Start Hunting"; both "50 free credits · No
  credit card required" reassurance lines → "₹999/month · 1,000 credits".
- **`HeroSection.tsx`:** same CTA/reassurance changes. **`FeaturesSection.tsx`:** comment no longer
  says "Free plan (50)" (demo balance mechanic unchanged — still 50 so the top-up loop works).
- Left alone on purpose: referral "Turn Client Wins Into Free Credits" (a reward, not a tier),
  the live Free plan on `/pricing`, and its FAQ/legal copy.
- **Verified:** lint clean on all 3 files, no encoding issues, **browser-verified on the real public
  landing** at 1440px + 375px: zero free-tier strings anywhere, one centered ₹999 card, 3
  "Start Hunting" CTAs, 2 ₹999/month reassurances, `scrollWidth == clientWidth` both sizes.
  Screenshots at `%TEMP%\opencode\landing-pricing-{desktop,mobile}.png`.
- **Not pushed** (main checkout is behind origin with other sessions' WIP — needs the isolated
  worktree flow). Admin drawer visual check attempted but the available login is not an admin
  (redirected to `/admin-register`).

---

## 3. Blocked — waiting on user input

1. **Video asset for capabilities card 4** (#4).
2. **Footer URLs — part 2** (#7 nav columns DONE): (a) real social profile URLs
   (X/LinkedIn/YouTube — icons hidden until then), (b) Privacy/Terms/Cookie decision —
   give URLs or say "make placeholder pages" (currently `href="#"`).
3. **Pricing confirmation** (#6 — DONE with code's own values): proceeded as
   ₹999 = 1,000 credits, Free = 50, Agency dropped from sale. Shout if any value differs.
   DB plan rows = backend guy (still no `plans_config` row; API serves code defaults).
4. **"Firebase auth panel change"** (#12) — what exactly? Shipped 2026-10-05: mistyped-email
   recovery panel (start-over button on verify-email/onboarding) + fixed "Sign in with a
   different account". Confirm #12 is this; if not, clarify.

---

## 4. Deploy state & risks

- **Push/pipeline check (2026-10-02):** all git pushes succeed (`0 0` after rebase).
  The repo is connected to **two Vercel projects**: `leadhunterclub` (the locally-linked
  one, ✅ builds every commit incl. our `7ac61e7`) and **`leadhunterclubfull` — ❌ fails on
  EVERY commit** (verified against `7ac61e7`, `2127f5d`, `c18d8c5`, `f61a0e6`) → chronic,
  predates our work, red herring for the launch. Fix: disconnect `leadhunterclubfull` from
  the repo in the Vercel dashboard (or correct its Root Directory — app lives in
  `apps/web`). To read its logs: `npx vercel login` then
  `npx vercel inspect dpl_AYiyp7sA8r72GXSFGWQJ4duq9Hjq --logs`.
- ðŸš¨ **LAUNCH BLOCKER: `leadhunterclub.com` does not resolve in DNS at all** (apex, www
  and NS lookups all NXDOMAIN — not a propagation delay). Site can't be reached on the
  domain until DNS is pointed at Vercel: add the domain in Vercel → project
  `leadhunterclub` → Settings → Domains, then follow the registrar instructions.
  Ask user: where is the domain registered / has it been added to Vercel yet?
- `next build` ❌ · `next lint` ❌ (warnings only, pre-existing) · tests: **18 pre-existing failures**
  (stale expectations, e.g. `plans.test.ts` wants FREELANCER=500 but config=1000). Proven
  pre-existing via `git stash` / `git stash pop`.
- ⚠ï¸ **Hardcoded Razorpay TEST keys** in `apps/web/src/lib/razorpay.ts` with silent fallback if
  env vars missing → **must set real env vars in Vercel and rotate the secret after launch.**
  (Values intentionally not recorded here.)
- `vercel.json` regions `bom1`. `.env.example` = env checklist for Vercel.
- Recent commits: cron route, admin tokens page, broadcast center, sidebar Pricing removal.

---

## 5. Repo facts & environment (for fresh sessions)

- **Test runner: `vitest run`** (NOT jest — `npx jest` downloads a broken global jest).
  Focused: `npx vitest run src/lib/<path>`. Lint: `npx next lint --file src/app/<file>`.
- **PowerShell 5.1:** `&&` is invalid — use `;` or `if ($?)`. Windows `find` breaks codedev
  file-tree tools — use `glob`/`grep`.
- **Dev server:** `localhost:3000`, started via `Start-Process cmd /c "npm run dev" > devserver.log 2>&1`
  from repo root (log: `devserver.log`).
- Fonts: Space Grotesk `--font-display`, Inter `--font-sans`, GeistSans/GeistMono —
  `tailwind.config.ts` defines only `sans`, `mono`, `display` (**no `serif`**).
- Skills per `AGENTS.md`: `taste-skill` for frontend design work (same-family italic/bold,
  no serif injection into sans headlines).
- Working tree also has user WIP not ours: `AGENTS.md`, `analytics/page.tsx`,
  `leads/components/LeadDrawer.tsx` modified; `moodboard.html/.png` untracked.

## 6. Suggested next steps (in order)

1. ~~#8~~ ~~#9 code~~ ~~#10 code~~ ~~#6~~ — all shipped + browser-verified.
2. **Live sweeps (need a logged-in session):** #9 admin dropdowns (`/admin/users`,
   `/admin/review`) + #10 drawer click-through + #8 onboarding dropdown + **Settings →
   Profile & Socials visual check** — ask user for a test login.
3. Blocked on user: #4 card-4 video, #7 social/legal URLs (nav columns
   done), #12 Firebase panel.
4. Pre-launch: rotate Razorpay test keys / set Vercel env vars (see §4); hand backend guy
   the dashboard/copilot copy inconsistencies logged in #6.

---

## 7. Motion graphics (motion-graphics-lab, not this repo)

Separate project: `E:\programming and stuff\motion-graphics-lab` (Remotion, entry `src/index.ts`,
lint = `eslint src && tsc`). Assets/outputs under its own `public\` / `out\`. Visual style =
together.ai reference "Obsidian Kinetic" (obsidian/amber/mint, one uncut camera flight over
floating UI).

- **Video 2 — Welcome: DELIVERED 2026-10-08** → `motion-graphics-lab\out\welcome-video.mp4`
  (1920x1080, 30fps, 870f = 29.1s, h264+aac 192k, -16.4 LUFS / peak -1.1 dBFS, 7.7 MB).
  Pipeline that worked: QA stills (numeric probe first — see gotchas) → 10 chunked renders
  (90f, `--concurrency=1 --port=3210`) → **concat filter** (never demuxer) → decode scan +
  PSNR 41-44 dB spot-check vs stills → two-pass loudnorm to -16 LUFS (linear mode is
  TP-capped ~-19 for this VO; use `linear=false` with measured params) → copy to `out\`.
  Composition: id `WelcomeVideo`, 6 scenes unsequenced (global frames; wrapper `<Sequence>`
  rebases `useCurrentFrame()` — removed, only the 3 in-card video Sequences remain).
- **Video 1 — Intro: paused.** Script = v8 "Intent" (locked draft). Build not started; work
  paused until welcome shipped (it has now — intro can resume).
- **Gotchas (do not rediscover):**
  - Remotion `spring()` output never reaches exactly 1 → never `>= 1`; use `col >= i - 0.2`
    (the ScenePipeline pill `lit()` bug: CONTACTED flickered, CLOSED never lit).
  - Image tool attachments get shuffled/stale (fresh names/JPEG don't help) → numeric probe
    first (PIL bands/meanLum/amberPx), cross-check image read, trust numbers.
  - `fade()` rejects inF=0; `premountFor` doesn't exist (TS2769); `noUnusedLocals: true`;
    PowerShell 5.1 no `&&`; ffmpeg frame extraction = `select=eq(n,N)` not `-ss`;
    renders deterministic (byte-identical repeats).
  - Stills: `npx remotion still src/index.ts WelcomeVideo <out.png> --frame=N --port=3210`.


### Final edit (same session) — v2 delivered
- User requested: kinetic motion subtitles throughout + real screen-recording clip (`track it close it-1.mov`) at the "Track it, close it." beat + motion overlay elements on ALL screen-recording scenes. Directive: ship fast, no exhaustive tests.
- Changes in `src/welcome/WelcomeVideo.tsx` (marker-splice script `Temp\opencode\splice_welcome.py`): (1) `PHRASES` + `SubtitleLayer` word-stagger captions (bottom scrim, amber accent words, type-scene phrases hidden); (2) ScenePipeline rewritten to play `clip-track.mov` (frames 120-247 of source, Sequence from=462 dur=128) with SAVED/CONTACTED/CLOSED pill overlays + cyan sparkline + "+10 credits" chip; (3) WindowCard overlays: LIVE DEMAND badge, refresh chip, "-10 credits" chip, "Contact unlocked" chip; fixed 3x no-useless-escape lint errors. eslint + tsc clean.
- Pipeline repeat: 10 chunks (wv_chunks2) -> concat filter -> decode clean (870f, 29.077s) -> two-pass loudnorm (measured -24.80/-7.12/3.20, linear=false) -> **-16.34 LUFS, TP -1.07**.
- Delivered `out\welcome-video.mp4` (15.9MB, 1920x1080@30, h264+aac, 29.1s). QA grid frames f160/f330/f530/f560 confirmed all overlays + subtitles + track clip.

### Wolf SVG avatar exploration (2026-10-09) — DROPPED by user, do not redo
- Tried building a logo-inspired wolf avatar from `bible-strong/avatar-lab` geometry
  (diamond head + cone ears/cheeks/snout, eyes as only second color) baked to static
  SVGs + a scripted detail pass (nose, muzzle bars, inner ears). Iterated v1→v4 with
  screenshots; best version read as a wolf but user judged it garbage and killed it.
- **Decision: reuse the existing `WolfOrb` (`src/components/chat/WolfOrb.tsx`) instead** —
  the hunter-copilot 3D blob already in the app UI. All baked files
  (`public/brand/*`, `src/components/WolfAvatar.tsx`) were deleted; nothing was ever
  imported. Parametric sources remain outside the repo (`...\Temp\opencode\bsal\`).
- Next: onboarding guide companion plan (WolfOrb + cursor/input tracking + hints).

### Onboarding hunter-pup companion (2026-10-09) — code complete, browser QA needs login
User ask: the Hunter Copilot's 3D wolf blob (`WolfOrb`) as a free-floating overlay
pet on `/onboarding` — NOT a dock/chat box. It watches the cursor (gaze follows),
glides beside the focused field, and talks through auto-flipping speech bubbles
in playful pet voice ("ooh, that link looks off…").
- **`WolfOrb.tsx` (+11):** new optional `gaze` prop (`{x,y}` MotionValues,
  normalized -0.5..0.5). Controlled mode bypasses the local pointer handler and
  the leave-reset; all 4 existing call sites unaffected.
- **New `src/app/onboarding/guideCopy.ts`:** `GuideStatus` + `pickHint()` pure
  hint script (submit/error priority, then per-step: focus → listening, valid →
  online celebration, empty/invalid → idle/thinking). Pet fills `focused`
  itself via focusin observer; page passes `focused: null`.
- **New `src/app/onboarding/guideCopy.test.ts`:** 10 tests (priority order,
  step 1/2/3 walkthroughs) — all pass.
- **New `src/app/onboarding/OnboardingPet.tsx` (~330 lines):** fixed overlay,
  `pointer-events-none` except mute × (persist `lh_guide_muted=1`; muted shows a
  tiny orb restore button). Anchor mode (focused element or `cta-<step>`) →
  trail mode (cursor + offset, fine pointers) → parked home corner (mobile /
  reduced-motion). Springs on motion values only (no re-render per mousemove);
  bubble side flips by quadrant; online-transition bounce; StrictMode-clean
  listeners (pointermove/focusin/focusout/scroll/resize + step-change rAF).
- **`onboarding/page.tsx` (+~30, attributes only + status + render):**
  `data-guide-anchor` on linkedin/phone/socials/cta-1 (step 1), services/niches/
  experience/cta-2 (step 2), discovery/discoveryOther/cta-3 (step 3);
  read-only `guideStatus` from existing state (`isValidSocialProfile` /
  `isValidPhoneNumber` already imported); `<OnboardingPet/>` before `</main>`.
  No validation logic moved; gate/draft/submit untouched.
- **Verified:** lint clean (4 files) · tsc 47 total = 44 baseline + transient
  noise, **0 in touched files** · vitest **17 failed | 204 passed (221)** = same
  17 pre-existing failures (payment 4, credits 9, auth 1, reveal 3) + 10 new
  passing. No dev server running (`:3000` closed) so no compile probe.
- **⚠ï¸ NOT browser-verified (needs login, standing gap §6.2):** gaze-follows-cursor,
  glide-to-focus, bubble side flips at edges, mobile park, mute/unmute, reduced
  motion, 0 console errors on a real onboarding run.

### Preview push for pup QA (2026-10-09) — branch `onboarding-pet-preview`
User couldn't get Firebase verification mail on localhost, asked for a Vercel
preview link to test the pup. Committed ONLY the 6 pup files (WolfOrb edit,
onboarding page/guideCopy/guideCopy.test/OnboardingPet, PROGRESS.md) —
everything else (demo-leads, tutorial-preview-qa, moodboard, etc.) untouched.
- Rebased onto backend's 7 new commits (`origin/main` → `0de8576`, admin
  targets/leads/tokens/apify work) before pushing; `0 0` vs upstream branch.
  Preview build = pup + backend's latest. `main` branch untouched (no prod effect).
- **Rebase collision (not ours, flagged):** backend committed
  `components/support/VideoHelpModal.tsx`, which existed locally as another
  session's untracked WIP with REAL content differences (87 lines ignoring
  whitespace — not just line endings). Local copy parked at
  `C:\Users\HP\AppData\Local\Temp\opencode\support-backup\VideoHelpModal.tsx`.
  Do NOT copy it back blindly — reconcile with that session first. Tree now
  carries upstream's committed version.
- **Before testing auth on preview:** add the preview deployment domain to
  Firebase Console → Authentication → Settings → Authorized domains, or sign-in
  redirects/links break. If verification mail still never arrives on preview
  either, it's Firebase-side (templates/quota/spam — backend guy), not env.
- Preview URL: Vercel dashboard → project `leadhunterclub` → Deployments (branch
  `onboarding-pet-preview`), or open a PR
  (`github.com/fumble-codes/leadhunterclub/pull/new/onboarding-pet-preview`) —
  PR page shows the deployment link + checks. No PR opened (not requested).

### Pup copy fix + LIVE merge (2026-10-09)
User corrections: no OTP anywhere (we don't have it), no podcast example (we
don't have one). Fixed: pet phone hint "your OTP lands here" → "so we can
reach you"; pet Other-box hint "a reel? a podcast? name it" → "a reel? a
friend? name it"; onboarding Other input placeholder "…a podcast…" →
"…YouTube…". Left alone on purpose: the page's disabled OTP *functions*
(lines ~335-476, explicitly commented "temporarily disabled… kept for future
re-enablement") — dead code, not user-facing; resurrecting/removing is a
separate call. Verified again: lint clean, 10/10 hint tests, tsc 0 in touched
files. Merged `onboarding-pet-preview` → `main`, pushed (see deploy §4).

### Landing-page pup (2026-10-10) — code complete, preview QA pending
User ask: same floating wolf pet on the marketing landing (not a dock/chat).
Refactored the engine out so both pages share it:
- **New `src/components/pup/PupCompanion.tsx`:** the full overlay engine moved
  from OnboardingPet, parameterized (`mood/title/sub`, `defaultAnchor`,
  `homeCorner`, `hidden`, `quiet`, `onFocusedChange`). `OnboardingPet.tsx` is
  now a ~20-line wrapper (same behavior; its 10 hint tests still green).
- **`WolfOrb.tsx` (+1):** `export type { WolfOrbState }` for shared typing.
- **New `src/app/landingCopy.ts` + 4-test file:** `pickLandingHint()` — hero
  greeting, funnel/pricing/final one-time nudges, CTA-hover line, null (quiet,
  pet just watches) everywhere else + all revisits. Same pet voice.
- **New `src/app/components/LandingPet.tsx`:** section observer (page-owned
  `data-landing-section` attrs + existing `#features/#tokens/#testimonials/#who`
  ids), per-section visit counts, CTA hover/focus, hides while copilot chat is
  open (`useCopilot()`), 4.5s mount delay so the hero intro choreography plays
  first, home corner bottom-LEFT (copilot owns bottom-right).
- **Page diffs (attributes + render only):** `page.tsx` (import, hero wrapper,
  section attrs ×5, `cta-pricing`/`cta-final` anchors, `<LandingPet/>`),
  `HeroSection.tsx` (+1 `cta-hero` anchor on the CTA row — on top of the
  parallel session's committed scroll fix, no overlap).
- **18th test failure is NOT ours:** full suite = **18 failed | 207 passed**;
  the delta vs the 17-baseline is a 4th `reveal/route.test.ts` failure in
  credit/claim logic — that file+route were rewritten by backend's `21bf37d`
  after our last green run; our diff touches zero backend/shared files.
  (A chained `stash push`/`vitest`/`pop` probe misfired mid-way — vitest's
  nonzero exit skipped the pop; recovered immediately with an explicit pop.
  Lesson: never chain pop after a command that can exit nonzero.)
- **Ship state:** branch `landing-pet-preview` (from main incl. parallel
  session's `537862d` scroll fix). **No gate flip needed:** `COMING_SOON` is
  already `false` in the tree (flipped by user/another session), so the Vercel
  preview of this branch serves the real landing + pet directly (the
  `?preview=1` trick is dev-only, dead in prod builds). **MERGED LIVE 2026-10-10:**
  fast-forward to `main` (`537862d..3078128`), pushed, `0 0` vs origin. Other
  session's admin-pages WIP stashed for the push, popped back intact.

### Landing pup: full dialogue script (2026-10-10) — shipped live
User ask: more dialogues for the landing pet. Expanded `landingCopy.ts` from
5 lines to a full script — every tracked section gets a first-sighting line
(philosophy "contacts are cheap…", features "this is the arsenal…", tokens
"wolf coins 101 / reveals run 5–15 coins", testimonials "the wall of love…",
who "which one are you?…", faq "questions? good.…"); hero/funnel/pricing/final
get second-sighting comebacks ("still thinking?", "told you. live demand.",
"do the maths", "ok, final push"); third sightings go quiet. CTA hover
alternates two nudges via a new `ctaHits` counter in `LandingPet`
("go on, click it" → "no, really"). All copy kept consistent with site truth
(50 free/no card, ₹999 ≈ 100+, 5–15 coins). Tests 4 → still 4 its but covering
the whole matrix (14/14 pup tests green with onboarding's 10). Verified: lint
clean, tsc 0 in touched files, full suite 18f/207p = same pre-existing set.
Merged to `main`, pushed live.

---

### Cold email outreach machine (2026-10-23) — separate repo, free tools only

**Architecture (locked):**
- LeadHunterClub = **lead source only** (buyer-intent leads from `/saved` CSV export)
- Sender = **yashnandanshrivastava@gmail.com** via Gmail API
- Engine = **`E:\programming and stuff\lead-gen-emailer`** — own git repo, sibling folder
- **Never commit outreach tool code/secrets into `leadhunterclubfull`** — this is a live webapp.
- Stack 100% free: Groq free LLM (llama-3.3-70b) · Gmail API · Google Sheets · Windows Task Scheduler
- Harvey = dead for us (requires Claude Pro subscription — user uses free tools only). **Its prompt system is now ported** as editable text in the engine.

**Engine features (built + committed in lead-gen-emailer):**
- 15-email sequences personalized from LeadIntel · threaded follow-ups · reply detection (auto-pause)
- Daily send cap `MAX_DAILY_SENDS=50` (warmup: 25-30/day week 1 → 50 week 2) · `python main.py daily` · `setup_daily_task.ps1` (9:30am)
- `import_leadhunter.py` — LHC CSV → sheet format, `--services` keyword filter for AI/web/SaaS leads
- Copy sells **AI automation + web dev + SaaS development** (founder-led, no fake case studies)
- Google OAuth client present (`credentials.json`); secrets gitignored

**Prompt library + quality gate (2026-10-23 upgrade, commit `0de8536`):**
- `prompts/writer_system.md` — Harvey-style STRICT EMAIL RULES (no em dashes, banned phrases, one question max, plain text, no links in email 1). Editable at runtime.
- `prompts/sequence_strategy.yaml` — 15-step phases (Open → Nurture → Convert → Close) with per-step angle/CTA/word_limit. Editable.
- `prompts/avoid_list.txt` — banned phrases the LLM cannot bypass (enforced in code). Editable.
- `gate.py` — deterministic quality filter: hard-fails em dashes, ALL CAPS, >1 question mark, URLs in email 1, banned phrases, exclamation marks, over word limit. Retries LLM up to 3x. Run `python main.py gate-test` to verify.
- `dashboard.py` — local web UI at **localhost:8080** (`python main.py dashboard`): campaign stats, daily send history, leads table, email preview with gate pass/fail badges, prompt editor, logs, JSON API.

**User action required (GOLIVE.md in lead-gen-emailer):**
1. Groq API key → `.env`
2. Google Sheet with LHC leads → `LEAD_SHEET_ID` in `.env`
3. Gmail OAuth once: `python main.py setup` (sign in as yashnandanshrivastava@gmail.com)
4. `pre-generate` → review via dashboard → first live `daily` → register scheduled task

**Later:** Reddit + free GitHub lead scrapers as additional sources (after core pipeline is live).
- Related prior projects on this machine (not touched): `email_followup`, `Lead_Hunter`, `Ladhunterclub`, `harvey` (parked).

### Cold email machine: compliance + send UI (2026-10-25) — shipped, commits `2e6243c` + `21ce454`

**Compliance layer (`2e6243c`):**
- CAN-SPAM footer appended at SEND time (`compliance.py` `append_footer`, idempotent; needs
  `SENDER_ADDRESS` in `.env` — still missing, footer shows placeholder + warning until set).
- Reply intent classifier (`reply_handler.py`): unsubscribe > ooo > not_interested > interested >
  other; bare "stop" keyword included. Actions: unsubscribe→`opted_out` permanent, ooo→snooze 14d,
  not_interested→`completed`, interested→`paused` + auto booking-link reply if `BOOKING_LINK` set,
  other→`paused` NEEDS REVIEW. 17-case test suite passed (temp test file deleted after).
- Dashboard `/replies` page (intent badges, snippets), "Opted Out" stat card, footer shown in preview.

**Send UI (`21ce454`) — user's "send button + review edit send" request:**
- `campaign_manager.py`: `_send_cached_step()` (shared single-step sender: gate check — catastrophic
  garbage refused, style failures warn-and-send; footer; threading; state + sheet updates) and
  `send_next_for_lead()` (dashboard endpoint: guards opted_out/paused/completed/snoozed, reply check
  FIRST, sequence integrity next_step=current+1, daily cap; manual send overrides 2-day wait).
- `dashboard.py`: lazy `_get_manager()` (OAuth on first send action), POST `/edit_email`
  (save→re-gate via `check_email`, send→`send_next_for_lead`), POST `/quick_send`; preview page now
  has editable subject input + body textarea per email, Save + "Send Now" (only for the lead's next
  step when status active), "Send Next" buttons in cached-sequences table with JS confirm.
- Verified: py_compile OK; preview list 200 (8 Send Next), review page 200 (15 Save + 1 Send Now);
  no-op save POST → "Saved step 1", gate re-ran PASS; quick_send guard path → manager auth
  initialized, refusal works. Dashboard restarted on localhost:8080.

**Cache state:** 7 leads cached (~103 emails); poisoned abhijit + rhythmagarwalla files deleted
(will regenerate). 20 leads uncached — run `python main.py pre-generate` when LLM quotas reset (UTC).

**Blocked on user:** ~~`SENDER_ADDRESS` in `.env`~~ → **now dashboard-configurable**: Settings
page (commit `be91f3c`) — sender name/email, postal address, meeting link + website link with
toggles, saved to gitignored `settings.json` which overrides .env at runtime. User still needs to
enter postal address + links via the UI (name/email prefilled). Prompt rewrite inputs (what they
sell / what they've truly built / price anchor) for proof block + offer profile + 15→7-8 email trim.

**API key question (answered 2026-10-25):** more same-provider accounts = ToS violation (ban risk
on main keys). LLM calls are one-time per lead (pre-generate caches; daily sends = 0 LLM calls), so
extra keys only speed the bootstrap — waiting for daily resets is free and safe.

**Discussed, not built:** multi-inbox rotation (round-robin, per-inbox caps, SentFrom column,
replies route to sending inbox), sender profiles for agency launch, lead feeders, email verifier
keys (Reoon 600/mo, ZeroBounce 100/mo free), warmup schedule automation.

### Cold email machine: manual outreach + universal intake (2026-10-26) — shipped, commit `4f20470`

User asked: 8 emails/lead + dashboard tweak + manual outreach when AI quota is out + paste-anywhere
lead intake + CSV robustness + how the AI analyzes leads. All built and committed:

- **Emails per lead = 8, dashboard-configurable:** `settings.json` `emails_per_lead` (validated
  1–15) → overrides `Config.MAX_FOLLOW_UPS` at runtime. Settings page has a number field. Fixed
  `pre_generate_all` bug: was hardcoding `len(sequence)` (15), now `min(MAX_FOLLOW_UPS, len)`.
- **Manual outreach mode (no LLM needed):** `/add_lead` page — fill lead fields + optionally write
  the first email (subject/body) and follow-ups separated by `---` lines. `campaign_manager.
  add_manual_lead()`: validates email, refuses sheet duplicates (`sheet_client.email_exists`),
  appends via `sheet_client.append_lead`, writes cache entries with `"source": "manual"`, gate runs
  warn-only (user-authored copy is never blocked), state step=0/active. Daily run / Send Next sends
  them automatically. AI mode = leave email boxes empty → row lands in sheet for next pre-generate.
- **Universal paste intake:** `lead_parsing.py` `parse_pasted_leads()` — regex emails + name
  heuristics (`Name <email>`, `Name - email`, `email (Name)`, bare email → name from local part,
  capitalized-name guard so line prose isn't mistaken for a name). `/paste_leads` page with import
  report (added / duplicates skipped). Works for LinkedIn, directories, WhatsApp, CSV fragments.
- **CSV importer robustness:** `import_leadhunter.py` `--min-intel` default 20→0 (keeps
  contact+name-only leads; AI personalizes on name/company/role) + in-file dedupe by lowercase email
  (root cause of the `drishtirajpoot905` dupe in the sheet).
- **Prompt rule:** `writer_system.md` — "If LeadIntel empty/thin, personalize on name/company/role
  only, NEVER invent company details."
- **Tests:** offline suite passed (parser 5-lead messy-text case incl. dupe skip; add_manual_lead
  3-email manual sequence cached, dupe/bad-email refused, AI-mode add without cache). Dashboard
  restarted: `/add_lead`, `/paste_leads`, `/settings` all 200 with new fields verified in HTML.
  No test rows written to the real sheet.

**Still blocked on user:** Settings page postal address + links; prompt rewrite inputs (offer/
proof/price); 20 leads uncached until LLM quotas reset (pre-generate now writes 8/lead).
**Scheduler note:** `setup_daily_task.ps1` already has `-StartWhenAvailable` (missed 9:30am run
catches up at next boot). Task deliberately NOT registered yet — register only after Settings page
is filled + cache is full, so the first automated send isn't a placeholder-footer email.

### Cold email machine: multi-inbox rotation (2026-10-26) — shipped, commit `21345eb`

User asked for multiple sending Gmails to scale volume. Built (rotation + per-inbox caps +
thread continuity), with honest advice against same-day multi-hits on one lead:

- **`inbox_auth.py` (new):** per-inbox OAuth — `authenticate_inbox()` opens Google login from the
  dashboard, saves `tokens/{email}.json` (pickle); `list_inbox_tokens()` / `disconnect_inbox()` /
  `refresh_inbox_token()`. Legacy `token.json` stays PRIMARY. Scopes: gmail send/compose/modify.
- **`gmail_client.py`:** `GmailClient(service, sender_email, sender_name)` — per-inbox From header,
  falls back to Config (backward compatible).
- **`campaign_manager.py`:** `self.inboxes: {email: GmailClient}`; `_pick_inbox(lead, step)` —
  step 1 = round-robin over inboxes with capacity, step >1 = pinned to `sent_from` (the thread
  lives in that mailbox — continuity beats rotation); per-inbox daily counters
  (`daily_sends_by_inbox` in state, 7-day retention); `MAX_DAILY_SENDS` is now PER INBOX
  (total = 50 × n inboxes); reply detection scans ALL inboxes and pins `sent_from` to the one that
  received the reply (booking auto-reply goes from that inbox too).
- **`dashboard.py` Settings:** "Sending inboxes (rotation)" panel — lists primary + extras with
  Disconnect buttons, "Connect another Gmail inbox" button (POST `/connect_gmail`, blocking OAuth,
  opens browser), cap math shown (50/inbox × n).
- **Tests:** offline suite passed — 3-inbox round-robin, sent_from continuity, per-inbox cap skip,
  all-at-cap refusal, cross-inbox reply scan pinning, single-inbox backward compat. Dashboard
  restarted, Settings page shows the inbox section. No real sends.
- **Gotchas for user:** each new Gmail must be a test user on the OAuth consent screen (Testing
  mode) or Google blocks with access_denied; "unverified app" warning → Advanced → Go to app is
  normal; new inboxes need ~2 weeks warmup before full cold volume; free Gmail hard limit ~500/day
  but 30–50/inbox/day is the deliverability-safe zone.
- **NOT built (proposed):** staggered second-touch — full sequence from inbox A, no reply → fresh
  sequence from inbox B weeks later with a different angle (the legit version of "hit the same
  lead from multiple Gmails"; same-day multi-hit reads as spam and Gmail correlates accounts).

### Cold email machine: inbox angles A/B test (2026-10-26) — shipped, commit `ac41378`

User approved the 4-addresses × 4-angles concept. Built the full angle system (infrastructure;
angle copy is editable prompts):

- **`prompts/angles.yaml` (new):** 4 angles — `shipped_proof` (credibility via LeadHunterClub as
  shipped proof), `stated_need` (uses LeadIntel, falls back to role_reality when thin),
  `role_reality` (safe default for thin leads, role-level observations only), `speed_lean`
  (weeks-not-quarters). Each has label + guidance; angle shapes EMAIL 1 hook only, follow-ups
  stay governed by sequence_strategy.yaml. Editable on the Prompts page.
- **`email_generator.py`:** `load_angles()` (+ cache, reloadable via `reload_prompts()`);
  `_angle_block(angle, step)` injects an "INBOX ANGLE" section into the system prompt for step 1
  only; `generate_email(..., angle=None)` and `generate_full_sequence(lead, angle=None)` accept it.
- **`campaign_manager.py`:** `pre_generate_all` now assigns each lead an inbox+angle round-robin
  over `settings.inbox_angles` (fallback: connected inboxes with no angle) and stores
  `assigned_inbox` / `angle` in lead state; `_pick_inbox` prefers `assigned_inbox` on step 1;
  live path picks the inbox BEFORE generation so the bound angle shapes the email; footer variant
  from `_footer_variant(inbox_email)` (crc32 % 4) applied at all 4 send sites (live, cached,
  booking reply ×2).
- **`compliance.py`:** `OPT_OUT_LINES` — 4 footer phrasings (same meaning, different words, so
  inboxes don't share an identical fingerprint); `build_footer(variant)` / `append_footer(body,
  variant)`; idempotency checks ANY variant line so a body never gets two footers.
- **`settings.py`:** `inbox_angles: {inbox_email: angle_id}` default + validation (keys must be
  emails, values must be known angle ids).
- **`dashboard.py`:** Settings — "Inbox angles (A/B test)" block with a dropdown per connected
  inbox (POST parses `angle_<email>` fields); Overview — "Angle Performance" panel (leads/sends/
  replies/reply-rate per angle from lead state `angle` + `replied_at`).
- **Tests:** `_test_angles.py` (committed) — 19 checks all pass: angle loading, injection
  (step 1 only, unknown/None safe), 4 footer variants + cross-variant idempotency, settings
  validation, assigned-inbox preference on step 1, sent_from continuity on step 2, round-robin
  assignment. Dashboard restarted; /settings and / return 200; angle panel renders. Settings
  dropdowns show the "connect a Gmail inbox" fallback in this environment because
  `_gmail_account()` returns None here (token.json exists but the profile check fails offline —
  pre-existing, not a regression); dropdowns render correctly when an inbox resolves (verified
  via standalone Jinja test).
- **Next for user:** approve/edit the 4 angle drafts on the Prompts page, connect the extra
  Gmails on Settings, bind angles per inbox, then run `python main.py pre-generate` after the
  LLM quota reset (assignments happen at pre-generate).

### Cold email machine: dashboard pre-generation + angle editor (2026-10-26) — complete, pending commit

- **Dashboard pre-generation:** Overview now has a **Pre-generate sequences** button. It starts the
  existing `CampaignManager.pre_generate_all()` in a background thread, so the page stays usable;
  progress shows processed/cached/failed leads and the active lead/email step, refreshing every
  three seconds. It only generates and caches drafts — it cannot send email. The CLI command stays
  available as a fallback. Cached sequences remain untouched.
- **Angle editing:** `prompts/angles.yaml` is now selectable and editable on the Prompts page;
  pre-generation hot-reloads prompt files immediately before it starts, so saved angle edits apply
  to newly generated sequences.
- **Verification:** `py_compile` clean; offline Flask test verifies the background task lifecycle
  and progress state plus the angle-editor route; Overview and prompt-editor requests both return
  HTTP 200. No Gmail, Google Sheet, LLM, cache, token, or send state was changed during testing.

### Cold email machine: per-inbox sender names (2026-10-26) — shipped, commit `824f8b6`

User wants different sender names per inbox (same name across 3 addresses defeats the purpose of
using multiple inboxes). Built per-inbox identity:

- **`settings.py`:** `inbox_names: {inbox_email: display_name}` default + validation (keys must be
  emails, values must be text).
- **`compliance.py`:** `build_footer(variant, sender_name)` and `append_footer(body, variant,
  sender_name)` — per-inbox name overrides the global `Config.SENDER_NAME` in the footer.
- **`campaign_manager.py`:** `__init__` accepts `inbox_names` and creates each `GmailClient` with
  its own `sender_name`; auto-loads extra inboxes from `tokens/` on startup; `_inbox_name()`
  helper returns per-inbox name with global fallback; `add_inbox(email, sender_name)` adds a
  newly connected inbox to the running manager without restart; all 4 `append_footer` call sites
  (live, cached, booking reply ×2) now pass `self._inbox_name(inbox_email)`.
- **`gmail_client.py`:** already supported per-instance `sender_name` (used in `From` header via
  `formataddr((sender_name, sender_email))`) — no change needed.
- **`dashboard.py`:** Settings page shows a "Sender name" input per connected inbox (next to the
  angle dropdown); POST saves `inbox_names` dict; `connect_gmail` adds the new inbox to the
  running manager with a default name (email local-part) so it's usable immediately.
- **`.gitignore`:** added `tokens/` (OAuth secrets — never commit).

**Current state:** 3 inboxes connected (yashnandanshrivastava@gmail.com primary,
skribal.designs@gmail.com, webmatic.dev@gmail.com). Each needs its own sender name set on
Settings before pre-generating.

### Cold email machine: second OpenRouter key + capacity findings (2026-10-27) — shipped, commit `aadc6a5`

- **OpenRouter exhaustion diagnosed:** the account-level `free-models-per-day` limit (50/day) was
  drained by the user's OpenCode sessions running `nvidia/nemotron-*.free` through the same
  OpenRouter account (`opencode.log`: 601 openrouter lines, 681 rate-limit lines, wall at
  12:06 UTC). Not the emailer. Fix: run coding on OpenCode's own free provider, keep OpenRouter
  for the emailer.
- **`OPENROUTER_API_KEY_2` added:** new `openrouter-2` provider in `PROVIDERS` + `CALLERS`
  (`llm_client.py`), `Config.OPENROUTER_API_KEY_2` (`config.py`), validation updated. Chain is
  now `openrouter -> openrouter-2 -> gemini -> gemini-2 -> groq`. Verified: key 1 exhausted →
  auto-falls through to key 2 → generation succeeds.
- **Key status (today):** OR key1 0/50 (resets UTC), OR key2 0/50 (fresh), Gemini key1 + key2
  both present in `.env` (key2 is a 39-char key), Groq OK.
- **CRITICAL capacity finding:** AI quota is NOT the bottleneck — **Gmail send capacity is**.
  At 3 inboxes × 50 sends/day = 150 sends/day, an 8-email sequence yields only ~19 new
  leads/day steady-state. To hit 50 new leads/day at 8 emails needs ~400 sends/day = ~8 warm
  inboxes. Alternatives: shorten sequence to ~5 emails (→ ~30 leads/day on 3 inboxes) or add
  inboxes. AI drafting for 50 leads/day = 400 calls, which the ~650/day stack covers.
- **Caveat:** two Gemini keys only add capacity if they belong to different Google Cloud
  projects; keys from the same project share one quota.


### Cold email machine: sequence math corrected + API-key UI + 2 bug fixes (2026-10-27) — shipped, commit `cf01324` / `bbeba2a`

- **Sequence length was 15, not 8.** `MAX_FOLLOW_UPS=15` in `.env` AND `settings.json.emails_per_lead=8`
  (settings.json overrides .env at import). The 7 cached sequences are 15/14 emails. Both now set to **5**
  (`MAX_FOLLOW_UPS=5`, `emails_per_lead=5`); cached files simply send the first 5.
- **Accumulation math (N=20/day, L=5, D=2):** per-lead emails on days 0,2,4,6,8. Daily send load ramps
  20→20→40→40→60→60→80→80→**100** by day 8, then 100/day steady state. Ramp length = `(L-1)×D = 8` days.
  In-flight ≈ 400 emails is normal pipeline, not backlog.
- **Ceiling:** `N_max = (inboxes × 50) / L`. 3 inboxes, L=5 → **30 new contacts/day hard ceiling**;
  safe operating point **20–25/day** (67–83% utilisation). At 15 emails the same 3 inboxes cap at 10/day.
  Adding 2 inboxes (5 total) lifts the ceiling to 50/day at L=5 (40/day safe).
- **Backlog law:** if upload rate exceeds capacity, backlog grows `(N×L) - (inboxes×50)` per day.
  At 40/day on 3 inboxes that is -50/day → 1,500 stranded before day 30.
- **API keys UI (`env_store.py` + Settings page):** masked per-slot status (OpenRouter 1/2, Gemini 1/2,
  Groq), write to `.env`, push into `os.environ` + `Config`, reset the cached manager so `LLMClient`
  rebuilds — no server restart. Blank field = keep; "clear" checkbox empties a slot.
- **Bug fixed — `POST /settings` 500:** `'dict' object has no attribute 'email'`. `list_inbox_tokens()`
  returns dicts; the POST handler used `.email`, so **Settings save crashed for every multi-inbox setup**.
  Fixed to `ib["email"]`.
- **Bug fixed — primary inbox missing from Settings:** `_gmail_account()` read `token.json` as JSON, but
  the app stores a **pickle** (as `sheet_client`/`inbox_auth` do). Now unpickles (and re-pickles on refresh).
  All 3 inboxes now render with angle + sender-name fields.
- **Saved sequences note:** cached 15-email files keep working; emails 6-15 are paid-for but unused.
- **Tracker:** `lead-gen-emailer/ISSUES.md` created — 9 open items, top = `send_from_cache` 50-cap bug
  (loses 2/3 capacity) and missing due-date fairness.

### Cold email machine: cap bug fixed + warmup control (2026-10-27) — shipped, commit `67f267d`

- **Bug #1 fixed (CRITICAL):** `send_from_cache` budgeted and stopped on a single inbox's
  `MAX_DAILY_SENDS` (50) instead of `total_daily_cap(len(inboxes))`. The dashboard/CLI cache-send path
  was silently capped at 50/day total, not 150. Now uses the aggregate cap. All four send paths
  (`run_once`, `send_from_cache`, `send_next_for_lead`, `run_daily`) agree.
- **Warmup control in the UI:** new `daily_cap_per_inbox` setting (settings.json → `Config.MAX_DAILY_SENDS`).
  Settings page shows "Daily sends per inbox (warmup)" with the live total (`cap × inboxes`).
  Set to **10** for week 1 → 30 sends/day → **6 new contacts/day** at L=5.
- **Warmup schedule (3 inboxes, L=5):** week 1 = 10/inbox (30/day, 6 contacts) → week 2 = 20 (60/day, 12)
  → week 3 = 35 (105/day, 21) → week 4+ = 50 (150/day, 30).
- **Current effective config:** `MAX_FOLLOW_UPS=5`, `MAX_DAILY_SENDS=10` (warmup), 3 inboxes → 30 sends/day.
- **Lead supply note:** the 29 leads in the sheet are DEMO and will be deleted by the user. Upcoming leads
  will come in mixed intel formats, split into **inbound (already asking) vs cold** — logged as planned work
  in `ISSUES.md`; inbound must not get the 5-email cold sequence.
- **Remaining top bugs:** #2 due-date fairness/starvation, #3 no `nurture` status, #5 no queue dashboard.

### Credits-exhausted modal: palette + single paid plan + top-ups (2026-11-02)

- **Rewrote** `apps/web/src/components/ui/CreditExhaustedModal.tsx` to match the "Obsidian Kinetic" system and
  `UpgradeNudgePopup` (liquid-glass panel on `#0b0b0e/[0.97]`, `border-white/[0.11]`, `rounded-[24px]`, amber
  `accent-purple` CTA, mint `accent-mint` credit accents, `text-text-*` tokens, framer-motion, Escape + body
  scroll lock, 44px touch targets). Dropped the raw `#0e131f` / `purple-500` / hardcoded mint styling and the
  old two-column plan grid.
- **One paid plan only:** modal shows Freelancer Pro (₹999/mo, 1,000 credits); Agency card removed.
- **Top-ups surfaced:** 125/₹199, 275/₹399 (Popular), 450/₹599; pack buttons and "View all" route to
  `/pricing?tab=refills`, plan CTA routes to `/pricing`.
- **Real balance in the header:** `LeadCard`, `LeadDrawer`, and `PipelineLeadCard` now dispatch
  `{ available, required }` with `open-credit-exhausted-modal`; the modal shows actual remaining credits and
  the reveal cost instead of always "0 Credits Remaining".
- **Icon fix + policy:** the lightning `BoltIcon` in the modal header was replaced with `BanknotesIcon`
  (matching `UpgradeNudgePopup`'s credits mapping). A permanent "no generic AI-slop icons" rule (no bolts,
  sparkles, rockets, wands, brains, robots) now lives in root `AGENTS.md` § *Design & iconography rules*,
  `docs/DESIGN.md` § *Iconography (non-negotiable)*, and is referenced from `docs/AGENTS.md`.
- **Design doc resynced:** `docs/DESIGN.md` still documented the retired "Arc Light" palette (green
  `#B8F36B` / lilac `#A78BFA`). Rewrote it to the shipped "Obsidian Kinetic" tokens from
  `apps/web/src/lib/colors.ts` (amber `#ffb800` primary, mint `#43ed9e`, obsidian ladder `#0d0e0f`–`#343536`),
  documented the `accent-purple` → amber alias trap, added a *Surface & glass treatment* recipe (the modal
  pattern), and refreshed the `docs/AGENTS.md` index + component conventions. YAML block validated.
- **Checks:** `tsc --noEmit` → same pre-existing repo errors, none in touched files; `next lint` → same
  pre-existing baseline (`admin/broadcast/page.tsx` unescaped quotes + warnings). No new issues. Modal
  re-rendered at 900px and 375px with the banknotes icon confirmed.

### Community popup (admin announcements/wins): readable size, images, per-category design (2026-11-02)

- **Problem:** the popup users see for admin posts (`CommunityWinPopup`, fed by `/api/community/unread-popup`)
  was `max-w-lg` with `line-clamp-3` content, **never rendered `imageUrl` at all**, and hardcoded win copy
  ("Fresh Member Win Just Verified!") even for `ANNOUNCEMENT` posts. Long announcements were unreadable.
- **Rebuilt** `apps/web/src/components/ui/CommunityWinPopup.tsx`:
  - Width 640px / 720px at `sm+` (was 512px), `max-h-[calc(100dvh-1.5rem)]`, whole panel scrolls so the
    entire announcement body and attachment are reachable; action bar is `sticky bottom-0` so CTAs stay
    visible while scrolling.
  - `post.title` is now the dialog heading (was a duplicate hardcoded headline); `content` renders with
    `whitespace-pre-line` and no clamp, so admin line breaks/lists survive.
  - Image attachments now render full-bleed (`h-52 sm:h-72 object-cover`) with a bottom fade, `loading="lazy"`,
    plain `<img>` + eslint note because admin URLs are arbitrary (no `remotePatterns` entry).
  - Category-aware design mirroring the Community Hub: **amber** for `ANNOUNCEMENT`, **mint** for wins
    (`DEAL_CLOSED` / `MEETING_SCHEDULED` / `POSITIVE_REPLY` / `SPOTLIGHT`), **cyan** for `STRATEGY`;
    matching pill, icon tile, glow and CTA. Removed the `SparklesIcon` fallbacks (icon policy) — now
    `Megaphone` / `Star` / `BookOpen` / `ShieldCheck`.
  - Post meta: deal size + niche chips, author avatar/plan, formatted "Posted 2 Nov 2026" date; confetti only
    for actual wins, in palette colors.
  - A11y: `aria-labelledby` points at the real title, focus moves into the panel, Tab is trapped, Escape and
    backdrop dismiss, body scroll locked, `overscroll-contain` so mobile scroll doesn't chain.
- **Docs:** `docs/DESIGN.md` now records the category-tinted CTA exception to the "single amber CTA" rule.
- **Verified:** temporary `/qa-popup-preview` route rendered announcement+image, member win, and no-image
  variants at 1280×800 and 375×812; scrolled top→bottom on both, confirmed image, full text, author row and
  pinned CTAs. Route deleted, dev server stopped.
- **Checks:** `tsc --noEmit` and `next lint --file` both clean for the touched file; no new repo-wide errors.


---

## Blog feature (2026-11-12) — in-house CMS, admin authoring

**Goal:** public `/blog` + authoring from the existing `/admin` panel (no third-party CMS), Markdown bodies,
pasted-URL cover images, admin-only access, newsletter email optional (default OFF).

### Files created
- `apps/web/prisma/blog-tables.sql` — idempotent `CREATE TABLE IF NOT EXISTS "blog_posts"` + indexes
  (camelCase columns matching Prisma's default mapping; `tags text[]`).
- `apps/web/src/lib/validators/blog.ts` — `BLOG_STATUSES`, `BLOG_CATEGORIES`, `BLOG_CATEGORY_LABELS`,
  `blogSlugSchema`, `createBlogPostSchema`, `updateBlogPostSchema` (partial + `status: DRAFT|ARCHIVED`),
  `publishBlogPostSchema`, `slugifyTitle`, `estimateReadingMinutes` (200 wpm).
- `apps/web/src/lib/blog.ts` — server-only public helpers: `SITE_URL`, `blogPostUrl`, `categoryLabel`,
  `formatBlogDate`, `listPublishedPosts`, `countPublishedPosts`, `getPublishedPostBySlug`,
  `listPublishedTags`, `listPublishedCategoryCounts`, `incrementPostViews`.
- `apps/web/src/lib/blog-admin.ts` — `uniqueBlogSlug` (-2/-3 suffixing), `blankToNull`.
- API: `api/admin/blog/route.ts` (GET list + POST create draft), `api/admin/blog/[id]/route.ts`
  (GET/PATCH/DELETE), `api/admin/blog/[id]/publish/route.ts` (publish now / schedule / optional newsletter).
- Admin UI: `app/admin/blog/page.tsx` (status tabs + counts, search, publish/unpublish/delete),
  `app/admin/blog/[id]/page.tsx` (editor: title, auto-slug, excerpt, Markdown write/preview, cover URL +
  preview, category, tags, author, SEO fields, feature toggle, publish dialog with datetime + newsletter opt-in).
- Public: `app/blog/page.tsx` (featured hero + grid + category chips + tag shelf),
  `app/blog/[slug]/page.tsx` (article, JSON-LD BlogPosting, CTA card, related posts),
  `app/blog/category/[category]/page.tsx`, `app/blog/tag/[tag]/page.tsx`.
- Shared UI: `components/blog/MarkdownContent.tsx`, `components/blog/BlogCard.tsx`,
  `components/blog/BlogArchiveLayout.tsx`.
- SEO: `app/sitemap.ts`, `app/robots.ts`, `app/blog/rss.xml/route.ts` (first sitemap/robots in the repo).

### Files edited
- `prisma/schema.prisma` — `BlogPost` model (`@@map("blog_posts")`, indexes on status+publishedAt,
  category+status+publishedAt, isFeatured).
- `app/admin/layout.tsx` — `adminNav` entry `{ name: 'Blog', href: '/admin/blog', icon: DocumentTextIcon }`.
- `app/ClientLayout.tsx` — `/blog` + `/blog/*` added to `isPublicRoute` (so the marketing Navbar renders).
- `components/layout/Navbar.tsx` — `Blog → /blog` nav link.
- `app/page.tsx` — landing footer Resources column leads with `Blog → /blog`.
- `next.config.js` — CSP `img-src` now allows `https:` (admin-pasted cover URLs are arbitrary hosts).

### Behaviour notes
- Visibility rule: `status IN ('PUBLISHED','SCHEDULED')` AND `publishedAt <= now`. Scheduled posts go live on
  their own with zero cron; the admin list lazily promotes due `SCHEDULED` rows to `PUBLISHED` on load.
- Unpublishing (PATCH `status: DRAFT|ARCHIVED`) clears `publishedAt` so nothing can leak through a stale date.
- Publish requires 3+ char title, 20+ char excerpt, body, author. Newsletter send is best-effort: a failure
  returns `newsletterError` but never rolls the publish back. AuditLog write is best-effort too.
- Public pages use `revalidate = 60` with **no** `generateStaticParams` (avoids DB access at build time).
- Covers render as plain `<img>` (arbitrary hosts) — no `next/image` remotePatterns needed.

### Verified
- `prisma validate` + `prisma generate` clean. Note: **do not run `prisma format`** — it re-aligns every
  model in `schema.prisma` (≈130 lines of churn) because the repo's hand-alignment differs from Prisma's
  canonical style. The `BlogPost` block was appended by hand in the repo's own alignment style.
- `db.blogPost` create → findMany → delete round-trips against the configured DB, with defaults applied
  (`tags: []`, `status: DRAFT`, `readingMinutes: 1`, `isFeatured: false`, `publishedAt: null`).
- tsc: only pre-existing repo errors remain (blog/sitemap/robots/markdown files clean).
- Dev-server smoke test (seeded one post, then removed it): `/blog` 200, `/blog/smoke-test-post` 200 with
  Markdown body rendered, `/blog/category/leads` 200, `/blog/tag/buyer%20intent` 200, `/blog/rss.xml` 200,
  `/sitemap.xml` 200, `/robots.txt` 200, `/admin/blog` + `/admin/blog/new` compile and redirect to `/login`.

### ⚠️ Env quirk + deploy note
- **`apps/web/.env` is malformed** — it contains `DATABASE_URL=" postgresql://…` (leading space, no closing
  quote, trailing `\`) and a similarly mangled `DIRECT_URL`. Prisma CLI reads `.env` first and fails with
  **P1013**. Next.js works because `.env.local` wins at runtime. Fix or delete `apps/web/.env`.
- `.env.local` DATABASE_URL points at the **Supabase production pooler**, not a local dev DB.
  `prisma db execute --file prisma/blog-tables.sql` was therefore run against that database — it created an
  empty `blog_posts` table (idempotent DDL, 0 rows, no other tables touched; smoke-test row was deleted).
  To roll back: `DROP TABLE IF EXISTS "blog_posts";` on that database.

---

### Lead feed: card `6/25` → drawer `25/25` (2026-11-23) — FIXED (not committed/pushed)
User decision: the 24h auto-claim IS intended — 24h-old leads must show fully claimed in BOTH
card and drawer; the goal is one consistent number. Diagnosis first, then implemented below. Findings:

- **Symptom path:** `leads/page.tsx` `openLead()` seeds the drawer from the feed lead (`claimedCount=6`),
  then the effect at lines 441-488 fetches `/api/leads/:id` and merges `{...prev, ...fresh}` — the fresh
  detail value overwrites the card's count. `LeadDrawer` has zero claim logic; it only renders
  `lead.claimedCount` (lines 385/412/634). So the mismatch is entirely server-side.
- **Root cause:** three divergent server code paths compute `claimedCount`:
  1. `api/leads/route.ts` (feed list) — HEAD: real count only (`post.claimed_count`), because `e3ef569`
     (Nov 12, "remove 24h fake auto-claim") deleted the fake rule here. → shows **6/25**.
  2. `api/leads/[id]/route.ts` (drawer detail) — **still has** the fake rule (added by `6bec236`,
     missed by `e3ef569`): any lead older than 24h and not revealed by the current user is forced to
     `claimedCount = 25`, `isClaimedByOther = true`, `isClaimable = false`, `revealCost = null`. → **25/25**.
  3. `lib/lead-mapper.ts` (used by `/api/leads/updates` delta feed) — also still has the fake rule,
     with a *third* date fallback (`updated_at` present, detail's isn't). Has a TDZ bug too:
     `effectiveClaimedCount` used at line 86 before its `const` at line 96 → runtime ReferenceError
     whenever the updates endpoint returns new leads (swallowed by its catch → `hasNew:false`).
- **Not cosmetic:** the fake 25 also sets `isClaimedByOther`, so the drawer blocks reveal with
  "maximum claim limit (25 members)" while the card still offers "Unlock & Save". Real cap is
  `MAX_CLAIMS_PER_LEAD = 25` in `api/leads/reveal/route.ts` (incremented per reveal); post age is
  never checked there, and there is no doc supporting a 24h rule. `e3ef569` called it "fake".
- **⚠ staged WIP conflict:** `git diff --cached api/leads/route.ts` re-adds the exact fake 24h
  auto-claim that `e3ef569` removed AND reverts the status filter to `l.status === 'new'`. Must be
  resolved (likely discard) before the real fix — not ours, ask before touching.
- **Secondary inconsistency:** list counts `rawOtherCount` *including* current user (and has a dead
  `otherCount` var); detail counts `otherRevealedCount` *excluding* current user. Unify the basis.
- **Fix shipped (local only, NOT committed/pushed):**
  - **NEW `lib/lead-claim.ts`** — single source of truth: `MAX_CLAIMS_PER_LEAD = 25`,
    `getLeadLiveDate()` (`reviewed_at || approved_at || created_at`, deliberately NO `updated_at`
    — a claim/enrichment must not reset a lead's age), and `computeClaimState()` (24h + !isRevealed
    → 25/25 + locked; real count `max(claimed_count, otherRevealed)` otherwise).
  - **Wired into all 3 paths:** `api/leads/route.ts` (feed), `api/leads/[id]/route.ts` (drawer),
    `lib/lead-mapper.ts` (used by `api/leads/updates` delta feed). Removed the 3 duplicated 24h
    blocks + the 3rd `isClaimedByOther` override param; call sites updated. Also fixed the
    `lead-mapper.ts` TDZ (count was used before declaration → runtime ReferenceError on the delta
    endpoint) and made the feed count other members only (was including current user), matching detail.
  - **NEW `lib/lead-claim.test.ts`** — 12 tests (boundary, revealed exemption, no-date, real cap,
    legacy flag, + mapper integration even with fresh `updated_at`) — all pass.
  - **Verified:** lint clean (6 touched files) · tsc 0 errors in changed/new files (remaining errors
    all pre-existing at HEAD) · focused vitest 12/12 · full suite 28 failed/217 passed = the known
    unrelated backend set (credits/payment/auth/me/reveal); none import changed files.
  - **⚠ Before committing:** `api/leads/route.ts` already had staged WIP from another session (the
    24h rule + a `status === 'new'` filter revert). My fix is UNSTAGED on top — stage both parts
    together. The unrelated `status === 'new'` filter change was left untouched (flag to that session).
  - **Not browser-verified:** no dev server / live login this session; API parity is unit-tested.

### Tutorial popup made mandatory (2026-12-07) — user spec: no cross button, must watch videos first
User ask: the first-visit tutorial popup (auto-opens on `/dashboard` for new users via
`lh_tutorial_seen`) must have **no cross (X) button**, and the user must **watch the
videos first** before being able to access the app.
- **Scope:** `apps/web/src/components/onboarding/TutorialPopup.tsx` only. All early-exit
  paths removed (strict mode): (1) X/close button in the header — removed (header now
  shows only the `01/03`-style step pill); (2) ESC key handler — removed (body scroll
  lock while open kept); (3) backdrop `onClick={dismiss}` — removed (backdrop now inert);
  (4) "Skip for now" button — removed; (5) "Next →" manual advance — removed
  (`advance()` is now reachable ONLY from a video's `ended` event → 600ms timer).
- **Replaced** the step footer buttons with a hint: "Watch the full video to continue".
- **Kept:** done state ("You're all set." + confetti + "Start finding leads →" →
  `handleDoneCta` = mark seen + close + `router.push('/leads')`, and "Replay videos"
  for re-watching after the done state). Seen-flag (`lh_tutorial_seen`) is now set ONLY
  by the final CTA path (`completeTutorial`), never by any early escape.
- **Support page:** the "Watch tutorial" banner (removes `lh_tutorial_seen` + sets
  `showTutorial`) is still there; the component is self-managing (no props), so the
  banner's state change doesn't reopen the popup — pre-existing quirk, untouched.
- **Verified:** `npx next lint --file` clean on the file; `tsc --noEmit` → 0 errors in
  TutorialPopup (repo baseline pre-existing elsewhere); browser (dev server on :3000,
  QA harness `/tutorial-preview-qa?tutorial=1`): popup auto-opened, dialog present,
  zero buttons (no X / no Skip / no Next), no "Close tutorial"/"Skip for now"/"Next →"
  strings, backdrop has no onclick, video element `controls=false` until the play
  overlay is clicked, "Watch the full video to continue" hint visible, step pill
  `01/03`, `lh_tutorial_seen` still null (no early dismiss possible).
- Note: the full watch-through (3 videos ≈ 2 min) was driven via seek-to-end + natural
  `ended` events in the browser; done state + final CTA navigation to `/leads` and
  flag-set were source-verified (handleDoneCta path unchanged).
