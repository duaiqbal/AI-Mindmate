# Design Document: Frontend Experience ("Sukoon")

## Overview

This spec redesigns the MindMate web frontend (`mindmate/frontend`, React 19 + Vite 8 + TypeScript + Tailwind 4) from a working prototype into a finished, specific product, and fixes the gaps that keep Phase C invisible and keep helplines from ever reaching a user. It covers the visual language, every screen and every state, the API layer and mocks, a small set of backend fixes (crisis resources, mood entries, trend limits), a screenshot harness so agents can see what they build, and the quality gates.

The people it is for are university students in Pakistan (University of Haripur FYP). They write in English and Roman Urdu and mix both in one sentence. Most use mid-range Android phones on slow mobile data, often late at night. Mental-health stigma is real, so the screen must look calm and ordinary to someone glancing over a shoulder: nothing clinical, nothing alarming. MindMate is a companion, not a clinician. It never diagnoses, it asks before it assumes, it shows the user's own words as its evidence, and the user can always say "that's not right".

The approach in one line: a quiet notebook conversation. MindMate writes like a thoughtful friend in the margin (a warm serif, open text, no bubble), the user's words sit in compact bubbles and come back later as dated quotes, and every reflection is offered as a question with its evidence and a way to correct it. All colours are tokens with proven contrast in a light "Dawn" and a dark "Dusk" theme. All copy is written for this product in English and in Roman Urdu as students actually write it (Roman Urdu marked PENDING HUMAN REVIEW). Crisis help comes only from the `crisis_resources` table, through a new public, read-only backend route.

Scope boundaries: no change to reasoning, statistics, the crisis lexicon or crisis wording; no memory tiers; no deployment; no voice; no Roman Urdu content beyond UI labels. The design records every decision with its reason and ends with the open choices for the owner.

### Reading guide

| Section | What it answers |
|---|---|
| Design direction, Visual language | What it looks, reads and moves like, with exact tokens |
| Architecture, Sequence diagrams | How the parts fit and talk |
| Screens | Every screen with layout, states and accessibility notes |
| Components and interfaces, Data models | TypeScript and Python contracts |
| Backend changes | The crisis-resources fix and two small API additions |
| API layer, Mocks and contract check | Hooks, MSW modes, drift detection |
| Internationalisation, Copy deck | File layout, persistence, review convention, every string |
| Key functions with formal specifications | Pure logic with pre- and postconditions |
| Accessibility, Performance, Screenshot harness | How quality is proven |
| Problems found and fixes | Everything wrong in today's code and its fix |
| Testing strategy, Security, Dependencies | Gates, risks, new packages |
| UNVERIFIED, Open choices | What is not confirmed, what the owner decides |

## Design direction: Sukoon

**Name.** The design language keeps the working name **Sukoon** (Urdu: calm, peace of mind). Reasons: it names the effect the design must produce rather than a look; it comes from the users' own language; it is short and reads the same in English and Roman Urdu. It is an internal name (docs, CSS layer names, token comments). The product stays "MindMate" on screen. The alternative "Hashiya" (Urdu: page margin) fits the margin concept but also carries "pushed to the margins", so it was rejected.

**Concept: a quiet notebook conversation.** Three voices, each with its own typography:

| Voice | Where | Typography | Shape |
|---|---|---|---|
| MindMate, the friend in the margin | Assistant replies, insight questions, headings | Literata (serif), 17px, line height 1.65 | Open text block with a small MindMate mark in the left gutter and a faint clay margin rule on wide screens |
| You | Your messages, your notes, your evidence quotes | Atkinson Hyperlegible Next (sans) | Compact soft-teal bubble when you write it; a dated quote with a clay rule when it comes back to you |
| The app | Buttons, labels, navigation, notices | Atkinson Hyperlegible Next | Plain, small, quiet |

**Principles.**

1. **Ask before assuming.** Reflections are questions. Every insight shows its evidence and a "That's not right" action. "Why this reply?" explains choices in hedged words.
2. **Your words are precious.** The user's text is never paraphrased in the UI. When it comes back, it is quoted with its date.
3. **Calm over clever.** Slow eased motion, no bounce, no badges, streaks or confetti, no celebration of usage.
4. **Discreet by default.** Warm paper and ink, neutral labels ("Help now", "Check-in"), tab titles without sensitive words, no colour that reads as an alarm.
5. **Every state is designed.** Loading, empty, error, offline, rate-limited, consent-required and not-enough-evidence each have their own words and layout. There is no generic "Something went wrong".

**What is avoided, and what replaces it.**

| Avoided | Replaced by |
|---|---|
| AI chat template: purple/blue gradients, sparkles, robot avatar, "How can I help you today?" | Paper and ink, a hand-drawn "m" mark, an empty state that invites writing without asking about feelings |
| Clinical hospital look | Notebook typography, warm neutrals, no white-and-blue forms |
| Streaks, badges, confetti, judgement words | Plain confirmations ("Saved at 10:42 pm"), facts without pressure |
| Emoji-only or colour-only mood scale | Five custom horizon shapes, each with a text label and a number |
| Stock illustrations, lorem ipsum | Custom SVG marks only; every string written for this product |
| Generic errors | Per-screen error copy that says what happened and what is kept |

## Visual language

### Colour tokens

Raw values live as CSS custom properties (`--sk-*`) on `:root` (Dawn) and `:root[data-theme="dusk"]` (Dusk) in `src/index.css`. Tailwind 4 maps them with `@theme inline` to `--color-*` utilities. The default Tailwind palette is removed with `--color-*: initial;`, so `bg-white` or `text-red-500` cannot be used by accident (Tailwind 4 docs: "Referencing other variables" and the `--*: initial` reset).

| Token | Dawn | Dusk | Use |
|---|---|---|---|
| `paper` | `#F4EEE3` | `#151826` | Page background (warm paper / night ink) |
| `raised` | `#FBF8F2` | `#1D2132` | Cards, header, nav, dialog |
| `sunken` | `#ECE4D6` | `#0F1220` | Composer well, inputs, developer notice |
| `ink` | `#1D2340` | `#ECE6DA` | Main text (ink indigo / warm paper white) |
| `ink-muted` | `#4F536B` | `#B3AEA4` | Secondary text, timestamps, placeholders |
| `primary` | `#1D5E58` | `#79C4B8` | Deep calm teal: links, selected states, focus ring, primary buttons |
| `primary-strong` | `#164A45` | `#9AD6CB` | Pressed and hover state of primary |
| `on-primary` | `#FBF8F2` | `#0E1C1B` | Text on primary |
| `you` | `#DCE9E4` | `#1F3A3A` | The user's message bubble, selected option background |
| `clay` | `#9B4A31` | `#E29A80` | Warm accent text, error text and icons (never alarm red) |
| `clay-soft` | `#C9765A` | `#B5644B` | Decorative only: margin rule, quote rule |
| `clay-tint` | `#F6E3DA` | `#3A231E` | Error notice background |
| `sage` | `#3F6247` | `#A7C9A5` | Neutral and positive confirmations |
| `sage-tint` | `#E1EBDF` | `#1F2E24` | Confirmation background |
| `saffron` | `#D89A2E` | `#E7B65A` | Decorative only: the "question" highlight bar |
| `saffron-tint` | `#FAEFD6` | `#2B2514` | Insight label band |
| `saffron-ink` | `#7A4E00` | `#F0C979` | Text and question mark on the saffron band |
| `line` | `#E0D6C5` | `#2B3045` | Decorative hairlines |
| `line-strong` | `#857B6C` | `#7F869C` | Input and control boundaries (3:1) |
| `focus` | = `primary` | = `primary` | 2px focus outline, 2px offset |
| `crisis` | `#3A2148` | `#3B2350` | Crisis container: steady deep plum |
| `crisis-raised` | `#4B2D5B` | `#4A2E62` | Resource cards inside the crisis container |
| `on-crisis` | `#F7EFF6` | `#F6ECF7` | Text and buttons on plum; focus ring inside it |
| `crisis-edge` | `#3A2148` | `#B79AD0` | Container edge (in Dusk the plum needs a light edge to stand out from the night background) |

Rules: text tokens (`ink`, `ink-muted`, `primary`, `clay`, `sage`, `saffron-ink`, `on-primary`, `on-crisis`) may only sit on the surfaces listed for them in the contrast table. Decorative tokens (`clay-soft`, `saffron`, `line`) never carry meaning. Shadows (Dawn only) use the ink colour at low alpha and are defined as tokens (`--shadow-card`). Dusk uses `raised` plus `line` borders instead of shadows.

### Contrast proof

Ratios computed with the WCAG 2.x relative-luminance formula (scratch computation during this design; the automated test re-computes them). Minimums: 4.5:1 for text, 3:1 for UI component boundaries and focus indicators. All 46 pairs per theme pass. Lowest text pair: Dawn `clay` on `clay-tint` 4.95; lowest UI pair: Dawn `line-strong` on `sunken` 3.30.

| Text pair | Dawn | Dusk |
|---|---|---|
| `ink` on paper / raised / sunken / you / clay-tint / sage-tint / saffron-tint | 13.31 / 14.50 / 12.17 / 12.31 / 12.38 / 12.55 / 13.45 | 14.19 / 12.84 / 14.98 / 9.80 / 11.74 / 11.46 / 12.27 |
| `ink-muted` on the same seven | 6.54 / 7.12 / 5.98 / 6.05 / 6.08 / 6.16 / 6.61 | 7.99 / 7.23 / 8.43 / 5.51 / 6.61 / 6.45 / 6.90 |
| `primary` on the same seven | 6.51 / 7.09 / 5.95 / 6.02 / 6.05 / 6.14 / 6.58 | 8.74 / 7.90 / 9.22 / 6.03 / 7.23 / 7.05 / 7.55 |
| `on-primary` on primary / primary-strong | 7.09 / 9.44 | 8.66 / 10.71 |
| `clay` on paper / raised / clay-tint | 5.32 / 5.80 / 4.95 | 7.70 / 6.97 / 6.37 |
| `sage` on paper / raised / sage-tint | 5.96 / 6.50 / 5.62 | 9.69 / 8.77 / 7.83 |
| `saffron-ink` on saffron-tint | 6.30 | 9.68 |
| `on-crisis` on crisis / crisis-raised; `crisis` on on-crisis (buttons) | 12.50 / 10.21; 12.50 | 11.84 / 9.83; 11.84 |

| UI pair (3:1) | Dawn | Dusk |
|---|---|---|
| `line-strong` on paper / raised / sunken / you / clay-tint / sage-tint / saffron-tint | 3.60 / 3.93 / 3.30 / 3.33 / 3.35 / 3.40 / 3.64 | 4.87 / 4.40 / 5.14 / 3.36 / 4.03 / 3.93 / 4.21 |
| `primary` (focus ring, selected border) on paper / raised / sunken | 6.51 / 7.09 / 5.95 | 8.74 / 7.90 / 9.22 |
| `crisis-edge` on paper | 12.20 | 7.18 |
| `on-crisis` (focus ring, button) on crisis / crisis-raised | 12.50 / 10.21 | 11.84 / 9.83 |

The proof has two layers:

1. `src/theme/tokens.test.ts` parses both theme blocks of `src/index.css`, checks every token exists in both themes, and checks every pair in `src/theme/contrastPairs.ts` (the table above as data).
2. The screenshot harness computes, in the real browser, the contrast of every rendered text node against its nearest opaque background, in both themes, and fails the run on any text below 4.5:1 (3:1 for text at least 24px, or at least 18.66px and bold). Disabled controls are exempt, as WCAG allows.

### Typography

| Role | Family and package | Weights | Size / line height |
|---|---|---|---|
| Headings, MindMate replies, insight questions | Literata, `@fontsource/literata` 6.0.2 (OFL-1.1) | 400, 600 | Reply 1.0625rem / 1.65; question 1.1875rem / 1.5; screen title 1.5rem / 1.25; login title 1.875rem / 1.2 |
| UI and body, the user's words | Atkinson Hyperlegible Next, `@fontsource/atkinson-hyperlegible-next` 6.0.0 (OFL-1.1) | 400, 600 | Body 1rem / 1.5; small 0.875rem; caption 0.8125rem (never smaller) |

Decisions and reasons:

- **Literata over Fraunces and Newsreader.** Literata was designed for long reading on screens, so the reflective text stays easy at 17px on a cheap phone; it is warm without being quirky. Fraunces is more distinctive, but its soft, wonky display forms compete with Atkinson's own distinctive letter shapes at reading size; Newsreader reads like a newspaper. Fraunces stays an open choice.
- **Atkinson Hyperlegible Next.** Designed by the Braille Institute for low-vision readers, with distinct shapes for I, l and 1 and for O and 0. That helps Roman Urdu, where words are long and unfamiliar spellings are common.
- **Static Latin files, two weights each.** Measured from the npm tarballs: Literata Latin 400 = 22,724 B, 600 = 24,404 B; Atkinson Next Latin 400 = 11,508 B, 600 = 12,056 B; total 70,692 B. The variable alternatives are larger (Literata wght 59,584 B, Atkinson Next wght 33,260 B; total 92,844 B). The static packages ship per-subset CSS (`latin-400.css`), so only Latin files enter the build. Roman Urdu is plain Latin script.
- **Loaded from JS** (`src/theme/fonts.ts` imports the four `latin-*.css` files), the way fontsource documents, so Vite rebases the `url()`s. `font-display: swap` comes from fontsource. Fallback stacks: `"Literata", "Noto Serif", Georgia, serif` and `"Atkinson Hyperlegible Next", system-ui, "Segoe UI", Roboto, sans-serif`.
- `font-synthesis: none` globally: no fake bold or italic. The design uses no italic and nothing heavier than 600.
- Numbers in times, dates and counters use `font-variant-numeric: tabular-nums` so they do not jiggle.

### Spacing, radii, elevation

- Spacing: Tailwind's 0.25rem scale. Screen padding 1rem on phones, 1.5rem from `md`. Vertical rhythm between messages 1.25rem; between sections 2rem.
- Radii tokens: `--radius-control: 0.75rem` (buttons, inputs), `--radius-card: 1rem` (cards, bubbles), `--radius-pill: 999px` (Help now, labels). The user bubble's bottom-right corner is `0.375rem`, a quiet tail.
- Elevation: Dawn `--shadow-card: 0 1px 2px rgb(29 35 64 / 0.06), 0 6px 16px -8px rgb(29 35 64 / 0.12)`; Dusk none.

### Iconography and marks

One line icon set: **lucide-react 1.96.0** (ISC). Reason: a single consistent 24px grid with 2px strokes, `sideEffects: false` so each icon is tree-shaken (only the 20 approved icons ship), and React 19 is in its peer range. All icons are imported through `src/ui/icons.ts`, which re-exports only the approved set, so the set stays consistent. Icons are decorative (`aria-hidden`) unless a button has no visible text, in which case the button has a text label.

Approved lucide icons (names confirmed as files in the 1.96.0 tarball): `MessageCircle` (Talk), `ChartLine` (Trends), `Bookmark` (Memory), `Settings`, `HandHeart` (Help now), `Phone`, `ExternalLink`, `ChevronDown`, `X`, `Check`, `Info`, `WifiOff`, `RefreshCw`, `ArrowDown`, `Download`, `Trash2`, `Pencil`, `LogOut`, `Languages`, `Lock`.

Custom SVG marks (`src/brand/`), drawn on the same 24px grid with 2px round strokes and `currentColor`, so they sit with lucide:

| Mark | Geometry (24×24 viewBox) | Use |
|---|---|---|
| MindMate mark | A single-stroke lowercase "m" of two soft arches, `M7 18V12.5a3 3 0 0 1 6 0V18M13 12.5a3 3 0 0 1 6 0V18`, plus a filled margin dot at (3.5, 9) r 1.25 | Header, assistant gutter, thinking indicator, favicon (teal rounded square, paper "m") |
| Mood shapes 1 to 5 | A shared horizon `M3 17h18` with a sun at five positions: 1 bowl below the line `M8 17a4 4 0 0 0 8 0`; 2 shallow dome `M8.5 17a5 5 0 0 1 7 0`; 3 half sun `M8 17a4 4 0 0 1 8 0`; 4 full sun above, circle (12, 11) r 3.5; 5 higher sun, circle (12, 10) r 3 with five short rays | Check-in scale, Today list, Trends axis legend, Check-in nav icon (shape 3) |
| Question mark | Circle (12, 12) r 9 with a hand-drawn "?" `M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7` and a dot at (12, 16.8) r 1 | Insight label band, Patterns nav icon, Patterns empty state |

The mood shapes differ in silhouette (bowl, dome, half disc, floating disc, disc with rays), so they are told apart without colour, and each always appears with its text label. The horizon metaphor ties the scale to the Dawn and Dusk themes without emoji.

### Motion

Motion is slow, eased and never bounces. Framer Motion 14.9.1 is used through `LazyMotion features={domAnimation} strict` and `m.*` components (keeps the motion runtime small) inside `MotionConfig reducedMotion="user"`.

| Token | Value |
|---|---|
| `EASE_CALM` | `[0.22, 0.61, 0.36, 1]` (ease out) |
| `EASE_STANDARD` | `[0.4, 0, 0.2, 1]` |
| `DUR_ENTER` | 0.32 s |
| `DUR_UNFOLD` | 0.42 s |
| `DUR_DISCLOSURE` | 0.24 s |
| Breathing loop | 2.8 s ease-in-out, alternate, scale 0.92 to 1 and opacity 0.55 to 1 (CSS keyframes `mm-breathe`) |

| Moment | Motion | Under reduced motion |
|---|---|---|
| New message | Fade in and rise 6px | Fade only |
| Insight card under a reply | Unfolds (height and opacity), 120 ms after the reply | Fade only |
| Card removed after a correction | Folds away, the confirmation fades in | Fade only |
| Disclosure open and close | Height and opacity | Fade only |
| Thinking indicator | The mark breathes | Static mark and text |
| Route change | Fade, 0.18 s | None |
| Scroll to newest message | Smooth scroll | Instant |

Motion's `MotionConfig` documentation states that with `reducedMotion="user"` transform and layout animations are disabled while opacity and colour animations continue. Height is neither, so `src/motion/presets.ts` reads `useReducedMotion()` and returns opacity-only variants for unfold and disclosure. CSS keyframes stop under `@media (prefers-reduced-motion: reduce)`. Tests set `MotionGlobalConfig.skipAnimations = true` (exported by framer-motion 14.9.1) so exits complete at once.

### Layout and navigation

- Mobile first. Breakpoints are Tailwind's defaults; the side rail starts at `md` (48rem).
- **App frame:** `h-dvh` flex column: header, then `main` (the scroll container for every screen except Talk, which scrolls its own message log), then the bottom navigation on phones. From `md` the navigation becomes a left rail and the header stays on top.
- **Header (every state, including login and consent):** MindMate mark and wordmark (mark only below 24rem), then the language toggle when Settings is not reachable (login, consent, declined), then **Help now** (pill with `HandHeart`), then a Settings icon button when signed in. Help now is always the right-most item before Settings so it is in the same place on every screen.
- **Bottom navigation (phones), five items:** Talk, Check-in, Patterns, Trends, Memory. Settings lives in the header. Reason: five is the most a phone bar holds with readable labels; Settings is visited rarely. The rail on wide screens lists all six. Active item: teal label, teal 3px indicator bar and a filled icon background, not colour alone. Labels use `overflow-wrap: anywhere` so they wrap instead of clipping at 200% text.
- When a text field has focus on a short viewport (keyboard open, `max-height: 30rem` and `pointer: coarse`), the bottom navigation hides with CSS `:has()` so the composer stays visible. `<meta name="viewport" content="width=device-width, initial-scale=1, interactive-widget=resizes-content">` makes Chrome resize the layout for the keyboard.
- Reading width: the Talk column is `max-width: 68ch`; other screens use `max-width: 40rem`; Trends allows `48rem` for the chart.
- Targets: every control is at least 44×44 CSS px (`min-h-11`, icon buttons `size-11`); nothing interactive is below 24×24 (WCAG 2.2 2.5.8), checked in the real browser by the harness.
- Safe areas: the bottom bar pads with `env(safe-area-inset-bottom)`.

## Architecture

```mermaid
graph TD
  subgraph Browser
    HTML[index.html: pre-paint theme and lang script] --> Main[main.tsx]
    Main --> Start[mocks/start.ts: dev, sample or none]
    Main --> Providers[app/Providers.tsx: QueryClient, Auth, Motion, Router]
    Providers --> Shell[AppShell: Header, SkipLink, notices]
    Shell --> Gate[shell/Gate.tsx: auth and consent gate]
    Shell --> Help[help/HelpScreen: always reachable]
    Gate --> Login[auth/LoginScreen]
    Gate --> Consent[consent/ConsentScreen and ConsentDeclined]
    Gate --> Frame[shell/AppFrame: NavBar and lazy routes]
    Frame --> Session[chat/session.tsx: ChatSessionProvider]
    Session --> Talk[chat/ChatScreen]
    Frame --> CheckIn[mood/CheckInScreen]
    Frame --> Patterns[insights/PatternsScreen]
    Frame --> Trends[dashboard/TrendsScreen and lazy MoodChart]
    Frame --> Memory[memory/MemoryScreen]
    Frame --> Settings[settings/SettingsScreen]
    Talk --> Card[insights/InsightCard]
    Patterns --> Card
    Talk --> Crisis[chat/CrisisReply]
    Crisis --> Resource[help/ResourceCard]
    Help --> Resource
    Talk & CheckIn & Patterns & Trends & Memory & Settings & Help & Consent --> Hooks[api/hooks.ts]
    Hooks --> Client[api/client.ts and endpoints.ts]
  end
  Client -->|HTTPS JSON| API[FastAPI /v1]
  Start -.->|MSW worker intercepts in dev and screenshot mode| Client
  API --> CrisisRoute[GET /v1/crisis-resources: public, read-only]
  API --> ChatRoute[POST /v1/chat: passes crisis_resources to respond]
  CrisisRoute --> Repo[Repository.list_active_crisis_resources]
  ChatRoute --> Repo
  Repo -->|SET LOCAL ROLE anon| DB[(Supabase Postgres: crisis_resources, anon policy on active rows)]
```

### Module map (new and changed)

```text
mindmate/frontend/
  index.html                 pre-paint theme/lang script, theme-color, favicon link, viewport
  vite.config.ts             copyPublicDir off in production, manifest, license file
  tsconfig.test.json         new: type-checks test files (referenced from tsconfig.json)
  perf-budget.json           new: measured bundle budget
  scripts/                   screenshots.mjs, lib/harness.mjs, lib/checks.mjs,
                             screens.config.mjs, check-dist.mjs, check-budget.mjs, *.test.mjs
  src/
    main.tsx  AppShell.tsx  index.css
    app/Providers.tsx
    shell/      Header, NavBar, SkipLink, DevNotice, OfflineNotice, Gate, AppFrame, Splash,
                RouteFallback, RouteErrorBoundary, LanguageToggle, routes, useScreenTitle,
                useRouteFocus, useOnlineStatus
    theme/      theme.ts, useTheme.ts, useThemeTokens.ts, fonts.ts, contrastPairs.ts
    motion/     MotionProvider.tsx, presets.ts
    ui/         Button, Disclosure, Dialog, Field, Notice, Card, RadioCards, VisuallyHidden, cx.ts, icons.ts
    brand/      Mark, MoodGlyph, QuestionMark, favicon.svg
    lib/        format.ts (dates, times, scores)
    api/        client.ts, endpoints.ts, types.ts, hooks.ts, queryClient.ts, crisisCache.ts,
                contract/openapi.json (generated), contract/validate.ts
    mocks/      fixtures.ts, handlers.ts, sampleHandlers.ts, devHandlers.ts, browser.ts, server.ts, start.ts
    i18n/       index.ts, languages.ts, language.ts, useHtmlLang.ts, denylist.roman_ur.txt,
                locales/en/*.json, locales/roman_ur/*.json, locales/roman_ur/_review.json
    auth/       LoginScreen (redesigned), supabase.ts (off in screenshot mode)
    consent/    ConsentScreen, ConsentDeclined
    chat/       session, ChatScreen, MessageList, UserMessage, AssistantMessage, ThinkingIndicator,
                ChatNotice, Composer, WhyThisReply, explain.ts, CrisisReply
    insights/   InsightCard, Evidence, HowWorkedOut, PatternsScreen
    mood/       CheckInScreen (was MoodScreen), MoodScale, TodayList
    dashboard/  TrendsScreen (was DashboardScreen), MoodChart (lazy), TrendSummary, trendCopy.ts
    memory/     MemoryScreen
    settings/   SettingsScreen, DeleteAccountDialog, ThemeSetting, LanguageSetting
    help/       HelpScreen, ResourceCard, contactLinks.ts
    test/       setup.ts, msw.ts, render.tsx
mindmate/backend/
  app/api/crisis.py (new), schemas.py, chat.py, mood.py, main.py
  app/db/repository.py, postgres.py      list_active_crisis_resources
  app/safety/detector.py, models.py      fixed_response_prefix, CrisisResource.id/notes
  tools/export_api_contract.py (new)
mindmate/supabase/migrations/20270102000000_crisis_resources_public_read.sql (new)
```

The steering's folder names (`consent`, `chat`, `mood`, `dashboard`, `memory`, `settings`) are kept; screen files inside are renamed to the new screen names.

### Runtime modes

| Mode | How it starts | API | Auth | Purpose |
|---|---|---|---|---|
| Test | `vitest run` | MSW node server, **base handlers** (realistic shapes, empty or neutral data, no passthrough), `onUnhandledFrame: "error"` | Fake client from `auth/testing.ts`, or none | Unit and integration tests |
| Development | `vite` (owner only) | MSW worker with **dev handlers**: everything passes through to the real backend except the chat triggers `/sample-insight` and `/sample-crisis` and corrections of `sample_` keys | Supabase if configured, else dev mode | Manual check against the real backend |
| Sample | `vite build --mode screenshot` (harness) or `vite --mode screenshot` (owner) | MSW worker with **sample handlers**: every endpoint answered with SAMPLE data, chosen by `?scene=` | Fake client by scene (`signed-out`, `dev`, signed in) | Screenshots, browsing without a backend |
| Production | `vite build` | Real backend only. No MSW code, no worker file, no SAMPLE strings in `dist` (checked) | Supabase | Release |

## Sequence diagrams

### Sending a message

```mermaid
sequenceDiagram
  participant U as User
  participant C as Composer
  participant S as ChatSession
  participant H as useSendChat
  participant B as POST /v1/chat
  U->>C: Enter (fine pointer) or Send
  C->>S: send(draft)
  S->>S: append user turn, clear draft, status=sending
  S->>H: mutate({message, history (last 10), conversation_id})
  H->>B: JSON body, no dismissed_insights
  alt 200, not crisis
    B-->>H: ChatResponse
    H-->>S: replyReceived
    S->>S: append assistant turn (reply, strategy, act, emotion, used_fallback, insights)
  else 200, is_crisis
    B-->>H: ChatResponse with crisis {message, resources}
    S->>S: append crisis turn (no insight card, no "Why this reply?")
  else 429
    B-->>H: Retry-After: n
    S->>S: remove user turn, restore draft, cooldown n seconds
  else network error, timeout, 5xx
    S->>S: remove user turn, restore draft, show "didn't send"
  else 403 consent_required
    H->>H: client calls consent handler, Gate shows consent
  end
  S-->>U: log announces the new turn (polite); focus returns to the composer
```

### "That's not right" (optimistic, with rollback)

```mermaid
sequenceDiagram
  participant U as User
  participant Card as InsightCard
  participant M as useRejectInsight
  participant Q as Query cache ["insights"]
  participant B as POST /v1/insights/{key}/correction
  U->>Card: activate "That's not right"
  Card->>M: mutate(key)
  M->>Q: cancel, snapshot, remove key
  M-->>Card: card replaced by "Thanks for telling me..." (focus moves to it)
  M->>B: {} (key encoded as one path segment)
  alt 200
    B-->>M: {key, status: "rejected"}
    M->>Q: mark stale, no refetch now
  else error
    B-->>M: error
    M->>Q: restore snapshot
    M-->>Card: card returns with "That didn't save" and focus on its button
  end
```

### Help now

```mermaid
sequenceDiagram
  participant App as App start
  participant H as useCrisisResources
  participant L as localStorage
  participant B as GET /v1/crisis-resources (public)
  participant R as Repository (anon role)
  App->>H: prefetch after first paint (also on the login screen)
  H->>L: read cached list (placeholder data)
  H->>B: no token needed, no consent needed
  B->>R: cached 60 s in process
  R-->>B: active rows: id, name, phone, url, notes, country_code, language
  alt ok
    B-->>H: 200 {resources}, Cache-Control: public, max-age=300
    H->>L: save {savedAt, resources}
  else read failed, no stale copy
    B-->>H: 503 crisis_resources_unavailable
    H-->>App: show cached list with its date, or the "didn't load" state
  end
```

### Screenshot harness

```mermaid
sequenceDiagram
  participant D as Developer or agent
  participant S as scripts/screenshots.mjs
  participant V as Vite build() and preview()
  participant P as Playwright Chromium headless shell (D:/mm-dev/ms-playwright)
  D->>S: node scripts\screenshots.mjs [--only talk,patterns] [--quick] [--out task-6.1]
  S->>V: build({mode: "screenshot", outDir: unique dir under D:\mm-dev\tmp})
  S->>V: preview({host: 127.0.0.1, port: free})
  loop screen x state x language x theme x viewport
    S->>P: new context (viewport, colorScheme, reducedMotion: reduce, storage seeds)
    P->>V: GET /<route>?scene=<scene>
    S->>P: run actions, wait for fonts and ready markers
    S->>P: checks: contrast, targets, overflow, CLS, console errors
    S->>P: screenshot to D:\mm-dev\screens\<out>\<name>.png
  end
  S->>S: write report.json and index.html
  S->>V: close preview (finally, also on SIGINT and timeout)
  S-->>D: exit 0, or 1 with the failed checks listed
```

## Screens

Each screen has one `h1` (focused on route change), its own `document.title` ("Patterns · MindMate"), and the states below. Exact strings are in the Copy deck.

### 1. Shell

- **Skip link** "Skip to content" is the first focusable element and targets `#main`.
- **Landmarks:** `header` (banner), `nav aria-label="Main"`, `main id="main"`. Notices sit inside `header` so they are announced in order.
- **Help now** link in the header on every state: loading, login, consent, declined, app, Help itself (`aria-current="page"` there).
- **Language:** a toggle button in the header on login, consent and declined (shows the other language's name, `lang` set on the label); a radio group in Settings once signed in. The language never changes on its own; the choice is saved in `localStorage["mindmate.lang"]` and restored on load.
- **Theme:** Settings radio group (Match my device, Dawn, Dusk), saved in `localStorage["mindmate.theme"]`. An inline script in `index.html` applies the saved theme and language before first paint (no flash) and keeps `<meta name="theme-color">` in step.
- **Developer notice** (dev auth mode only): a thin sunken strip with a dashed `line-strong` bottom edge and an `Info` icon, `role="note"`: "Developer mode: no sign-in, test data only. Not for real use."
- **Offline notice:** `role="status"` strip under the header while `navigator.onLine` is false; "You're back online." once, then it disappears.
- **Splash** (auth loading): the mark breathing and "Opening MindMate…" (`role="status"`), with the header and Help now already visible.
- **Route fallback** (lazy chunk loading): nothing for the first 300 ms, then a quiet "Loading…" status, so fast loads never flash.
- **Legacy paths** redirect: `/chat` to `/talk`, `/mood` to `/check-in`, `/dashboard` to `/trends`; unknown paths go to `/talk`.

| State | Header | Body |
|---|---|---|
| Auth loading | Mark, Help now | Splash |
| Signed out | Mark, language toggle, Help now | Login |
| Checking consent | Mark, language toggle, Help now | "Checking your settings…" |
| Consent load failed | same | Specific error and Try again |
| No consent | same | Consent |
| Declined ("Not now") | same | Declined view |
| Ready | Mark, Help now, Settings | Screen plus navigation |
| `/help` in any state | as for that state | Help now screen |

### 2. Login

Centered column (max 28rem): mark at 48px and the "MindMate" wordmark in Literata; `h1` "A quiet place to think things through"; two sentences, what MindMate is and what it is not; a raised card with the existing Supabase sign-in and sign-up form (email, password, generic errors that never echo the password); the privacy note with a `Lock` icon. States: sign in, sign up (password hint "At least 8 characters."), busy (button text changes and `aria-busy`), failed (specific, generic error), confirm email. Errors move focus to the alert.

### 3. Consent

Layered and plain. Top layer, always visible: `h1` "Before we begin", one lead sentence, and the list "What MindMate never does" (never diagnoses or labels; never gives medication or treatment advice; never claims a cause you didn't mention; asks, and accepts "that's wrong"). Second layer: four disclosures, collapsed by default: **What is saved** (messages and replies; check-ins and notes; evidence notes per message without message text; records of how each reply was chosen, without message text; things you ask it to remember; this choice and its date, each with why), **How replies are written** (recent conversation sent to an AI service with emails, phone numbers and links masked; names are not masked; services asked not to keep or train on it; a message that shows urgent need gets a fixed pre-written reply and nothing goes to the AI), **Who can see it** (only your account; row level security blocks other accounts; the project team can reach the database to run it), **You stay in control** (download or delete in Settings).

Buttons: "I agree" and "Not now", identical style and size, side by side in a two-column grid (stacked full width below 24rem). Nothing is pre-checked; there are no checkboxes. "I agree" posts `{consent_type: "data_processing"}` once per click burst (existing guard kept). "Not now" shows the **Declined** view: "That's okay", why chat is paused, that nothing was saved, that Help now is always available, and "Read it again". Declining is not stored (no API for it) and lasts for the session.

### 4. Talk

Layout: visually hidden `h1` "Talk with MindMate"; the message log (`role="log"`, `aria-live="polite"`, `aria-label="Conversation"`) inside the 68ch column; the composer pinned at the bottom of the screen area; notices sit directly above the composer.

- **Assistant message:** open text in Literata, the MindMate mark (16px) in the left gutter aligned to the first line, a faint `clay-soft` margin rule from `md`. Below it: a small muted time (`time` element), then "Why this reply?", then any insight cards. `white-space: pre-wrap` keeps line breaks; `overflow-wrap: anywhere` breaks long Roman Urdu words and URLs.
- **User message:** right-aligned compact bubble in `you` with `ink` text, Atkinson, max 85% width on phones and 75% on wide screens, time below it.
- **Screen reader text** for each message: "You, 10:42 pm:" or "MindMate, 10:42 pm:" (visually hidden), so the sender is announced once.
- **Opener:** if `POST /v1/chat/opener` returns owner-written text, it is the first assistant message (no "Why this reply?"), frozen once the conversation starts. If it returns `null` (Roman Urdu has no seeds today) or fails, the **empty state** shows: the mark, "This is your space to think out loud.", one sentence that invites writing and never asks about feelings. The frontend invents no opener.
- **Sending:** the user turn appears at once; a thinking row (breathing mark and "MindMate is thinking…", `role="status"`, outside the log to avoid double announcement) takes the place where the reply will appear, so the arrival causes no layout shift; after 12 s it adds "Still thinking. On a slow connection this can take up to a minute."
- **Errors:** on network error, timeout or 5xx, the user turn is removed and its text goes back into the composer; a clay notice says "That message didn't send. It's back in the box below, so nothing is lost." with "Send again". On 429 the same, with "Let's pause for a moment. You can send again in about 12 seconds."; Send and Send again stay disabled until `Retry-After` passes (10 s if absent), then a polite "You can send again now.". 403 `consent_required` returns to consent (existing handler). 401 signs out (existing).
- **Offline:** "You're offline. You can keep writing; sending works again once you're back online." Typing stays possible, Send is disabled.
- **Composer:** auto-growing textarea up to about 6 lines, then it scrolls; label "Your message" (visually hidden); placeholder "Write a message…"; on fine pointers Enter sends and Shift+Enter adds a newline; on coarse pointers (phones) Enter adds a newline and the Send button sends, because soft keyboards have no Shift+Enter; IME composition never sends. The counter appears from 3,500 characters ("3,612 of 4,000 characters", linked with `aria-describedby`); the limit is 4,000. While sending, the textarea is `readOnly` (it keeps focus, which `disabled` would drop) and Send is disabled. Focus returns to the textarea when the reply or error arrives.
- **Jump to latest:** if the user has scrolled up more than 80px when a reply arrives, the log does not jump; a "New reply" button with `ArrowDown` appears above the composer.
- **State survives navigation:** turns, draft, conversation id and corrections live in `ChatSessionProvider` (memory only, cleared on sign-out or account deletion), so opening Help now mid-conversation loses nothing and the server conversation continues.
- **Corrections in chat:** "That's not right" on a chat card replaces every card with that key by the confirmation line; the log announces it; focus moves to the first confirmation.

### 5. "Why this reply?"

One disclosure under each assistant reply (not the opener, not crisis replies), collapsed by default. It is built only from response fields that exist:

| Field | Line shown |
|---|---|
| `used_fallback: true` | Only the template line: "This reply is a ready-made one…" (templates do not follow the chosen strategy or act, so those lines would be untrue) |
| `strategy` = `reflect`, `support`, `clarify` | One hedged line each (Copy deck `why.strategy.*`) |
| `dialogue_act` in the seven valid acts | One line each (`why.act.*`) |
| `emotion` when strategy is `reflect` or `support` | "Possible feeling: worried. This is a guess, not a fact, and only you can say if it's right." using the friendly words low, worried, frustrated, good, okay |
| always | "MindMate never diagnoses. If this reading is off, just say so in your next message." |

Never shown: `confidence` in any form, raw labels such as `fear_anxiety`, `nuances` (the nuance taxonomy is PENDING HUMAN REVIEW and includes sensitive words such as "hopelessness"; open choice), causes, diagnoses. Unknown strategy or act values are skipped, never shown raw.

### 6. Insight card (shared) and Patterns

**Insight card** (`role="article"`, accessible name = the question):

1. Label band in `saffron-tint` with the question mark: "A question, not a conclusion".
2. The question in Literata 19px, exactly as received (heading level 2 on Patterns, a paragraph in chat).
3. Basis line: "Based on what you wrote on 5 different days" (`n_topic_days`), or "Based on things you wrote earlier" in chat.
4. "Your words": each evidence entry as a quote with a 2px `clay-soft` rule, the date first in a `time` element when known ("28 Dec"), the text in Atkinson as plain text.
5. "That's not right" (secondary button, `aria-describedby` = the question). Activating it removes the card at once (optimistic) and puts the confirmation in its place. While any correction request is pending, the other cards' buttons are `aria-disabled="true"` and ignore activations (one correction at a time). On failure: the card returns with "That didn't save. Please try again." (`role="alert"`), focus moves to its button, and the button works again.
6. On Patterns only, "How was this worked out?" (collapsed): message comparison; spread over several days; the two scores from 0 to 1 with two decimals and no percent sign; the stricter bar when many pairs are checked; "This means the two came up together. It doesn't mean one causes the other."; rules version and the placeholder note.

A card is not rendered when the question is empty or there is no evidence entry (an insight is only offered with its evidence).

**Patterns** (`/patterns`): `h1` "Patterns", the intro, the hint about "That's not right", then the cards in received order, and a polite count line "Questions shown: 2".

| State | What shows |
|---|---|
| Loading | "Looking through your notes…" with the breathing question mark |
| Loaded | Cards |
| Empty | Question mark at 48px, "Nothing to show yet", and why: patterns appear only when the same topic and feeling come up on several different days; "that's normal" |
| `policy_version = "unavailable"` | "Patterns can't be worked out right now." instead of the empty text |
| Error | "Patterns didn't load." and Try again |
| 403 | The global consent handler shows consent |
| Offline | Offline notice; cached list if any |
| Corrected | The card's place holds "Thanks for telling me. MindMate won't suggest this again." (focus moves there, polite announcement); no undo, because the backend stores no reason and has no undo route |

### 7. Check-in

`h1` "Check-in". A `fieldset` whose `legend` is "How's your mood right now?" and whose description is "1 is very low, 5 is very good.". Five native radio inputs, visually hidden, inside tiles that show the mood shape, the number and the label (Very low, Low, Okay, Good, Very good); arrow keys move between them. Selected tile: `you` background, 2px `primary` border and a `Check` mark, so the state is visible without colour. Optional note (textarea, max 1,000 characters to match `MoodCreate.note`, counter from 900). "Save check-in" is enabled once a point is chosen; saving posts `{mood, note?}`; success shows "Saved at 10:42 pm." (`role="status"`), clears the choice and the note, and the entry appears in **Today**. Error keeps the choice and the note: "That didn't save. Your choice and note are still here." Offline disables Save with a reason.

**Today:** entries since local midnight from the new `GET /v1/mood/entries?since=`, newest first: shape, label, time, and the note as a quote. Empty: "Nothing saved today." No streaks, no counts of days, no praise.

### 8. Trends

`h1` "Trends", intro "Your check-ins over the last 30 days. Higher means a better mood."

1. **Trend summary card** from `trend` (see `trendCopy`): rising, falling, no clear direction (`not_enough_evidence` with `n >= min_n`), not enough days yet (`n < min_n`: "A trend needs check-ins on at least 7 days within 30 days. So far: 3."), or unavailable. Then the scope line: "This describes your check-ins only, and it can change as you add more." On a falling trend, a quiet link "If you want, you can talk it through." to Talk. The direction is in words; the three labels share one neutral style.
2. **"How is this worked out?"** (collapsed): the Mann-Kendall test on daily averages in plain words; a `dl` with days, S, z, p (`<0.001` below 0.001, else three decimals), Sen's slope (points per check-in day); the limits from the API ("at least 7 days and p below 0.05"); rules version and the placeholder note.
3. **Chart** (Recharts, lazy chunk): line in `primary`, dots, horizontal grid in `line`, y ticks as words (Very low to Very good), x ticks as short dates, tooltip in `raised`. Colours come from `useThemeTokens()` (resolved CSS variables), so there are no hex values in components. The chart is `aria-hidden`; its text equivalent is the table below.
4. **"Show the numbers"** (collapsed): a table with caption "Daily averages", columns Day, Average (1–5), Check-ins.

The chart window is 30 days (it was 7) so the chart and the trend describe the same days; the trend window and limits come from the API (`trend.window_days`, `trend.min_n`, `trend.alpha`), never hard-coded. States: loading, error, empty ("No check-ins in the last 30 days" and "Go to Check-in"), unavailable, offline.

### 9. What I remember

`h1` "What I remember", and an honest intro: only what you add is kept here; MindMate does not fill it in from chats; right now replies do not use this list (verified: no backend code reads `memory_items` outside the memory routes). An add form (textarea, max 2,000 to match `MemoryUpdate`, counter from 1,800, "Add"), then notes as index cards: the text (pre-wrap), "Added 28 Dec" muted, Edit and Delete. Edit is inline with Save and Cancel; Delete asks inline "Delete this note? This can't be undone." Focus: after adding, stays in the field with "Added." announced; after saving an edit, returns to that note's Edit button; after deleting, moves to the next note's Edit button, else the previous one, else the add field. States: loading, error, empty ("Nothing here yet." with an example of what to add), per-action errors.

### 10. Settings

Sections, each with an `h2`: **Language** (radio: English, Roman Urdu; note that MindMate replies in the language you write in, which matches the backend's per-message language identification), **Theme** (Match my device, Dawn (light), Dusk (dark, for night)), **Your data** ("Download my data": downloads `mindmate-export-<local date>.json` built from `GET /v1/export`), **Your agreement** ("You agreed on 28 Dec 2026." from `granted_at`; the API has no withdrawal route, so the screen says: to stop MindMate using your data, delete your account below), **Account** (Sign out, only when signed in with Supabase), **Delete account** (what will be deleted, then the dialog). The dialog explains it cannot be undone, suggests downloading first, and asks to type `DELETE` (case-insensitive, trimmed) before "Yes, delete my account" is enabled; 502 and 503 keep their specific messages; success signs out (or returns to consent in dev mode, as today).

### 11. Help now

`/help`, reachable from the header in every state, also signed out. `h1` "Help now", the provenance line "These contacts are added by people on the MindMate team, not by the AI.", then one card per row of `crisis_resources`, in the order the API returns: name (`h2`), phone as given with a "Call …" link (`tel:` built from the digits and a leading `+`; no link when the phone has no digit), URL as given as a link only for `http` and `https` (new tab, `rel="noopener noreferrer"`), notes as given (pre-wrap). The frontend adds no advice, number, link or name.

| State | What shows |
|---|---|
| Loading with no cache | "Loading contacts…" |
| Loaded | Cards |
| Empty list | "No contacts are listed right now." and nothing else. In dev and sample modes a developer notice adds: crisis_resources has no active rows and release is blocked until people add and check the contacts |
| Load failed, cache present | Cached cards and "Showing the list saved on this device on 28 Dec." |
| Load failed, no cache | "The contact list didn't load." and Try again |
| Offline, no cache | "You're offline, and the list hasn't been saved on this device yet." |

### 12. Crisis reply in Talk

A distinct container in the log: `crisis` background, `crisis-edge` border, `on-crisis` text, a `HandHeart` icon with the neutral label "Support message", steady (fade only, no pulse, no red). Content: `crisis.message` exactly as received (or `reply` when the backend sends no `crisis` field), the resource cards from `crisis.resources` in crisis tone (`crisis-raised` cards, `on-crisis` buttons, `on-crisis` focus ring), and "Open Help now". Never an insight card, never "Why this reply?", even if the response carries insights.

## Components and interfaces

TypeScript signatures; implementations follow the existing style (function components, named exports, `useTranslation`).

### UI primitives (`src/ui`)

```typescript
export type ButtonVariant = "primary" | "secondary" | "quiet" | "danger" | "choice" | "onCrisis";
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;          // "choice": the equal-weight consent buttons
  icon?: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  busy?: boolean;                   // sets aria-busy and swaps the label for busyLabel
  busyLabel?: string;
}
export function Button(props: ButtonProps): React.JSX.Element; // always min 44px tall

export interface DisclosureProps {
  summary: React.ReactNode;         // visible text of the toggle button
  children: React.ReactNode;        // panel, not rendered while collapsed
  defaultOpen?: boolean;            // default false
  tone?: "page" | "card" | "crisis";
  onOpenChange?(open: boolean): void;
}
// <button aria-expanded aria-controls> + panel region; ChevronDown rotates; height/opacity motion
export function Disclosure(props: DisclosureProps): React.JSX.Element;

export interface DialogProps {
  open: boolean;
  titleId: string;
  descriptionId?: string;
  initialFocus?: React.RefObject<HTMLElement | null>;
  returnFocus?: React.RefObject<HTMLElement | null>;
  onClose(): void;                  // Escape and Cancel; not called while busy
  busy?: boolean;
  children: React.ReactNode;
}
// Portal to document.body; role="dialog" aria-modal="true"; sets `inert` on every other
// body child while open; locks page scroll; Tab cycles inside (fallback); returns focus on close.
export function Dialog(props: DialogProps): React.JSX.Element | null;

export interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;            // rendered with role="alert", linked by aria-describedby
  multiline?: boolean;              // textarea with auto-grow
  maxLength?: number;
  counterFrom?: number;             // show "n of max characters" from this length
  value: string;
  onChange(value: string): void;
  inputProps?: React.InputHTMLAttributes<HTMLInputElement> & React.TextareaHTMLAttributes<HTMLTextAreaElement>;
}
export function Field(props: FieldProps): React.JSX.Element;

export type NoticeTone = "info" | "success" | "error" | "offline" | "dev";
export interface NoticeProps {
  tone: NoticeTone;
  role?: "status" | "alert" | "note";   // default: alert for error, note for dev, status otherwise
  children: React.ReactNode;
  action?: React.ReactNode;
}
export function Notice(props: NoticeProps): React.JSX.Element; // icon + text, never colour alone

export interface RadioCardsProps<V extends string | number> {
  name: string;
  legend: string;
  description?: string;
  options: Array<{ value: V; label: string; visual?: React.ReactNode }>;
  value: V | null;
  onChange(value: V): void;
  layout?: "row" | "stack";
}
// fieldset/legend + native radios (visually hidden) inside labelled tiles; :has(:focus-visible) ring
export function RadioCards<V extends string | number>(props: RadioCardsProps<V>): React.JSX.Element;

export function Card(props: { as?: "section" | "article" | "div"; tone?: "raised" | "crisis"; children: React.ReactNode } & React.HTMLAttributes<HTMLElement>): React.JSX.Element;
export function VisuallyHidden(props: { children: React.ReactNode; as?: "span" | "h1" }): React.JSX.Element;
export function cx(...parts: Array<string | false | null | undefined>): string;
```

Decision: **no Radix or shadcn package is added.** Each behaviour the steering's shadcn/ui would bring is covered natively and is testable in jsdom: disclosure (button with `aria-expanded`, testable with role queries; `<details>`/`<summary>` was rejected because `summary` has no button role in the accessibility tree used by Testing Library and cannot animate height), radio group (native radios in a `fieldset`), dialog (a small primitive with `inert` siblings; native `<dialog>.showModal()` was rejected because jsdom 31's `HTMLDialogElement` implementation is empty, checked in `node_modules/jsdom/lib/jsdom/living/nodes/HTMLDialogElement-impl.js`), toast (not used: confirmations appear inline next to the action, which avoids timing problems and keeps the message in context). The components follow shadcn's convention of owning the source in `src/ui`. Adopting the shadcn Dialog (Radix) remains an open choice.

### Brand (`src/brand`)

```typescript
export function Mark(props: { size?: number; className?: string; label?: string }): React.JSX.Element; // aria-hidden unless label
export type MoodValue = 1 | 2 | 3 | 4 | 5;
export const MOOD_VALUES: readonly MoodValue[];
export function MoodGlyph(props: { value: MoodValue; size?: number; className?: string }): React.JSX.Element;
export function QuestionMark(props: { size?: number; className?: string }): React.JSX.Element;
```

### Theme, language and motion

```typescript
// src/theme/theme.ts
export type ThemePreference = "system" | "dawn" | "dusk";
export type ResolvedTheme = "dawn" | "dusk";
export const THEME_STORAGE_KEY = "mindmate.theme";
export function readThemePreference(storage?: Pick<Storage, "getItem">): ThemePreference;
export function writeThemePreference(pref: ThemePreference, storage?: Pick<Storage, "setItem">): void;
export function resolveTheme(pref: ThemePreference, prefersDark: boolean): ResolvedTheme;
export function applyTheme(theme: ResolvedTheme, doc?: Document): void; // data-theme + meta theme-color
// src/theme/useTheme.ts
export function useTheme(): { preference: ThemePreference; resolved: ResolvedTheme; setPreference(p: ThemePreference): void };
// src/theme/useThemeTokens.ts — resolved hex values for Recharts, recomputed on theme change
export function useThemeTokens(): { primary: string; line: string; inkMuted: string; raised: string; ink: string };

// src/i18n/language.ts
export const LANGUAGE_STORAGE_KEY = "mindmate.lang";
export function readLanguage(storage?: Pick<Storage, "getItem">): AppLanguage;   // default "en"
export function htmlLangFor(lang: AppLanguage): "en" | "ur-Latn";                 // BCP 47
export function setLanguage(lang: AppLanguage): Promise<void>;                     // change + persist + <html lang>

// src/motion
export function MotionProvider(props: { children: React.ReactNode }): React.JSX.Element;
export function useMotionPresets(): {
  enter: MotionProps;     // fade + rise 6px, or fade only
  unfold: MotionProps;    // height + opacity, or opacity only
  fold: MotionProps;
  disclosure: MotionProps;
};
```

### Shell (`src/shell`)

```typescript
export interface RouteDef {
  path: "/talk" | "/check-in" | "/patterns" | "/trends" | "/memory" | "/settings";
  navKey: string;                 // i18n key of the nav label
  icon: React.ComponentType<{ className?: string }>;
  inBottomBar: boolean;           // Settings: false (header icon instead)
  load: () => Promise<{ default: React.ComponentType }>; // React.lazy loader
}
export const ROUTES: readonly RouteDef[];
export function AppShell(): React.JSX.Element;
export function Gate(): React.JSX.Element;               // auth + consent decision
export function AppFrame(): React.JSX.Element;           // nav + routes + ChatSessionProvider
export function useScreenTitle(title: string): React.RefObject<HTMLHeadingElement | null>;
export function useRouteFocus(): void;                   // focus h1 after navigation (not on first load)
export function useOnlineStatus(): boolean;              // useSyncExternalStore on online/offline
```

### Chat (`src/chat`)

```typescript
export interface UserTurn { id: string; role: "user"; text: string; at: string }
export interface AssistantTurn {
  id: string; role: "assistant"; text: string; at: string;
  reply: ChatReply | null;         // null for the opener
}
export type ChatTurn = UserTurn | AssistantTurn;
export type ChatFailure =
  | { kind: "network" | "timeout" | "server" }
  | { kind: "rate_limited"; retryAfterSeconds: number; until: number };
export interface ChatState {
  turns: ChatTurn[];
  draft: string;
  conversationId: string | null;
  openerText: string | null;        // frozen once the first message is sent
  sending: boolean;
  slow: boolean;                    // true after 12 s of sending
  failure: ChatFailure | null;
  corrections: Record<string, "saving" | "done" | "failed">; // by insight key
}
export type ChatAction =
  | { type: "draftChanged"; text: string }
  | { type: "sent"; turn: UserTurn; opener: string | null }
  | { type: "slow" }
  | { type: "replied"; turn: AssistantTurn }
  | { type: "failed"; failure: ChatFailure }
  | { type: "cooldownOver" }
  | { type: "correction"; key: string; status: "saving" | "done" | "failed" }
  | { type: "reset" };
export function chatReducer(state: ChatState, action: ChatAction): ChatState;
export interface ChatSession {
  state: ChatState;
  send(): void;                      // sends state.draft
  retry(): void;                     // same as send; blocked during cooldown
  setDraft(text: string): void;
  rejectInsight(key: string): void;
}
export function ChatSessionProvider(props: { children: React.ReactNode }): React.JSX.Element;
export function useChatSession(): ChatSession;

export interface ExplanationLine { key: string; params?: Record<string, string> }
export function explainReply(reply: ChatReply): ExplanationLine[];
export function WhyThisReply(props: { reply: ChatReply }): React.JSX.Element | null;
export function CrisisReply(props: { reply: ChatReply }): React.JSX.Element;
```

### Insights (`src/insights`)

```typescript
export interface InsightCardData {
  key: string;
  question: string;
  evidence: Array<{ text: string; day?: string }>;   // day: YYYY-MM-DD
  nTopicDays?: number;
  stats?: { primary: number; jeffreys: number; policyVersion: string };
}
export function toCardData(source: InsightDetail, policyVersion: string): InsightCardData | null;
export function chatInsightToCardData(source: ChatInsight): InsightCardData | null;
export interface InsightCardProps {
  insight: InsightCardData;
  headingLevel: 2 | null;            // 2 on Patterns, null (paragraph) in chat
  status: "idle" | "saving" | "failed";
  onReject(key: string): void;
  rejectButtonRef?: React.Ref<HTMLButtonElement>;
}
export function InsightCard(props: InsightCardProps): React.JSX.Element;
export function PatternsScreen(): React.JSX.Element;
```

### Mood, Trends, Memory, Settings, Help, Consent, Login

```typescript
export function MoodScale(props: { value: MoodValue | null; onChange(v: MoodValue): void; disabled?: boolean }): React.JSX.Element;
export function TodayList(props: { entries: MoodEntry[] }): React.JSX.Element;
export function CheckInScreen(): React.JSX.Element;

export type TrendKey = "rising" | "falling" | "flat" | "notEnough" | "notEnoughNoMin" | "unavailable";
export function trendCopy(trend: TrendResult | null | undefined): { key: TrendKey; params: Record<string, number> } | null;
export function formatP(p: number): string;
export function TrendSummary(props: { trend: TrendResult }): React.JSX.Element;
export function MoodChart(props: { points: MoodTrendPoint[] }): React.JSX.Element; // default export of a lazy module
export function TrendsScreen(): React.JSX.Element;

export function MemoryScreen(): React.JSX.Element;
export function SettingsScreen(): React.JSX.Element;
export function DeleteAccountDialog(props: { open: boolean; onClose(): void; returnFocus: React.RefObject<HTMLElement | null> }): React.JSX.Element;

export function telHref(phone: string | null | undefined): string | null;
export function safeWebUrl(url: string | null | undefined): string | null;
export function ResourceCard(props: { resource: CrisisResource; tone: "page" | "crisis"; headingLevel: 2 | 3 }): React.JSX.Element;
export function HelpScreen(): React.JSX.Element;

export function ConsentScreen(props: { pending: boolean; failed: boolean; onAgree(): void; onNotNow(): void }): React.JSX.Element;
export function ConsentDeclined(props: { onReview(): void }): React.JSX.Element;
export function LoginScreen(): React.JSX.Element;
```

### Formatting (`src/lib/format.ts`)

```typescript
export function localeFor(lang: AppLanguage): "en-PK";                         // both UI languages use English month names
export function formatTime(iso: string, lang: AppLanguage, timeZone?: string): string; // "10:42 pm"
export function formatDay(day: string, lang: AppLanguage): string;            // "28 Dec"; day-only values format in UTC
export function formatDate(iso: string, lang: AppLanguage, timeZone?: string): string; // "28 Dec 2026"
export function formatScore(x: number): string;                                // two decimals, no percent sign
export function localMidnightIso(now?: Date): string;                          // for GET /v1/mood/entries?since=
```

## Data models

### Frontend types (`src/api/types.ts`), aligned with the backend models

```typescript
export type UiLanguage = "en" | "roman_ur";
export interface ChatInsight { key: string; question: string; evidence: string[] }        // InsightOut (matches today's Insight; renamed)
export interface CrisisResource {                                                         // CrisisResourceOut
  id: string; name: string;
  phone: string | null; url: string | null; notes: string | null;
  country_code: string | null; language: string | null;
}
export interface CrisisPayload { message: string; resources: CrisisResource[] }          // CrisisOut
export interface ChatReply {                                                              // ChatResponse
  reply: string; language: string; strategy: string; emotion: string | null;
  confidence: number; is_crisis: boolean; used_fallback: boolean;
  nuances: string[]; insights: ChatInsight[]; dialogue_act: string | null;
  conversation_id?: string | null;
  crisis?: CrisisPayload | null;                                                         // new, optional for older backends
}
export interface ChatRequest {                                                            // ChatRequest
  message: string; history: HistoryTurnOut[]; conversation_id?: string | null;
  dismissed_insights?: string[];                                                          // kept for compatibility; never sent
}
export interface InsightEvidence { day: string; snippet: string }                         // InsightEvidenceOut
export interface InsightDetail {                                                          // InsightDetailOut
  key: string; topic: string; emotion: string; question: string;
  pi: { primary: number; jeffreys: number }; n_topic_days: number; evidence: InsightEvidence[];
}
export interface InsightList { insights: InsightDetail[]; policy_version: string }        // InsightListResponse
export interface InsightCorrection { key: string; status: "rejected" }                    // InsightCorrectionResponse
export interface TrendResult {                                                            // TrendResultOut
  label: "rising" | "falling" | "not_enough_evidence";
  n: number; s: number; z: number; p: number; sen_slope: number; policy_version: string;
  min_n?: number | null; alpha?: number | null; window_days?: number | null;              // new
}
export interface MoodTrends { window_days: number; points: MoodTrendPoint[]; trend?: TrendResult | null }
export interface MoodEntryList { items: MoodEntry[] }                                     // new MoodEntryList
export interface ExportBundle {                                                           // export_all keys
  user_id: string; exported_at: string; profile: unknown;
  consents: unknown[]; conversations: unknown[]; messages: unknown[]; analyses: unknown[];
  moods: unknown[]; memory: unknown[]; evidence_items: unknown[]; insight_corrections: unknown[];
}
export interface CrisisResources { resources: CrisisResource[] }
```

Validation rules: `InsightDetail.evidence` is never empty from the backend, but the UI still drops a card with no evidence; `TrendResult.p` is in [0, 1]; dates in `day` are `YYYY-MM-DD` UTC calendar days and are formatted in UTC; times are ISO 8601 with offset and are formatted in the browser's time zone.

### Backend models (Python, `app/api/schemas.py`)

```python
class CrisisResourceOut(BaseModel):
    """One active row of crisis_resources, exactly as people entered it."""
    id: str
    name: str
    phone: str | None = None
    url: str | None = None
    notes: str | None = None
    country_code: str | None = None
    language: str | None = None

class CrisisResourcesOut(BaseModel):
    resources: list[CrisisResourceOut]

class CrisisOut(BaseModel):
    """Structured crisis reply: the fixed message without resource lines, and the resources."""
    message: str
    resources: list[CrisisResourceOut]

class ChatResponse(BaseModel):
    ...                                   # existing fields unchanged, `reply` unchanged
    crisis: CrisisOut | None = None       # set only when is_crisis is true

class TrendResultOut(BaseModel):
    ...                                   # existing fields unchanged
    min_n: int | None = None              # policy mk_min_n; None when the policy is unavailable
    alpha: float | None = None            # policy mk_alpha
    window_days: int | None = None        # policy mk_window_days

class MoodEntryList(BaseModel):
    items: list[MoodEntry]                # newest first, at most 50
```

`CrisisResource` (safety dataclass) gains `id: str | None = None` and `notes: str | None = None`; `build_fixed_response` output is unchanged.

## Backend changes

### Repository and migration

```python
# app/db/repository.py (Protocol and InMemoryRepository)
CRISIS_COLUMNS = ("id", "name", "phone", "url", "notes", "country_code", "language")

class Repository(Protocol):
    ...
    def list_active_crisis_resources(self) -> list[dict]: ...  # no user_id: public data

class InMemoryRepository:
    def __init__(self) -> None:
        ...
        self._crisis_resources: list[dict] = []   # empty, like the real table until people fill it

    def seed_crisis_resources(self, rows: list[dict]) -> None:
        """Test helper: rows with the table's columns (tests use fake, undialable values)."""

    def list_active_crisis_resources(self) -> list[dict]:
        """Rows with is_active true, ordered by created_at then id, CRISIS_COLUMNS only."""

# app/db/postgres.py
_CRISIS_COLS = "id::text as id, name, phone, url, notes, country_code, language"

@contextmanager
def _anon_session(self) -> Iterator[psycopg.Cursor]:
    """A transaction with SET LOCAL ROLE anon and no JWT claims (least privilege)."""

def list_active_crisis_resources(self) -> list[dict]:
    with self._anon_session() as cur:
        cur.execute(
            f"select {_CRISIS_COLS} from crisis_resources "
            "where is_active = true order by created_at, id"
        )
        return cur.fetchall()
```

```sql
-- mindmate/supabase/migrations/20270102000000_crisis_resources_public_read.sql
-- Crisis help must be reachable before sign-in and before consent.
-- crisis_resources holds no user data. Anonymous callers may read active rows only;
-- there is no anon write policy. No rows are added here: people populate the table.
begin;
create policy crisis_resources_select_anon on public.crisis_resources
    for select to anon using (is_active = true);
grant usage on schema public to anon;
grant select on public.crisis_resources to anon;
commit;
```

**Decision: help needs no login and no consent.** Reasons: a person in distress may be on the login screen, may have forgotten a password, or may be waiting for an email confirmation; the rows are public helpline information with no PII; and consent covers storing the user's data, which this route never touches. Least privilege: the backend reads with `SET LOCAL ROLE anon` (not `authenticated` without a user, which has far wider grants, and never the service-role key), and the new policy allows only `select` of active rows. The test shim in `tests/conftest.py` creates the `anon` role and grants, as Supabase has them. `tests/test_phase_c_migration.py::test_sorts_after_existing_migrations` asserts the Phase C migration is the last file; it changes to assert the Phase C file sorts after the provenance file, because a newer migration now exists.

### Routes

```python
# app/api/crisis.py
CACHE_SECONDS = 60          # fresh copy
STALE_SECONDS = 24 * 3600   # a stale copy is served if the read fails

def load_active_resources(repo: Repository) -> list[dict] | None:
    """Active rows, cached CACHE_SECONDS. On a failed read: the last good copy if younger than
    STALE_SECONDS, else None. Failures are logged by exception class name only."""

def reset_cache() -> None: ...   # tests

@router.get("/crisis-resources", response_model=CrisisResourcesOut)
def crisis_resources(response: Response, repo: Repository = Depends(get_repository)) -> CrisisResourcesOut:
    """Public and read-only: no auth dependency, no consent gate, no rate limit quota."""
    rows = load_active_resources(repo)
    if rows is None:
        raise HTTPException(status_code=503, detail="crisis_resources_unavailable")
    response.headers["Cache-Control"] = "public, max-age=300"
    return CrisisResourcesOut(resources=[CrisisResourceOut(**r) for r in rows])
```

A failed read returns 503, not an empty list, so the UI never tells a person "no contacts" when the truth is "could not load".

```python
# app/api/chat.py (inside chat())
rows = load_active_resources(repo) or []           # never fails the request
resources = [CrisisResource(**{k: r.get(k) for k in CRISIS_COLUMNS}) for r in rows]
result = respond(body.message, ..., crisis_resources=resources, ...)
...
crisis = (
    CrisisOut(message=fixed_response_prefix(result.language),
              resources=[CrisisResourceOut(**{k: r.get(k) for k in CRISIS_COLUMNS}) for r in rows])
    if result.is_crisis else None
)
return ChatResponse(..., crisis=crisis)            # reply stays build_fixed_response(...)
```

```python
# app/safety/detector.py
def fixed_response_prefix(language: str = "en") -> str:
    """The fixed supportive text for the language (English fallback), without resource lines."""
    return _FIXED_RESPONSE_PREFIX.get(language, _FIXED_RESPONSE_PREFIX["en"])
# build_fixed_response now starts from fixed_response_prefix(); its output is unchanged.
```

```python
# app/api/mood.py
@router.get("/mood/entries", response_model=MoodEntryList)
def mood_entries(
    since: datetime = Query(...),            # timezone-aware; at most 31 days ago
    user_id: str = Depends(require_consent),
    repo: Repository = Depends(get_repository),
) -> MoodEntryList:
    """Entries created at or after ``since``, newest first, at most 50. 422 if ``since``
    has no timezone or is more than 31 days ago (bounds the read)."""

# _mood_trend(): add min_n=policy.mk_min_n, alpha=policy.mk_alpha, window_days=policy.mk_window_days;
# all three None when the policy is unavailable. Statistics are unchanged.
```

### Contract snapshot tool

```python
# mindmate/backend/tools/export_api_contract.py
TARGET = BACKEND.parent / "frontend" / "src" / "api" / "contract" / "openapi.json"
ANNOTATIONS = {"title", "description", "summary", "examples", "example"}

def normalise(node: object, *, in_properties: bool = False) -> object:
    """Drop annotation keywords from schema objects (never keys of a `properties` map)."""

def build_contract() -> dict:
    doc = normalise(create_app().openapi())
    doc["x-mindmate-export-keys"] = sorted(InMemoryRepository().export_all(DEV_USER_ID))
    return doc

def main() -> None:
    TARGET.write_text(json.dumps(build_contract(), indent=2, sort_keys=True, ensure_ascii=False) + "\n", encoding="utf-8")
```

`tests/test_api_contract_snapshot.py` loads the tool by path, builds the contract and compares it with the committed file; a mismatch fails with the command to regenerate it. No timestamp is written, so the file is stable.

## API layer

### Endpoints and client

```typescript
// src/api/endpoints.ts — the only place paths are written
export const ENDPOINTS = {
  chat:              { method: "POST",   path: "/v1/chat" },
  opener:            { method: "POST",   path: "/v1/chat/opener" },
  insights:          { method: "GET",    path: "/v1/insights" },
  insightCorrection: { method: "POST",   path: "/v1/insights/{key}/correction" },
  moodCreate:        { method: "POST",   path: "/v1/mood" },
  moodEntries:       { method: "GET",    path: "/v1/mood/entries" },
  moodTrends:        { method: "GET",    path: "/v1/mood/trends" },
  memoryList:        { method: "GET",    path: "/v1/memory" },
  memoryCreate:      { method: "POST",   path: "/v1/memory" },
  memoryUpdate:      { method: "PATCH",  path: "/v1/memory/{item_id}" },
  memoryDelete:      { method: "DELETE", path: "/v1/memory/{item_id}" },
  consentList:       { method: "GET",    path: "/v1/consent" },
  consentCreate:     { method: "POST",   path: "/v1/consent" },
  exportData:        { method: "GET",    path: "/v1/export" },
  deleteAccount:     { method: "DELETE", path: "/v1/account" },
  crisisResources:   { method: "GET",    path: "/v1/crisis-resources" },
} as const;
export function pathFor(
  ep: (typeof ENDPOINTS)[keyof typeof ENDPOINTS],
  params?: Record<string, string>,
  query?: Record<string, string | number>,
): string; // each {param} replaced by encodeURIComponent(value); query via URLSearchParams

// src/api/client.ts (changes)
export class NetworkError extends Error {}    // fetch rejected (offline, DNS, CORS)
export class TimeoutError extends Error {}    // AbortController fired
// Content-Type is set only when a body is sent; timeouts: 120 s for chat, 20 s otherwise.
```

### Hooks (`src/api/hooks.ts`)

| Hook | Key | Options and behaviour |
|---|---|---|
| `useInsights()` | `["insights"]` | `retry: 1`, `refetchOnWindowFocus: false`, `staleTime: 60_000` (the list must not change while it is read) |
| `useRejectInsight()` | mutation | `onMutate`: cancel `["insights"]`, snapshot, remove the key; returns `{ previous }` as `onMutateResult`. `onError(error, key, onMutateResult)`: restore. `onSuccess`: `invalidateQueries({ queryKey: ["insights"], refetchType: "none" })`. Signatures as in TanStack Query 5.106.1 (`onMutate(variables, context)`, `onError(error, variables, onMutateResult, context)`) |
| `useMoodTrends(windowDays = 30)` | `["mood","trends",30]` | Returns `trend` too |
| `useMoodEntries(since)` | `["mood","entries",since]` | `since` = local midnight ISO |
| `useLogMood()` | mutation | `onSuccess`: invalidate `["mood"]` (trends and entries) |
| `useCrisisResources()` | `["crisis-resources"]` | No auth or consent needed; `placeholderData` from `crisisCache.read()`; on success `crisisCache.write()`; `staleTime: 3_600_000`, `retry: 2`, `refetchOnWindowFocus: false` |
| `prefetchCrisisResources(qc)` | same | Called once after the first paint (idle callback), on every screen including login, so the list is cached before anyone needs it and opening Help leaves no new trace |
| `useSendChat()` | mutation | Body `{message, history, conversation_id?}`, **no `dismissed_insights`** (corrections persist on the server) |
| `useOpener`, `useConsents`, `useGrantConsent`, `useMemory*`, `useExportData`, `useDeleteAccount` | unchanged keys | Paths from `ENDPOINTS` |

`createQueryClient()` (`src/api/queryClient.ts`) sets `retry: 1` for queries (slow networks: one quiet retry, then a clear error instead of three slow retries) and `retry: 0` for mutations.

`crisisCache` stores `{ savedAt, resources }` under `localStorage["mindmate.crisisResources.v1"]`. It is public data; no user content is ever written to storage (a test asserts the allowed key set).

## Mocks and the contract check

### Handler sets

- **Base handlers** (`src/mocks/handlers.ts`, tests): every endpoint in `ENDPOINTS`, real shapes, empty or neutral data (`/v1/insights` empty with a `policy_version`; `/v1/mood/trends` with `trend` `not_enough_evidence`; `/v1/mood/entries` empty; `/v1/crisis-resources` `{"resources": []}`; correction 200 for `<topic>:<sadness|fear_anxiety|anger>`, else 422 `unknown_insight_key`; opener `{opener: null, source: "none"}`; chat a neutral reply). No passthrough: tests never touch the network.
- **Sample handlers** (`src/mocks/sampleHandlers.ts`, sample mode): SAMPLE data from `src/mocks/fixtures.ts`. Every free-text fixture starts with `SAMPLE` (or `PLACEHOLDER` for crisis resources); fixtures exist in English and Roman Urdu and the handler picks by `localStorage["mindmate.lang"]`; state is kept in memory (corrections remove insights, new check-ins and notes appear) until reload; chat replies are scripted per scene with a 900 ms delay so the thinking state and the layout-shift check are real. Scenes (`?scene=`): `default`, `conversation`, `crisis`, `empty`, `error`, `rate-limited`, `no-consent`, `signed-out`, `dev`, `trend-falling`, `trend-flat`, `trend-not-enough`.
- **Dev handlers** (`src/mocks/devHandlers.ts`, development): everything passes through to the real backend, except chat messages equal (trimmed, lower-cased) to `/sample-insight` or `/sample-crisis`, answered with SAMPLE replies without a `conversation_id`, and corrections of `sample_`-prefixed keys, answered locally.
- `src/mocks/start.ts` picks the set: `import.meta.env.DEV` gives dev handlers; `import.meta.env.MODE === "screenshot"` gives sample handlers and a scene-based fake auth client; production evaluates both conditions to `false` at build time, so no mock code is bundled (verified by the dist check, because tree-shaking under Rolldown is not assumed).

Crisis fixtures: one resource `{ id: "PLACEHOLDER-1", name: "PLACEHOLDER: helpline name from crisis_resources", phone: "PLACEHOLDER: no number", url: "https://placeholder.invalid/", notes: "PLACEHOLDER: notes written by people go here" }`. The phone has no digit (so no call link is made), and `.invalid` is a reserved top-level domain (RFC 2606). The sample crisis `message` is "SAMPLE: the fixed crisis reply written by people appears here." It is not advice.

### Contract check: decision

Chosen: **a committed OpenAPI snapshot generated from the FastAPI app, checked on both sides, plus a tiny schema validator.** It is the cheapest option that catches real drift in every direction:

| Drift | Caught by |
|---|---|
| Backend model or route changes | `tests/test_api_contract_snapshot.py` fails until the snapshot is regenerated |
| Frontend calls a route that does not exist (today's `/v1/crisis-resources` bug) | `contract.test.ts`: every `ENDPOINTS` entry must exist in `paths` with that method |
| A mock answers with a wrong, missing or extra field | `contract.test.ts` validates every base and sample handler response and every fixture against the response schema for its status |
| The API layer sends a body the backend would not accept (for example `dismissed_insights: []`) | `contract.test.ts` validates captured request bodies against the request schemas |
| Mock data no longer matches the TypeScript types | Fixtures are object literals with `satisfies <Type>` (excess and missing properties fail `tsc -b`) |
| Export keys drift (`/v1/export` returns a plain dict) | `x-mindmate-export-keys` in the snapshot, compared with `InMemoryRepository.export_all` by pytest and with the export mock by vitest |

Rejected: generating TypeScript types with `openapi-typescript` (a new dependency and a codegen step for 16 endpoints); hand-written shape assertions in tests (they drift with the code they check); running the real backend in vitest (slow, needs Python in the frontend gate).

The validator (`src/api/contract/validate.ts`, about 150 lines, no dependency) supports the JSON Schema subset FastAPI 0.162 emits for these models: `$ref` to `#/components/schemas/*`, `type` (string or array, including `"null"`), `anyOf`, `oneOf`, `allOf`, `enum`, `const`, `properties`, `required`, `items`, `additionalProperties` (an object schema with `properties` and no `additionalProperties` is treated as closed, because Pydantic responses never contain undeclared fields), and `format` `date` and `date-time`. Each error has a JSON path and one of the kinds: missing, unexpected, type, enum, format, ref. Error responses raised with `HTTPException` (`{"detail": "<code>"}`) are checked to have a string `detail`; FastAPI's documented 422 `HTTPValidationError` is not used for them.

## Internationalisation

- **Files:** `src/i18n/locales/<lang>/<namespace>.json`, one file per screen or area (`app`, `nav`, `shell`, `common`, `auth`, `consent`, `chat`, `why`, `insight`, `patterns`, `mood`, `checkin`, `trends`, `memory`, `settings`, `help`). Each file has one top-level key equal to its namespace. `src/i18n/index.ts` merges them with `import.meta.glob("./locales/*/*.json", { eager: true, import: "default" })` and skips files whose name starts with `_`. Reasons: parallel tasks never edit the same locale file, and a reviewer reads one screen at a time. Existing keys keep their paths when they move (no component changes in the move).
- **Persistence:** `readLanguage()` on start; `setLanguage()` on every user choice; nothing else changes the language. `<html lang>` is `en` or `ur-Latn` (BCP 47 for Urdu in Latin script; `roman_ur` is not a valid tag), set before first paint by the inline script and kept in step by `useHtmlLang()`. `dir` stays `ltr` for both.
- **Counts without plural rules:** i18next plural resolution for the non-standard code `roman_ur` is not relied on; strings are written so any number reads naturally ("So far: 3.", "Questions shown: 2").
- **No user text through `t()`:** questions, snippets, notes and resource fields are rendered as React children, never passed as interpolation values. Interpolated values are only app-controlled numbers, dates, times and friendly feeling words.
- **Crisis text:** only from the backend; the locale files hold no crisis wording, no phone number and no URL.
- **Review convention:** JSON cannot hold comments, so the backend's YAML convention (a `PENDING HUMAN REVIEW` header plus an empty `reviewed_by`) is mirrored by `src/i18n/locales/roman_ur/_review.json`: `{"status": "PENDING HUMAN REVIEW", "reviewed_by": "", "list": "mindmate/docs/roman_urdu_ui_review.md"}`. Per-string status lives in `mindmate/docs/roman_urdu_ui_review.md`, a table with Key, English, Roman Urdu, Status, Reviewer, so a native speaker can review screen by screen. All Roman Urdu strings are listed, including existing ones, because none has a recorded review.
- **Guardrails:** `guardrails.test.ts` fails when any string matches the backend denylist (`mindmate/backend/tests/fixtures/condition_denylist.txt`, reused as the single source) or the Roman Urdu additions in `src/i18n/denylist.roman_ur.txt` (`bimari`, `marz`, `ilaaj`, `dawai`, `nafsiyati`, `pagal`, `diagnosis`; PENDING HUMAN REVIEW), contains a percent sign, a phone-like run of 7 or more digits, or a URL. Keys under a `rules` object (`auth.rules.*`, `consent.rules.*`, `why.rules.*`, `insight.rules.*`) may name what MindMate never does and must contain a negation ("never", "not", "doesn't", "nahi").

## Key functions with formal specifications

### `telHref(phone)`

```typescript
export function telHref(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const trimmed = phone.trim();
  const plus = trimmed.startsWith("+") ? "+" : "";
  const digits = trimmed.replace(/\D/g, "");
  return digits.length > 0 ? `tel:${plus}${digits}` : null;
}
```

- Preconditions: none (any string or null).
- Postconditions: returns `null` when the input has no digit; otherwise `tel:` followed by an optional leading `+` and only digits, in input order. The displayed phone text is always the original string; only the `href` is normalised. No side effects.

### `safeWebUrl(url)`

```typescript
export function safeWebUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : null;
  } catch {
    return null;
  }
}
```

- Postconditions: non-null only for absolute `http` or `https` URLs; `javascript:`, `data:`, relative and unparsable values give `null` and are rendered as plain text.

### `explainReply(reply)`

```typescript
const STRATEGIES = new Set(["reflect", "support", "clarify"]);
const ACTS = new Set(["discuss", "reflect", "summarize", "ask_one_question", "offer_guidance", "challenge_gently", "clarify"]);
const FEELINGS = new Set(["joy", "sadness", "fear_anxiety", "anger", "neutral"]);

export function explainReply(reply: ChatReply): ExplanationLine[] {
  if (reply.is_crisis) return [];
  const lines: ExplanationLine[] = [];
  if (reply.used_fallback) {
    lines.push({ key: "why.fallback" });
  } else {
    if (STRATEGIES.has(reply.strategy)) lines.push({ key: `why.strategy.${reply.strategy}` });
    if (reply.dialogue_act && ACTS.has(reply.dialogue_act)) lines.push({ key: `why.act.${reply.dialogue_act}` });
    if ((reply.strategy === "reflect" || reply.strategy === "support") && reply.emotion && FEELINGS.has(reply.emotion)) {
      lines.push({ key: "why.feeling", params: { feelingKey: `why.feelings.${reply.emotion}` } });
    }
  }
  lines.push({ key: "why.rules.footer" });
  return lines;
}
```

- Preconditions: `reply` is a parsed `ChatReply`.
- Postconditions: `[]` for crisis replies; otherwise the last line is the footer; at most one line per field; no line uses `confidence` or `nuances`; unknown values produce no line; with `used_fallback` the only lines are the fallback line and the footer. Pure.
- Loop invariants: none (no loops).

### `trendCopy(trend)`

```typescript
export function trendCopy(trend: TrendResult | null | undefined) {
  if (!trend) return null;
  const days = trend.window_days ?? 30;
  if (trend.policy_version === "unavailable") return { key: "unavailable" as const, params: {} };
  if (trend.label === "rising") return { key: "rising" as const, params: { n: trend.n } };
  if (trend.label === "falling") return { key: "falling" as const, params: { n: trend.n } };
  if (trend.min_n == null) return { key: "notEnoughNoMin" as const, params: { n: trend.n } };
  return trend.n < trend.min_n
    ? { key: "notEnough" as const, params: { n: trend.n, min: trend.min_n, days } }
    : { key: "flat" as const, params: { n: trend.n } };
}
export const formatP = (p: number) => (p < 0.001 ? "<0.001" : p.toFixed(3));
```

- Postconditions: exactly one key per input; "unavailable" wins over any label; `notEnough` only when `n < min_n`; `flat` covers `not_enough_evidence` with enough days (the test found no clear direction); no number from the policy is hard-coded except the 30-day display fallback for older backends.

### `toCardData(detail, policyVersion)` and `chatInsightToCardData(insight)`

- Postconditions: `null` when `question.trim()` is empty or no evidence entry has non-empty text; otherwise evidence keeps order and text exactly (only entries with empty text are dropped); `stats` exists only for `InsightDetail` and only when `policyVersion` is not `"unavailable"`; the question string is unchanged.

### `chatReducer(state, action)` (selected transitions)

| Action | Precondition | Postcondition |
|---|---|---|
| `sent` | `!state.sending`, cooldown over, `turn.text` non-empty and at most 4,000 characters | turn appended, `draft = ""`, `sending = true`, `failure = null`, `openerText` frozen on the first send |
| `replied` | `state.sending` | turn appended, `sending = false`, `slow = false`, `conversationId` set if the reply has one |
| `failed` | `state.sending` | the last user turn removed and its text put back in `draft` (unless the user typed meanwhile, which `readOnly` prevents), `sending = false`, `failure` set |
| `cooldownOver` | `failure.kind = "rate_limited"` | `failure = null` |
| `correction` | any | `corrections[key] = status`; on `"failed"` the cards for that key render again with the error |
| `reset` | any | initial state (sign-out, account deletion) |

Invariant: `turns` never contains two consecutive user turns caused by a retry; a retry is a new `sent` of the restored draft.

### `useRejectInsight` (optimistic removal)

- Preconditions: `key` matches the insight being shown.
- Postconditions: immediately after `mutate(key)` the cached list has no item with `key`; on success the cache stays without it and is marked stale without a refetch; on error the cache equals the snapshot taken before the mutation and the error is exposed; one network request per call.

### `validate(schema, value, doc)`

- Preconditions: `schema` comes from `doc` (an OpenAPI 3.1 document produced by the snapshot tool).
- Postconditions: returns `[]` exactly when `value` satisfies the supported keywords; otherwise one error per violation with a JSON path; an unresolvable `$ref` is an error, never a pass; unsupported keywords are ignored and listed in the validator's header comment.
- Loop invariants: when iterating object properties and array items, errors already collected are never removed; every reported path is a prefix-extension of the parent path.

### `resolveTheme(pref, prefersDark)` and `htmlLangFor(lang)`

- `resolveTheme`: `"dawn"` for `"dawn"`, `"dusk"` for `"dusk"`, and for `"system"` `"dusk"` exactly when `prefersDark`. Unknown stored values read as `"system"`.
- `htmlLangFor`: `"en"` → `"en"`, `"roman_ur"` → `"ur-Latn"`. The inline script in `index.html` implements the same two functions; a test checks it uses the same storage keys and values.

### `load_active_resources(repo)` (Python)

- Postconditions: returns rows with exactly `CRISIS_COLUMNS`, active only, in table order; a fresh cache hit makes no repository call; a failed read with a cached copy younger than `STALE_SECONDS` returns that copy; otherwise `None`; never raises; logs only the exception class name.

### `runHarness(deps)` (screenshot harness)

- Preconditions: `PLAYWRIGHT_BROWSERS_PATH` is set and is not on drive C:, else the harness exits 2 before building.
- Postconditions: the preview server and the browser are closed on every path (success, a failed check, an exception, SIGINT, the 15-minute overall timeout); the exit code is 0 only when every capture succeeded and every check passed; `report.json` lists each capture and each failed check.

## Example usage

```tsx
// Patterns screen: shared card, optimistic correction, confirmation kept in the card's place.
// The hook removes the insight from the cache at once, so the screen remembers which card
// preceded it and renders the confirmation there; on error the cache rollback brings the card back.
const { data } = useInsights();
const reject = useRejectInsight();
const [removed, setRemoved] = useState<{ key: string; after: string | null } | null>(null);
const confirmRef = useRef<HTMLParagraphElement>(null);
const cards = (data?.insights ?? [])
  .map((d) => toCardData(d, data!.policy_version))
  .filter((c): c is InsightCardData => c !== null);

const onReject = (key: string) => {
  if (reject.isPending) return;                       // one correction at a time
  const i = cards.findIndex((c) => c.key === key);
  setRemoved({ key, after: i > 0 ? cards[i - 1].key : null });
  reject.mutate(key, { onError: () => setRemoved(null) });
};
useEffect(() => { if (removed) confirmRef.current?.focus(); }, [removed]);

const confirmation = removed && (
  <p tabIndex={-1} ref={confirmRef} role="status">{t("insight.removed")}</p>
);
return (
  <>
    {removed?.after === null && confirmation}
    {cards.map((c) => (
      <Fragment key={c.key}>
        <InsightCard
          insight={c}
          headingLevel={2}
          status={reject.isPending ? "saving" : reject.variables === c.key && reject.isError ? "failed" : "idle"}
          onReject={onReject}
        />
        {removed?.after === c.key && confirmation}
      </Fragment>
    ))}
  </>
);
```

```tsx
// Crisis reply in Talk: structured resources, no text parsing
function CrisisReply({ reply }: { reply: ChatReply }) {
  const { t } = useTranslation();
  const message = reply.crisis?.message ?? reply.reply;
  return (
    <Card as="article" tone="crisis" aria-label={t("chat.crisisLabel")}>
      <p className="whitespace-pre-wrap">{message}</p>
      {reply.crisis?.resources.map((r) => <ResourceCard key={r.id} resource={r} tone="crisis" headingLevel={3} />)}
      <Link to="/help">{t("chat.openHelp")}</Link>
    </Card>
  );
}
```

```python
# Crisis path test without authoring crisis content: a nonsense token as the only lexicon entry
monkeypatch.setattr("app.safety.detector.load_crisis_lexicon",
                    lambda: ([CrisisLexiconEntry(phrase=normalize("zz-test-crisis-token"), language="en", severity="high")], "test-lexicon"))
repo.seed_crisis_resources([{"id": "test-1", "name": "TEST RESOURCE", "phone": "+0 000 000",
                             "url": "https://example.invalid/", "notes": None, "country_code": None,
                             "language": None, "is_active": True, "created_at": NOW}])
body = client.post("/v1/chat", json={"message": "zz-test-crisis-token"}).json()
assert prompts == []                                   # the LLM was never called
assert body["crisis"]["resources"][0]["name"] == "TEST RESOURCE"
assert body["reply"] == build_fixed_response([CrisisResource(...)], "en")  # unchanged for old clients
```

```powershell
# Screenshot harness (one command; it starts and always stops vite preview)
$env:TEMP='D:\mm-dev\tmp'; $env:TMP='D:\mm-dev\tmp'; $env:npm_config_cache='D:\mm-dev\npm-cache'; $env:PLAYWRIGHT_BROWSERS_PATH='D:\mm-dev\ms-playwright'
node scripts\screenshots.mjs --only talk,patterns --quick --out task-6.3 > D:\mm-dev\tmp\screens.log 2>&1; Get-Content D:\mm-dev\tmp\screens.log -Tail 30
```

## Accessibility (WCAG 2.2 AA)

| Area | How it is met | How it is checked |
|---|---|---|
| Landmarks and headings | banner, `nav aria-label="Main"`, `main#main`; one `h1` per screen; `h2` for sections and Patterns cards | `src/a11y/a11y.test.tsx` per screen (role queries) |
| Skip link and route focus | Skip link first; on navigation focus moves to the `h1` and `document.title` updates; main scroll resets | a11y test |
| Focus visible | `:focus-visible` 2px `focus` outline with 2px offset; inside the crisis container `on-crisis` | Contrast pairs; screenshots |
| Focus after removal | Patterns: to the confirmation line; Memory: next item, else previous, else add field; chat: first confirmation; dialog: back to the trigger | Screen tests |
| Live regions | Chat log polite; thinking status outside the log; Patterns count and confirmations polite; Check-in saved status; offline notice | Screen tests |
| Keyboard | Native buttons, links, radios and textareas; Escape closes the dialog; arrow keys in radio groups | Screen tests with role queries |
| Colour independence | Mood shapes and labels; selected states add a border and a check; errors add an icon and words; trend direction in words | Screenshots, tests on text |
| Reduced motion | `MotionConfig reducedMotion="user"`, opacity-only presets, CSS keyframes off, instant scroll | Motion tests (mocked `useReducedMotion`), harness runs with `reducedMotion: "reduce"` |
| Text resize 200% and reflow at 320px | rem sizes, wrapping labels, no fixed heights on text | Harness captures `text-200` and `reflow-320`; fails on horizontal overflow |
| Target size | 44×44 for controls; nothing below 24×24 | Harness measures bounding boxes in Chromium; fails below 24, reports below 44 |
| Contrast | Token pairs and rendered-text scan | `tokens.test.ts` and harness |
| Names and labels | Every control has a visible label or text; icon-only buttons have text labels; `lang="ur-Latn"` set for Roman Urdu | a11y test, i18n tests |

No accessibility-testing dependency is added; tests use Testing Library role queries.

## Performance plan and budget

- **Measured before:** one JS chunk of 708,724 B and CSS of 14,166 B (current `dist/`, Vite's warning reports 708.72 kB). Task 1.1 rebuilds and records the exact numbers in decision record 0007 before any change.
- **Route-level code splitting:** every screen behind `React.lazy` from `src/shell/routes.tsx`; the login and consent screens stay in the entry chunk because they are the first screens.
- **Lazy chart:** `MoodChart` is its own dynamic import inside Trends, so Recharts downloads only when there are points to draw; the trend sentence renders first.
- **Motion:** `LazyMotion` + `domAnimation` + `m` instead of the full `motion` component.
- **Fonts:** four Latin woff2 files, 70,692 B total, `font-display: swap`; the harness records font requests.
- **Budget (`perf-budget.json`), set from the after-measurement:** entry chunk plus its static imports (from `.vite/manifest.json`) within the measured gzip size + 10% (target at most 130 kB gzip); every lazy chunk within its measured size + 10%; no chunk above Vite's 500 kB warning limit; fonts at most 4 files and 75 kB. `scripts/check-budget.mjs` fails when a limit is passed. If route and chart splitting leave the entry above 130 kB gzip, `supabase-js` is also loaded with a dynamic import in the auth module (it is unused in dev and sample modes), and the result is recorded.
- **No layout shift on new messages:** the thinking row occupies the reply's slot; messages enter with transform and opacity only; the log only scrolls when the user is at the bottom. The harness measures CLS during the scripted conversation and fails above 0.02.
- **Slow networks:** one quiet retry per query, 20 s request timeout, 120 s for chat with the "still thinking" note at 12 s, crisis resources prefetched and cached.

## Screenshot harness

- **Dependency:** `playwright` 1.66.1 (devDependency, Apache-2.0, Node >= 20). Reason: render each screen to PNG so the visual design can be reviewed and fixed without the owner running the app. Browser: `node_modules\.bin\playwright.cmd install --only-shell chromium` with `PLAYWRIGHT_BROWSERS_PATH=D:\mm-dev\ms-playwright` (headless shell only; Playwright's docs describe `--only-shell` for headless-only runs). Never under C:.
- **Command:** `node scripts\screenshots.mjs` from `mindmate/frontend`. Options: `--only <names>`, `--quick` (phone, Dawn, English only), `--out <folder>` (default `latest`), `--states` (include state captures), `--a11y` (include `text-200` and `reflow-320`).
- **Build and serve:** `build({ mode: "screenshot", build: { outDir: D:\mm-dev\tmp\screens-build-<pid> } })`, then `preview({ host: "127.0.0.1", port: 0 or a free port })`. Unique directories and free ports make parallel runs by different agents safe.
- **Matrix:** 10 main screens (login, consent, talk conversation, talk crisis, check-in, patterns, trends, memory, settings, help) × phone 390×844 (device scale 2, touch, coarse pointer) and desktop 1280×800 × Dawn and Dusk × English and Roman Urdu = 80 PNGs. With `--states`: about 19 states (talk empty, talk with "Why this reply?" open, talk error, rate-limited, offline, dev notice, consent declined, patterns empty, "How was this worked out?" open, patterns corrected, trends falling, flat, not enough, trends disclosure, check-in saved, memory empty, settings delete dialog, help empty with the developer notice) × phone × both themes, English. With `--a11y`: 8 more.
- **Each capture:** fresh context (`colorScheme`, `reducedMotion: "reduce"`, `localStorage` seeds for theme and language), navigate to `/<route>?scene=<scene>`, run scripted actions (type and send, expand a disclosure, choose a mood), wait for `document.fonts.ready` and the screen's ready marker, run the in-page checks (contrast, targets, horizontal overflow, CLS for the conversation, console and page errors, font requests), then `fullPage` PNG.
- **Output:** `D:\mm-dev\screens\<out>\<screen>[-<state>]__<lang>-<theme>-<viewport>.png`, `report.json`, and `index.html` (a contact sheet).
- **Cleanup guarantee:** `try`/`finally` closes the browser and `previewServer.close()`; SIGINT and a 15-minute timeout trigger the same cleanup; unit tests inject fakes and assert `close()` runs on every path.
- **Review loop:** after each UI task the implementer runs the harness for the affected screens, opens the PNGs as images, compares them with this design and fixes what looks wrong before closing the task. At the end a curated set of 8 PNGs is copied to `mindmate/docs/defense/screens/` for the thesis.
- **Manual check:** `mindmate/docs/frontend_manual_check.md` gives the owner the exact PowerShell to run the backend (`APP_ENV=development`, `AUTH_MODE=dev-anonymous`, `python -m uvicorn app.main:app --port 8000`) and the frontend dev server with blank Supabase variables, the URL, what to check on each screen, the two sample triggers, the sample mode (`vite --mode screenshot`) and the release blockers. Agents never start the dev server.

## Problems found and fixes

| # | Problem (verified in the code) | Fix |
|---|---|---|
| P1 | The real app never shows helplines: `app/api/chat.py` calls `respond()` without `crisis_resources`; there is no `GET /v1/crisis-resources` route (only an MSW mock); RLS allows only `authenticated` reads | Repository method, public route with an anon policy and 503 on failure, chat passes resources and returns structured `crisis`; Help now screen and crisis container render them |
| P2 | Phase C is invisible: no insights screen, chat ignores `insights` and `is_crisis`, `MoodTrends` lacks `trend`, `useSendChat` sends `dismissed_insights: []` | Patterns screen, shared insight card, chat cards, trend summary; `dismissed_insights` no longer sent. The chat `Insight` type does match `InsightOut`; it is renamed `ChatInsight` and `InsightDetail` is added for `InsightDetailOut` |
| P3 | One 708 kB JS chunk (Vite warns above 500 kB) | Route splitting, lazy chart, LazyMotion, measured budget with a check script |
| P4 | Mood buttons show only 1 to 5; decision 0006 lists how users read them as UNVERIFIED | Labelled five-point scale with shapes, legend and description |
| P5 | MSW 3 renamed `onUnhandledRequest` to `onUnhandledFrame` (typings in `msw/lib/_chunks/shared-options.d.ts`); five test files still pass `onUnhandledRequest: "error"`, which is ignored, so unhandled requests only warn | Shared `src/test/msw.ts` with `onUnhandledFrame: "error"`; base handlers never pass through |
| P6 | `tsconfig.app.json` excludes test files, so `tsc -b` never type-checks tests (which is how P5 slipped through) | `tsconfig.test.json` referenced from `tsconfig.json`; `@types/node` pinned |
| P7 | `ExportBundle` type and mock lack `evidence_items` and `insight_corrections`, which both repositories export; `handlers.test.ts` asserts the wrong key set | Type, mock and test fixed; export keys in the contract snapshot |
| P8 | `<html lang="roman_ur">` is not a valid BCP 47 tag | `ur-Latn` |
| P9 | The language resets to English on every reload (`lng: "en"`), an automatic switch the product rules forbid | Saved choice restored before first paint |
| P10 | `LanguageSwitcher` styles both buttons the same; the current language is visible only through `aria-pressed` | Radio group with a visible selected state; header toggle shows the other language |
| P11 | Chat turns live in `ChatScreen` state, so leaving Talk loses the conversation and the next message starts a new server conversation | `ChatSessionProvider` above the routes (memory only) |
| P12 | Mood note limited to 500 characters (API allows 1,000), and a tap logs immediately, so a note can only be added before choosing | Select, optional note up to 1,000, then Save |
| P13 | Memory copy ("Add something for MindMate to remember") implies replies use the list; no backend code reads `memory_items` outside the memory routes | Honest copy; wiring memory into replies is an open choice |
| P14 | `public/mockServiceWorker.js` is copied into production `dist/` | `build.copyPublicDir: false` in production mode; favicon moved to `src/brand` and linked from `index.html`; dist check asserts the worker is absent |
| P15 | In development MSW mocks every endpoint except chat, statelessly, so the owner's manual check never exercises the real backend and an added memory item vanishes on refetch | Dev handlers pass everything through except two sample triggers |
| P16 | Enter always sends, so phone users cannot type a newline | Enter sends only on fine pointers |
| P17 | After a 429 "Try again" works at once, inviting repeated 429s | Send disabled until `Retry-After` passes |
| P18 | No request timeout, no offline handling; a `fetch` rejection is not an `ApiError` | `NetworkError`, `TimeoutError`, timeouts, offline notice and per-screen offline states |
| P19 | `Content-Type: application/json` is sent on GET and DELETE without a body (forces a CORS preflight on unauthenticated requests) | Header only with a body |
| P20 | Chart colour hard-coded (`#5F7F96`); Tailwind's default palette is available to components | Tokens only, default palette reset, scan test for hex and `rgb(` in components |
| P21 | No skip link, no focus or title change on navigation, screen titles are `h2` with no `h1` | Skip link, `useRouteFocus`, `useScreenTitle`, one `h1` per screen |
| P22 | Chat height `calc(100dvh-9rem)` is tied to the header height and breaks with the developer banner and the keyboard | Flex frame with `h-dvh`, `interactive-widget=resizes-content`, nav hidden while typing on short viewports |
| P23 | The chart shows 7 days while the trend covers the policy's 30-day window, and the frontend cannot know the minimum days | Chart window 30 days; `trend` adds `min_n`, `alpha`, `window_days` |
| P24 | No way to list today's check-ins | `GET /v1/mood/entries?since=` |
| P25 | No consent withdrawal route (only grant and list) | Not offered in the UI; Settings explains deletion; a withdrawal route is an open choice |
| P26 | The fixed crisis prefix in `app/safety/detector.py` has no recorded human review | Release blocker in the manual check doc and decision record; the text is not changed |
| P27 | `opener_seeds.yaml` has no Roman Urdu seeds, so Roman Urdu users always see the empty state | Designed empty state; owner-written seeds listed as a content gap |
| P28 | Dashboard lines read "(1 entries)" | Table with a Check-ins column |
| P29 | Export file name uses the UTC date, so a late-night export in Pakistan is dated the previous day | Local date |
| P30 | `tsconfig.app.json` declares the `@/*` path alias but Vite does not resolve it (Vite needs `resolve.tsconfigPaths`); nothing uses it | Alias removed; relative imports |
| P31 | The delete dialog traps Tab but leaves the page behind it reachable by screen-reader browse mode and scrollable | `Dialog` sets `inert` on siblings and locks scroll |
| P32 | The thinking status (`role="status"`) sits inside the `role="log"` region, so it can be announced twice | Thinking row outside the log |
| P33 | `tests/test_phase_c_migration.py` asserts the Phase C migration is the last file | Assertion changed to ordering against the provenance migration |
| P34 | The test shim in `tests/conftest.py` has no `anon` role | Shim creates `anon` and its grants |
| P35 | Consent copy does not say that conversation text goes to an outside AI service, or what is masked | "How replies are written" layer, accurate to `app/llm/pii.py` (emails, phone numbers, links masked; names not) |

Traceability to `requirements.md`: P1 → R12, R13, R20, R27; P2 → R9, R16, R17, R19, R22; P3 → R30; P4 → R21; P5 → R10.2; P6 → R31.2; P7 → R8.8, R11.8; P8 → R7.4; P9 → R7.1 to R7.3; P10 → R7.5, R7.6; P11 → R18.18; P12 → R21.4 to R21.7; P13 → R25.1; P14 → R10.9, R30.7; P15 → R10.7; P16 → R18.12, R18.13; P17 → R18.9; P18 → R8.4, R8.5; P19 → R8.3; P20 → R1.2, R1.5; P21 → R6.2, R6.8, R29.1; P22 → R6.12; P23 → R14.4, R22.11; P24 → R14.1 to R14.3, R21.8; P25 → R26.4; P26 → R31.9; P27 → R18.5; P28 → R22.10; P29 → R26.3; P30 → R31.12; P31 → R5.3, R5.4; P32 → R18.6; P33 → R12.11; P34 → R12.9; P35 → R24.3.

## Error handling

| Scenario | Condition | Response | Recovery |
|---|---|---|---|
| Chat network error or timeout | `NetworkError`, `TimeoutError` or 5xx | Turn removed, draft restored, clay notice | "Send again" or edit and send |
| Chat rate limit | 429 | Same, with the wait time | Send enabled after `Retry-After` (10 s default), polite "You can send again now." |
| Consent required | 403 `consent_required` on any call | Global handler empties the consent cache | Consent screen; after agreeing the user returns to the app |
| Session expired | 401 | Sign out | Login |
| Insight correction fails | any error | Card restored with "That didn't save." | Button works again |
| Crisis resources unavailable | 503 or network | Cached list with its date, else the specific error | Try again; the cache refreshes on the next success |
| Crisis read fails inside chat | repository error | Chat still answers; `crisis.resources` empty; "Open Help now" still shown | Help screen loads its own copy |
| Patterns or trend policy missing | `policy_version = "unavailable"` | Specific "can't be worked out right now" text, no statistics | None needed; shows again when the policy loads |
| Offline | `navigator.onLine` false | Shell notice; Send and Save disabled with a reason; queries show their offline text | Automatic when back online |
| Lazy chunk fails to load | dynamic import rejects | Route error boundary: "This screen didn't load." and Try again (reloads the chunk) | Reload |
| Export fails | any error | "We couldn't export your data." | Try again |
| Delete account fails | 502 or 503 | Existing specific messages; still signed in | Try later |
| Harness check fails | contrast, targets, overflow, CLS, console error | Exit 1 with the list in `report.json` | Fix and rerun the affected screens |

## Testing strategy

All tests are example-based: vitest + Testing Library (role queries) + MSW for the frontend, pytest for the backend. No property-based library is added (no fast-check).

**No Correctness Properties section.** This spec is UI wiring, rendering, copy, layout and a small set of routes. Its pure functions (`telHref`, `safeWebUrl`, `explainReply`, `trendCopy`, `toCardData`, `validate`, `resolveTheme`) have small, enumerable input classes, so example tables cover every branch; the visual and accessibility qualities are checked in a real browser by the harness. Property tests would add a dependency without finding a different class of bug.

| Layer | What is tested | Where |
|---|---|---|
| Tokens and theme | Contrast pairs, token presence in both themes, no hard-coded colours, theme resolution, pre-paint script keys | `src/theme/*.test.ts` |
| Primitives and marks | Disclosure roles and states, dialog inertness and focus return, field errors and counters, distinct mood shapes | `src/ui/ui.test.tsx`, `src/brand/brand.test.tsx` |
| API layer | Paths, encoding, headers, timeouts, error classes, hooks (optimistic rollback, cache, no `dismissed_insights`) | `src/api/*.test.ts(x)` |
| Contract | Endpoint existence, response and request validation, fixtures, export keys, validator failure kinds | `src/api/contract/*.test.ts`, `backend/tests/test_api_contract_snapshot.py` |
| Screens | Each screen's states and copy, focus management, live regions | per-screen test files |
| i18n | Key and placeholder parity, empty strings, guardrails, review list sync | `src/i18n/*.test.ts` |
| Accessibility | Landmarks, headings, skip link, route focus, names | `src/a11y/a11y.test.tsx` and harness checks |
| Backend | Repository, anon policy against pgserver, public route, cache and stale copy, chat crisis path (LLM never called), structured payload, mood entries, trend limits, fake-contact scan | `backend/tests/test_crisis_*.py`, `test_chat_crisis_path.py`, `test_mood_entries_api.py`, `test_mood_trend_api.py`, `test_no_invented_contacts.py` |
| Build | No SAMPLE or PLACEHOLDER strings and no worker file in production `dist`, licence file, budget | `scripts/check-dist.mjs`, `scripts/check-budget.mjs` and their unit tests |
| Visual | Every screen and state in both themes and languages, reviewed as images | `scripts/screenshots.mjs` |

Fake contact data rule: tests and fixtures use phone values with no digit (`PLACEHOLDER: no number`) wherever possible; where a digit is needed to test `tel:` links, the value is `+0 000 000` (the `+0` prefix is not used for country codes); URLs use the reserved `.invalid` top-level domain. `test_no_invented_contacts.py` and `src/help/noInventedContacts.test.ts` scan code, tests, fixtures and locale files and fail on anything else.

## Security and privacy

- **Public crisis route:** read-only, active rows only, whitelisted columns, `anon` role, no service-role key, cached, no user data.
- **Links from the table:** only `http` and `https` become links (no `javascript:`); `tel:` hrefs contain only digits and a leading `+`; everything is rendered as text by React (no `dangerouslySetInnerHTML`; a scan test enforces it).
- **Storage:** only `mindmate.theme`, `mindmate.lang` and `mindmate.crisisResources.v1` are written; chat text, notes and evidence never touch storage (test). The chat session is cleared on sign-out and account deletion.
- **Mock and sample code** never ships: production builds contain no MSW worker file and no SAMPLE or PLACEHOLDER strings (dist check).
- **Harness** binds to 127.0.0.1 and writes only to D:.
- **Inline theme script:** if a Content Security Policy is added later, its hash must be allowed (`script-src 'sha256-…'`); noted in the decision record.
- **Discretion:** tab titles are the neutral screen names; the crisis container and Help now use calm colours and neutral labels; no notifications or sounds.
- **Secrets:** unchanged; only `VITE_*` publishable values reach the browser.

## Dependencies

New (exact pins, one-line reasons; recorded in `mindmate/docs/decisions/0007-frontend-experience.md`):

| Package | Version | Kind | Licence | Reason |
|---|---|---|---|---|
| `@fontsource/literata` | 6.0.2 | dependency | OFL-1.1 | Self-hosted serif for MindMate's voice and headings (no font CDN) |
| `@fontsource/atkinson-hyperlegible-next` | 6.0.0 | dependency | OFL-1.1 | Self-hosted sans designed for legibility, for UI and the user's words |
| `lucide-react` | 1.96.0 | dependency | ISC | One consistent, tree-shakable line icon set |
| `playwright` | 1.66.1 | devDependency | Apache-2.0 | Render each screen to PNG for visual review without the owner running the app |
| `@types/node` | 26.6.6 | devDependency | MIT | Type-check test files that use Node APIs once tests are in `tsc -b` (already in the lockfile as a transitive package) |

Versions and licences were read from the npm registry with `npm view` on the build machine. Existing packages used without change: React 19.1.1, Vite 8.3.7 (Rolldown 1.2.19), Tailwind 4.3.4, framer-motion 14.9.1, Recharts 3.10.1, TanStack Query 5.106.1, react-i18next 17.1.13, i18next 26.7.2, react-router-dom 7.18.5, supabase-js 2.121.0, MSW 3.0.3, vitest 5.1.0, jsdom 31.0.0. Backend: no new Python dependency.

## Copy deck

English is final; Roman Urdu is PENDING HUMAN REVIEW. Roman Urdu follows how students write: respectful "aap", common English words kept (check-in, mood, save, online, settings), MindMate's own verbs masculine as in the backend templates, and no gendered verb for the user where it can be avoided ("Main raazi hoon"). Keys are listed by namespace; `{{x}}` are app-controlled values.

### Shell, navigation, common

| Key | English | Roman Urdu |
|---|---|---|
| `shell.skip` | Skip to content | Content par jayein |
| `shell.helpNow` | Help now | Abhi madad |
| `shell.settings` | Settings | Settings |
| `shell.navLabel` | Main | Main menu |
| `shell.switchTo` | Roman Urdu | English |
| `shell.devNotice` | Developer mode: no sign-in, test data only. Not for real use. | Developer mode: sign-in nahi, sirf test data. Asal istemal ke liye nahi. |
| `shell.offline` | You're offline. Some things won't load until you're back online. | Aap offline hain. Kuch cheezein online aane tak load nahi hongi. |
| `shell.backOnline` | You're back online. | Aap wapas online hain. |
| `shell.opening` | Opening MindMate… | MindMate khul raha hai… |
| `shell.routeLoading` | Loading… | Load ho raha hai… |
| `shell.routeFailed` | This screen didn't load. | Ye screen load nahi hui. |
| `nav.talk` / `nav.checkin` / `nav.patterns` / `nav.trends` / `nav.memory` / `nav.settings` | Talk / Check-in / Patterns / Trends / Memory / Settings | Baat / Check-in / Patterns / Trends / Yaadein / Settings |
| `common.retry` | Try again | Dobara koshish karein |
| `common.cancel` | Cancel | Cancel |
| `common.today` | Today | Aaj |
| `common.charCount` | {{used}} of {{max}} characters | {{max}} mein se {{used}} huroof |

### Login (`auth`)

| Key | English | Roman Urdu |
|---|---|---|
| `auth.heading` | A quiet place to think things through | Sukoon se sochne ki aik jagah |
| `auth.whatItIs` | MindMate is a companion for reflecting on your day: it listens, and it asks before it assumes. | MindMate aap ke din par sochne mein saath deta hai: ye sunta hai, aur andaza lagane se pehle poochta hai. |
| `auth.rules.notClinical` | It is not a doctor or counsellor, and it never diagnoses. | Ye doctor ya counsellor nahi hai, aur kabhi diagnosis nahi karta. |
| `auth.signInTitle` / `auth.signUpTitle` | Sign in / Create your account | Sign in karein / Apna account banayein |
| `auth.email` / `auth.password` | Email / Password | Email / Password |
| `auth.passwordHint` | At least 8 characters. | Kam az kam 8 huroof. |
| `auth.signIn` / `auth.signingIn` | Sign in / Signing in… | Sign in / Sign in ho raha hai… |
| `auth.createAccount` / `auth.creating` | Create account / Creating your account… | Account banayein / Account ban raha hai… |
| `auth.switchToSignUp` | New here? Create an account | Naye hain? Account banayein |
| `auth.switchToSignIn` | Already have an account? Sign in | Pehle se account hai? Sign in karein |
| `auth.errorSignIn` | We couldn't sign you in. Check your email and password, then try again. | Sign in nahi ho saka. Apna email aur password check karke dobara koshish karein. |
| `auth.errorSignUp` | We couldn't create the account. Check your details, then try again. | Account nahi ban saka. Apni tafseelat check karke dobara koshish karein. |
| `auth.confirmEmail` | Account created. If your email needs confirming, check your inbox, then sign in. | Account ban gaya. Agar email confirm karni ho to inbox dekhein, phir sign in karein. |
| `auth.privacy` | Only your account can read what you write here. You can download or delete everything at any time. | Jo aap yahan likhte hain, wo sirf aap ka account parh sakta hai. Aap jab chahein sab kuch download ya delete kar sakte hain. |
| `auth.signOut` | Sign out | Sign out |

### Consent (`consent`)

| Key | English | Roman Urdu |
|---|---|---|
| `consent.title` | Before we begin | Shuru karne se pehle |
| `consent.lead` | Here is what MindMate saves, why, and what it will never do. Take your time. | MindMate kya save karta hai, kyun, aur kya kabhi nahi karega, sab yahan likha hai. Aaram se parhein. |
| `consent.rules.title` | What MindMate never does | MindMate kya kabhi nahi karta |
| `consent.rules.noDiagnosis` | It never diagnoses you or puts a label on you. | Ye kabhi diagnosis nahi karta, na aap par koi label lagata hai. |
| `consent.rules.noMedication` | It never gives medication or treatment advice. | Ye kabhi dawai ya treatment ka mashwara nahi deta. |
| `consent.rules.noCause` | It never claims a cause you didn't mention yourself. | Ye kabhi koi aisi wajah nahi batata jo aap ne khud na kahi ho. |
| `consent.rules.asks` | When it notices something, it asks you, and it accepts it when you say that's not right. | Jab ye kuch notice karta hai to aap se poochta hai, aur aap "ye theek nahi" kahein to maan leta hai. |
| `consent.storedTitle` | What is saved | Kya save hota hai |
| `consent.stored.messages` | Your messages and MindMate's replies, so a conversation can continue and your own words can be shown back to you. | Aap ke messages aur MindMate ke jawab, taake baat aage chal sake aur aap ke apne alfaaz aap ko dikhaye ja sakein. |
| `consent.stored.moods` | Your check-ins (a score from 1 to 5 and any note), to show your trends. | Aap ke check-ins (1 se 5 tak score aur koi note), taake trends dikhaye ja sakein. |
| `consent.stored.evidence` | Short notes about each message: which everyday topics came up and which feelings were detected. Never the message text. | Har message ke baare mein chhote notes: kaun se aam topics aaye aur kaun se jazbaat nazar aaye. Message ka text in mein kabhi nahi hota. |
| `consent.stored.traces` | A record of how each reply was chosen (the rule and version numbers), so any reply can be explained and checked. No message text. | Har jawab kaise chuna gaya, us ka record (rule aur version numbers), taake har jawab samjhaya aur check kiya ja sake. Is mein message ka text nahi hota. |
| `consent.stored.memory` | Anything you ask MindMate to keep. You can edit or delete it. | Jo kuch aap MindMate ke paas rakhwayein. Aap use badal ya delete kar sakte hain. |
| `consent.stored.choice` | This choice and its date. | Aap ka ye faisla aur us ki tareekh. |
| `consent.aiTitle` | How replies are written | Jawab kaise likhe jaate hain |
| `consent.ai` | To write a reply, MindMate sends your recent conversation to an AI service, with emails, phone numbers and links masked. Names are not masked, so you may want to leave out full names. The services are asked not to keep it or train on it. | Jawab likhne ke liye MindMate aap ki haal ki guftagu aik AI service ko bhejta hai, emails, phone numbers aur links chhupa kar. Naam nahi chhupaye jaate, is liye poore naam na likhna behtar hai. In services se kaha jata hai ke wo ise na rakhein aur na is se training karein. |
| `consent.aiCrisis` | If a message shows you may need urgent help, MindMate answers with a fixed, pre-written message, and nothing is sent to the AI. | Agar kisi message se lage ke aap ko fori madad chahiye, to MindMate pehle se likha hua aik muqarrar jawab deta hai, aur AI ko kuch nahi bheja jata. |
| `consent.whoTitle` | Who can see it | Kaun dekh sakta hai |
| `consent.who` | Only your account can read your data in MindMate. The database blocks every other account (this is called row level security). The project team can reach the database to keep it running. | MindMate mein aap ka data sirf aap ka account parh sakta hai. Database har doosre account ko rokta hai (ise row level security kehte hain). Project team database tak pohanch sakti hai taake ise chalaya ja sake. |
| `consent.controlTitle` | You stay in control | Faisla aap ke haath mein |
| `consent.control` | In Settings you can download all your data as a file, or delete your account and everything in it. | Settings mein aap apna sara data file ki soorat mein download kar sakte hain, ya apna account aur us ka sab kuch delete kar sakte hain. |
| `consent.agree` / `consent.notNow` | I agree / Not now | Main raazi hoon / Abhi nahi |
| `consent.saving` | Saving your choice… | Aap ka faisla save ho raha hai… |
| `consent.error` | We couldn't save your choice. Please try again. | Aap ka faisla save nahi ho saka. Dobara koshish karein. |
| `consent.checking` | Checking your settings… | Aap ki settings check ho rahi hain… |
| `consent.loadError` | We couldn't check your settings. | Aap ki settings check nahi ho sakin. |
| `consent.declinedTitle` | That's okay | Koi baat nahi |
| `consent.declinedBody` | MindMate needs your agreement to save conversations, so talking is paused for now. Nothing has been saved. Help now is always available, with or without agreeing. | Guftagu save karne ke liye MindMate ko aap ki ijazat chahiye, is liye abhi baat cheet ruki hui hai. Kuch save nahi hua. Abhi madad hamesha mojood hai, chahe aap raazi hon ya nahi. |
| `consent.reviewAgain` | Read it again | Dobara parhein |

### Talk (`chat`)

| Key | English | Roman Urdu |
|---|---|---|
| `chat.title` | Talk with MindMate | MindMate se baat |
| `chat.emptyTitle` | This is your space to think out loud. | Ye aap ki jagah hai, khul kar sochne ke liye. |
| `chat.emptyBody` | Write whatever is on your mind: a thought, a worry, something from today. MindMate listens, and asks before it assumes. | Jo zehan mein hai likh dein: koi khayal, koi fikr, aaj ki koi baat. MindMate sunta hai, aur andaza lagane se pehle poochta hai. |
| `chat.log` | Conversation | Guftagu |
| `chat.you` / `chat.mindmate` | You / MindMate | Aap / MindMate |
| `chat.inputLabel` | Your message | Aap ka message |
| `chat.placeholder` | Write a message… | Message likhein… |
| `chat.send` | Send | Bhejein |
| `chat.thinking` | MindMate is thinking… | MindMate soch raha hai… |
| `chat.slow` | Still thinking. On a slow connection this can take up to a minute. | Abhi soch raha hai. Slow connection par aik minute tak lag sakta hai. |
| `chat.notSent` | That message didn't send. It's back in the box below, so nothing is lost. | Ye message nahi gaya. Ye neeche box mein wapas aa gaya hai, kuch zaya nahi hua. |
| `chat.sendAgain` | Send again | Dobara bhejein |
| `chat.rateLimited` | Let's pause for a moment. You can send again in about {{seconds}} seconds. | Thora ruk jayein. Taqreeban {{seconds}} second baad dobara bhej sakte hain. |
| `chat.readyAgain` | You can send again now. | Ab aap dobara bhej sakte hain. |
| `chat.offline` | You're offline. You can keep writing; sending works again once you're back online. | Aap offline hain. Likhte rahein, online aate hi message ja sake ga. |
| `chat.newReply` | New reply | Naya jawab |
| `chat.crisisLabel` | Support message | Madad ka paigham |
| `chat.openHelp` | Open Help now | Abhi madad kholein |

### Why this reply (`why`)

| Key | English | Roman Urdu |
|---|---|---|
| `why.toggle` | Why this reply? | Ye jawab kyun? |
| `why.strategy.reflect` | Your message sounded like it might be hard to carry, so MindMate reflected it back gently and asked instead of telling. | Aap ki baat kuch bhaari si lagi, is liye MindMate ne narmi se aap ki baat aap ko wapas sunayi aur batane ke bajaye poocha. |
| `why.strategy.support` | Your message sounded steady, so MindMate kept the reply light and supportive. | Aap ki baat itminan wali lagi, is liye MindMate ne jawab halka aur saath dene wala rakha. |
| `why.strategy.clarify` | MindMate wasn't sure it understood, so it asked instead of guessing. | MindMate ko yaqeen nahi tha ke wo theek samjha, is liye andaza lagane ke bajaye poocha. |
| `why.act.discuss` | It answered and kept the conversation going. | Is ne jawab diya aur baat aage barhayi. |
| `why.act.reflect` | It put your words back to you, so you can see if they fit. | Is ne aap ke alfaaz aap ko wapas sunaye, taake aap dekh sakein ke wo theek baithte hain ya nahi. |
| `why.act.summarize` | You've been on this topic for a while, so it summed up what you've said. | Aap kaafi der se is topic par baat kar rahe hain, is liye is ne aap ki baaton ka khulasa kiya. |
| `why.act.ask_one_question` | It asked one short question to understand you better. | Aap ko behtar samajhne ke liye is ne aik chhota sa sawal poocha. |
| `why.act.offer_guidance` | You asked for ideas, so it offered a few to consider. They're suggestions, not instructions. | Aap ne ideas maange, is liye is ne sochne ke liye kuch diye. Ye sirf suggestions hain, hukum nahi. |
| `why.act.challenge_gently` | It noticed an "always" or "never" and gently offered another way to look at it. | Is ne "hamesha" ya "kabhi nahi" jaisi baat notice ki aur narmi se doosra pehlu dikhaya. |
| `why.act.clarify` | It asked what you meant, because your message could be read more than one way. | Is ne poocha ke aap ka matlab kya tha, kyunke aap ki baat aik se zyada tarah samjhi ja sakti thi. |
| `why.feeling` | Possible feeling: {{feeling}}. This is a guess, not a fact, and only you can say if it's right. | Mumkin hai aap {{feeling}} mehsoos kar rahe hon. Ye sirf andaza hai, haqeeqat nahi, aur sahi hai ya nahi ye sirf aap bata sakte hain. |
| `why.feelings.joy` / `sadness` / `fear_anxiety` / `anger` / `neutral` | good / low / worried / frustrated / okay | khush / udaas / pareshan / gusse mein / theek |
| `why.fallback` | This reply is a ready-made one. MindMate uses these when a fresh reply isn't available or doesn't pass its checks. | Ye pehle se likha hua jawab hai. Jab naya jawab mojood na ho ya MindMate ki checks se na guzre, tab ye diya jata hai. |
| `why.rules.footer` | MindMate never diagnoses. If this reading is off, just say so in your next message. | MindMate kabhi diagnosis nahi karta. Agar ye andaza ghalat hai to agle message mein bata dein. |

### Insight card and Patterns (`insight`, `patterns`)

| Key | English | Roman Urdu |
|---|---|---|
| `insight.label` | A question, not a conclusion | Sawal hai, faisla nahi |
| `insight.basisDays` | Based on what you wrote on {{count}} different days | Aap ki {{count}} alag dinon ki baaton se |
| `insight.basisEarlier` | Based on things you wrote earlier | Aap ki pehle likhi baaton se |
| `insight.yourWords` | Your words | Aap ke alfaaz |
| `insight.notRight` | That's not right | Ye theek nahi |
| `insight.removed` | Thanks for telling me. MindMate won't suggest this again. | Batane ka shukriya. MindMate ye dobara nahi kahe ga. |
| `insight.failed` | That didn't save. Please try again. | Ye save nahi hua. Dobara koshish karein. |
| `insight.how.toggle` | How was this worked out? | Ye kaise samjha gaya? |
| `insight.how.compare` | MindMate compared your messages that mention this topic with your other messages, and checked how often this feeling came up in each. | MindMate ne wo messages jin mein ye topic aaya, aap ke baqi messages se milaye, aur dekha ke dono mein ye jazba kitni baar aaya. |
| `insight.how.spread` | A question is only offered when the topic has come up on several different days, spread over time. | Sawal tabhi poocha jata hai jab ye topic kai alag dinon par, waqt ke saath saath aaya ho. |
| `insight.how.scores` | Scores from 0 to 1 (higher means a clearer link): {{primary}}, and {{jeffreys}} on a second check with a different starting assumption. | 0 se 1 tak score (zyada ka matlab zyada wazeh taalluq): {{primary}}, aur mukhtalif shuruati andaze wali doosri check mein {{jeffreys}}. |
| `insight.how.bar` | Both had to pass a bar. The bar gets stricter when many topic and feeling pairs are checked at once, so chance matches are less likely to show up. | Dono ko aik had paar karni thi. Jab aik saath bohat se topic aur jazbaat ke jore check hon to ye had sakht ho jati hai, taake ittefaqi milaap kam nazar aayen. |
| `insight.rules.noCause` | This means the two came up together. It doesn't mean one causes the other. | Is ka matlab hai ke ye dono saath saath aaye. Is ka ye matlab nahi ke aik doosre ki wajah hai. |
| `insight.how.policy` | Rules: {{version}}. The numbers in these rules are placeholders that are still being reviewed. | Rules: {{version}}. In rules ke numbers abhi aarzi hain aur un ka jaiza liya ja raha hai. |
| `patterns.title` | Patterns | Patterns |
| `patterns.intro` | Sometimes a topic and a feeling keep turning up together in what you write. MindMate shows them here as questions, with your own words, so you can decide if they fit. | Kabhi kabhi aap ki baaton mein koi topic aur koi jazba baar baar saath aate hain. MindMate unhein yahan sawal ki soorat mein, aap ke apne alfaaz ke saath dikhata hai, taake aap khud faisla karein ke wo theek hain ya nahi. |
| `patterns.hint` | If one doesn't fit, choose "That's not right" and it won't come back. | Agar koi theek na lage to "Ye theek nahi" chunein, wo dobara nahi aaye ga. |
| `patterns.loading` | Looking through your notes… | Aap ke notes dekhe ja rahe hain… |
| `patterns.count` | Questions shown: {{count}} | Dikhaye gaye sawal: {{count}} |
| `patterns.emptyTitle` | Nothing to show yet | Abhi dikhane ko kuch nahi |
| `patterns.emptyBody` | Patterns appear only when the same topic and feeling come up together on several different days. Until then this page stays empty, and that's normal. | Patterns tabhi nazar aate hain jab aik hi topic aur jazba kai alag dinon par saath aayen. Tab tak ye page khaali rehta hai, aur ye bilkul normal hai. |
| `patterns.unavailable` | Patterns can't be worked out right now. | Abhi patterns nahi nikale ja sakte. |
| `patterns.error` | Patterns didn't load. | Patterns load nahi huay. |

### Check-in (`mood`, `checkin`)

| Key | English | Roman Urdu |
|---|---|---|
| `mood.scale.1` … `mood.scale.5` | Very low / Low / Okay / Good / Very good | Bohat low / Low / Theek thaak / Acha / Bohat acha |
| `checkin.title` | Check-in | Check-in |
| `checkin.prompt` | How's your mood right now? | Is waqt mood kaisa hai? |
| `checkin.scaleHint` | 1 is very low, 5 is very good. | 1 ka matlab bohat low, 5 ka matlab bohat acha. |
| `checkin.noteLabel` | Add a note (optional) | Note likhein (zaroori nahi) |
| `checkin.save` / `checkin.saving` | Save check-in / Saving… | Check-in save karein / Save ho raha hai… |
| `checkin.chooseFirst` | Choose a point on the scale first. | Pehle scale par koi point chunein. |
| `checkin.saved` | Saved at {{time}}. | {{time}} par save ho gaya. |
| `checkin.error` | That didn't save. Your choice and note are still here. | Ye save nahi hua. Aap ka intikhab aur note yahin mojood hain. |
| `checkin.offline` | You're offline. Saving works again once you're back online. | Aap offline hain. Online aate hi save ho sake ga. |
| `checkin.todayTitle` | Today | Aaj |
| `checkin.todayEmpty` | Nothing saved today. | Aaj abhi kuch save nahi hua. |
| `checkin.todayError` | Today's check-ins didn't load. | Aaj ke check-ins load nahi huay. |

### Trends (`trends`)

| Key | English | Roman Urdu |
|---|---|---|
| `trends.title` | Trends | Trends |
| `trends.intro` | Your check-ins over the last {{days}} days. Higher means a better mood. | Pichhle {{days}} din ke aap ke check-ins. Upar ka matlab behtar mood. |
| `trends.loading` | Loading your check-ins… | Aap ke check-ins load ho rahe hain… |
| `trends.error` | Your trends didn't load. | Trends load nahi huay. |
| `trends.emptyTitle` | No check-ins in the last {{days}} days | Pichhle {{days}} din mein koi check-in nahi |
| `trends.emptyBody` | When you check in, your days show up here. | Jab aap check-in karein ge, aap ke din yahan nazar aayen ge. |
| `trends.goCheckIn` | Go to Check-in | Check-in par jayein |
| `trends.rising` | Over your last {{n}} days with a check-in, your mood scores have tended to go up. | Check-in wale pichhle {{n}} dinon mein aap ke mood scores zyada tar upar gaye hain. |
| `trends.falling` | Over your last {{n}} days with a check-in, your mood scores have tended to go down. | Check-in wale pichhle {{n}} dinon mein aap ke mood scores zyada tar neeche gaye hain. |
| `trends.fallingTalk` | If you want, you can talk it through. | Agar chahein to is par baat kar sakte hain. |
| `trends.flat` | Your last {{n}} days of check-ins don't show a clear move up or down. | Check-in wale pichhle {{n}} dinon mein koi wazeh upar ya neeche ka rukh nazar nahi aata. |
| `trends.notEnough` | A trend needs check-ins on at least {{min}} days within {{days}} days. So far: {{n}}. | Trend dekhne ke liye {{days}} din ke andar kam az kam {{min}} dinon par check-in chahiye. Abhi tak: {{n}}. |
| `trends.notEnoughNoMin` | There aren't enough check-ins yet to see a trend. So far: {{n}}. | Trend dekhne ke liye abhi check-ins kaafi nahi. Abhi tak: {{n}}. |
| `trends.unavailable` | The trend can't be worked out right now. | Abhi trend nahi nikala ja sakta. |
| `trends.scope` | This describes your check-ins only, and it can change as you add more. | Ye sirf aap ke check-ins ki baat hai, aur mazeed check-ins ke saath badal sakti hai. |
| `trends.how.toggle` | How is this worked out? | Ye kaise nikala jata hai? |
| `trends.how.method` | MindMate uses a standard test for steady movement (the Mann-Kendall test) on your daily averages. It names a direction only when there are enough days and the result is clear by its rules. | MindMate aap ki rozana average par aik aam test (Mann-Kendall test) chalata hai jo mustaqil tabdeeli dekhta hai. Ye sirf tab koi rukh batata hai jab din kaafi hon aur nateeja rules ke mutabiq wazeh ho. |
| `trends.how.limits` | It needs at least {{min}} days and p below {{alpha}}. | Is ke liye kam az kam {{min}} din aur p {{alpha}} se kam hona chahiye. |
| `trends.how.days` / `trends.how.slope` | Days with a check-in / Sen's slope (points per check-in day) | Check-in wale din / Sen's slope (har check-in din ke points) |
| `trends.how.policy` | Rules: {{version}}. These limits are placeholders that are still being reviewed. | Rules: {{version}}. Ye hudood abhi aarzi hain aur un ka jaiza liya ja raha hai. |
| `trends.numbers` | Show the numbers | Numbers dekhein |
| `trends.tableCaption` | Daily averages | Rozana average |
| `trends.colDay` / `trends.colAverage` / `trends.colCount` | Day / Average (1–5) / Check-ins | Din / Average (1–5) / Check-ins |

### What I remember (`memory`)

| Key | English | Roman Urdu |
|---|---|---|
| `memory.title` | What I remember | Mujhe kya yaad hai |
| `memory.intro` | This list holds only what you add. MindMate doesn't fill it in from your chats, and right now it doesn't use the list when replying. | Is list mein sirf wo hai jo aap shamil karein. MindMate aap ki baat cheet se is mein kuch nahi dalta, aur filhal jawab dete waqt is list ko istemal nahi karta. |
| `memory.addLabel` | Something you'd like MindMate to keep | Koi baat jo aap MindMate ke paas rakhna chahein |
| `memory.add` / `memory.adding` / `memory.added` | Add / Adding… / Added. | Shamil karein / Shamil ho raha hai… / Shamil ho gaya. |
| `memory.loading` | Loading your notes… | Aap ke notes load ho rahe hain… |
| `memory.loadError` | Your notes didn't load. | Aap ke notes load nahi huay. |
| `memory.error` | That didn't work. Please try again. | Ye nahi ho saka. Dobara koshish karein. |
| `memory.empty` | Nothing here yet. | Abhi yahan kuch nahi. |
| `memory.emptyBody` | Add things you'd like kept, like a reminder or how you like to study. | Wo baatein shamil karein jo aap rakhna chahein, jaise koi reminder ya aap kaise parhna pasand karte hain. |
| `memory.addedOn` | Added {{date}} | {{date}} ko shamil kiya |
| `memory.edit` / `memory.editLabel` / `memory.save` | Edit / Edit this note / Save | Badlein / Ye note badlein / Save karein |
| `memory.delete` / `memory.confirmDelete` / `memory.confirmDeleteYes` / `memory.deleted` | Delete / Delete this note? This can't be undone. / Yes, delete / Deleted. | Delete / Ye note delete karna hai? Ye wapas nahi hoga. / Haan, delete karein / Delete ho gaya. |

### Settings (`settings`)

| Key | English | Roman Urdu |
|---|---|---|
| `settings.title` | Settings | Settings |
| `settings.languageTitle` | Language | Zaban |
| `settings.languageHint` | MindMate replies in the language you write in. This changes the app's buttons and labels. | MindMate usi zaban mein jawab deta hai jis mein aap likhte hain. Is se app ke buttons aur labels badalte hain. |
| `settings.lang.en` / `settings.lang.roman_ur` | English / Roman Urdu | English / Roman Urdu |
| `settings.themeTitle` | Theme | Theme |
| `settings.theme.system` / `dawn` / `dusk` | Match my device / Dawn (light) / Dusk (dark, for night) | Device ke mutabiq / Dawn (roshan) / Dusk (gehra, raat ke liye) |
| `settings.dataTitle` | Your data | Aap ka data |
| `settings.exportBody` | Download a file (JSON) with everything saved for your account. | Aik file (JSON) download karein jis mein aap ke account ka sara saved data ho. |
| `settings.export` / `settings.exporting` | Download my data / Preparing your file… | Mera data download karein / File tayyar ho rahi hai… |
| `settings.exportDone` | Your data file was downloaded. | Aap ki data file download ho gayi. |
| `settings.exportError` | We couldn't export your data. Please try again. | Aap ka data export nahi ho saka. Dobara koshish karein. |
| `settings.consentTitle` | Your agreement | Aap ki ijazat |
| `settings.consentGiven` | You agreed on {{date}}. | Aap ne {{date}} ko ijazat di. |
| `settings.consentHow` | To stop MindMate using your data, delete your account below. That erases everything. | Agar aap chahte hain ke MindMate aap ka data istemal na kare, to neeche apna account delete karein. Is se sab kuch mit jata hai. |
| `settings.accountTitle` | Account | Account |
| `settings.deleteTitle` | Delete account | Account delete karein |
| `settings.deleteBody` | This permanently deletes your account and everything saved in it: conversations, check-ins, notes and your agreement. | Is se aap ka account aur us mein save sab kuch hamesha ke liye delete ho jaye ga: guftagu, check-ins, notes aur aap ki ijazat. |
| `settings.deleteAccount` | Delete my account | Mera account delete karein |
| `settings.deleteDialogTitle` | Delete your account? | Kya apna account delete karna hai? |
| `settings.deleteDialogBody` | This can't be undone. Download your data first if you want a copy. | Ye wapas nahi ho sakta. Agar copy chahiye to pehle apna data download kar lein. |
| `settings.typeToConfirm` | Type DELETE to confirm | Tasdeeq ke liye DELETE likhein |
| `settings.deleteConfirm` / `settings.deleting` | Yes, delete my account / Deleting… | Haan, mera account delete karein / Delete ho raha hai… |
| `settings.deleteFailed` | We couldn't delete your account right now. Please try again later. | Abhi aap ka account delete nahi ho saka. Baad mein dobara koshish karein. |
| `settings.deleteUnavailable` | Account deletion isn't available right now. Please try again later. | Account delete karna abhi mumkin nahi. Baad mein dobara koshish karein. |

### Help now (`help`)

| Key | English | Roman Urdu |
|---|---|---|
| `help.title` | Help now | Abhi madad |
| `help.provenance` | These contacts are added by people on the MindMate team, not by the AI. | Ye rabte MindMate team ke logon ne shamil kiye hain, AI ne nahi. |
| `help.callPrefix` | Call | Call karein: |
| `help.loading` | Loading contacts… | Rabte load ho rahe hain… |
| `help.empty` | No contacts are listed right now. | Is waqt koi rabta mojood nahi. |
| `help.error` | The contact list didn't load. | Rabton ki list load nahi hui. |
| `help.cached` | Showing the list saved on this device on {{date}}. | Is device par {{date}} ko save hui list dikhayi ja rahi hai. |
| `help.offlineNoCache` | You're offline, and the list hasn't been saved on this device yet. | Aap offline hain, aur ye list abhi is device par save nahi hui. |
| `help.devEmpty` | Developer notice: crisis_resources has no active rows. Release is blocked until people add and check the contacts. | Developer notice: crisis_resources mein koi active row nahi. Jab tak log rabte shamil aur check na karein, release ruki hui hai. |

The call link's visible text is `t("help.callPrefix")` followed by the phone as a separate text node ("Call 0300 …" / "Call karein: 0300 …"), so a value from the table never passes through i18next.

## UNVERIFIED

1. The CSS family names inside the fontsource packages ("Literata", "Atkinson Hyperlegible Next") are assumed; task 1.2 reads them from the installed CSS before writing the stacks.
2. That Vite 8 with Rolldown drops the `import()` calls inside `import.meta.env.MODE === "screenshot"` and `import.meta.env.DEV` branches from production builds. Not assumed: `scripts/check-dist.mjs` proves it on every build.
3. That `build.license` lists the fontsource packages, with their OFL text, in `dist/.vite/license.md`. Checked by the dist check; if not, the OFL notices are added to the decision record instead.
4. That the live Supabase project's database user can run `SET LOCAL ROLE anon` and that `anon` lacks nothing besides the new grants. Proven only against pgserver here; a live check is a release blocker.
5. lucide-react export names (`ChartLine`, `HandHeart`, `Trash2`, …) follow lucide's PascalCase convention; the icon files exist in the 1.96.0 tarball; `tsc -b` in task 1.2 confirms the exports.
6. `interactive-widget=resizes-content` is honoured by Chrome 108+; behaviour on Samsung Internet and older Android WebViews is not known. Without it the page still works; the composer may sit under the keyboard until the user scrolls.
7. i18next plural behaviour for the code `roman_ur` (not BCP 47). Avoided by count-neutral strings, so it does not matter.
8. That the `+0` prefix is unassigned in E.164. Only used in tests that never dial.
9. FastAPI 0.162's exact OpenAPI output for `Optional` fields and `Literal` values (`anyOf` with `null`, `const` or `enum`). The validator supports all of these forms, and the validator tests include each.
10. Rendering parity between Playwright's headless shell and the Chrome on students' phones (fonts, hinting). Screenshots are a design review tool, not a device test.
11. Whether real users read the five horizon shapes as intended (decision 0006 item 5 asked for labels; labels are now shown next to every shape, so the shapes are never the only cue).

## Open choices for the owner

My default comes first in each item; the owner can change it.

1. **Design language name:** Sukoon (default) or Hashiya.
2. **Serif:** Literata (default), Fraunces (more character, 37.9 kB variable file), or Newsreader.
3. **Roman Urdu label for Help now:** "Abhi madad" (default) or "Fori madad".
4. **Insight scores** inside "How was this worked out?": shown as two decimals with an explanation (default) or hidden entirely.
5. **Help without login:** public read-only route with an anon policy (default) or login-only (then help is unreachable before sign-in).
6. **Consent withdrawal:** not offered because the API has no route (default); or add `POST /v1/consent/withdraw` (sets `revoked_at`; data stays until deletion) and a Settings control.
7. **Memory in replies:** honest "not used yet" copy (default); or wire memory items into the prompt in a backend spec.
8. **Nuance words in "Why this reply?":** hidden until `emotion_taxonomy.yaml` is reviewed (default), then possibly shown as "might also be…".
9. **supabase-js lazy loading:** only if the entry chunk is above 130 kB gzip after splitting (default), always, or never.
10. **Chat after reload:** memory only, for privacy on shared phones (default); or `sessionStorage` for the open tab.
11. **"New conversation" and "Quick exit" buttons:** not built (default); both are cheap to add later.
12. **Falling-trend link to Talk:** shown (default) or removed so the trend is purely descriptive.
13. **Thesis screenshots in git:** 8 curated PNGs in `mindmate/docs/defense/screens/` (default, about 2 MB) or kept outside the repository.
14. **Typed confirmation word:** `DELETE` in both languages (default) or a Roman Urdu word.
15. **Roman Urdu opener seeds:** to be written by the owner or a native speaker in `config/opener_seeds.yaml` (content gap; until then Roman Urdu users see the empty state).
16. **Release blockers to sign off:** `crisis_resources` rows added and checked by people; the crisis lexicon authored by people; the fixed crisis wording in `app/safety/detector.py` reviewed and its reviewer recorded; the Roman Urdu UI strings reviewed (`docs/roman_urdu_ui_review.md`); the pattern policy placeholder values approved; a live check that the backend can read `crisis_resources` as `anon`.
