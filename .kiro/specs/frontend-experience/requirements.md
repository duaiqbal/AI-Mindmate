# Requirements Document

## Introduction

This document derives the requirements of the `frontend-experience` spec from its approved design (`design.md` in this folder). The spec turns the MindMate web frontend into a finished, specific product for university students in Pakistan who write in English and Roman Urdu, mostly on mid-range Android phones on slow networks, often late at night, and who need the screen to look calm and discreet. The design language is called Sukoon: a quiet notebook conversation in which MindMate writes like a thoughtful friend in the margin and the user's own words come back as dated quotes.

The spec also fixes problems verified in the current code (design section "Problems found and fixes", P1 to P35), most importantly that the real app never shows helplines (P1), that Phase C insights and the mood trend are invisible (P2), that the JS bundle is a single 708 kB chunk (P3) and that the mood scale is unlabelled (P4).

Non-negotiable product rules apply to every requirement: MindMate never diagnoses; it never gives medication or treatment advice; it never states a cause the user did not state; insights are hedged questions that show their evidence and the user can always say "that's not right"; helplines come only from the `crisis_resources` table and are never hard-coded or invented; crisis wording is authored by people, so the Frontend authors no crisis advice; Roman Urdu strings written by the project are PENDING HUMAN REVIEW.

Out of scope: memory tiers beyond the flat list, deployment, voice, the Roman Urdu emotion model, any change to reasoning or statistics, authoring crisis content or helplines, and authoring Roman Urdu content beyond UI labels.

## Glossary

- **Frontend**: The package at `mindmate/frontend` (React 19, Vite 8, TypeScript, Tailwind 4).
- **Backend**: The FastAPI app at `mindmate/backend`.
- **Owner**: The project owner, who reviews the result and runs the manual check.
- **Dawn**, **Dusk**: The light theme and the dark theme of the design.
- **Theme_Preference**: The stored choice `system`, `dawn` or `dusk`.
- **Token_Sheet**: The theme token definitions in `src/index.css`: raw `--sk-*` values on `:root` (Dawn) and on `:root[data-theme="dusk"]` (Dusk), mapped to Tailwind `--color-*` tokens with `@theme inline`.
- **Contrast_Pairs**: The list of text and UI colour pairs in `src/theme/contrastPairs.ts`, equal to the design's contrast tables.
- **Contrast_Test**: The vitest file `src/theme/tokens.test.ts`.
- **Colour_Scan_Test**: The vitest file `src/theme/noHardcodedColors.test.ts`.
- **Theme_Module**: `src/theme/theme.ts`, `src/theme/useTheme.ts` and `src/theme/useThemeTokens.ts`.
- **Pre_Paint_Script**: The inline script in `mindmate/frontend/index.html` that applies the stored theme and language before first paint.
- **Font_Module**: `src/theme/fonts.ts`, which imports the self-hosted font files.
- **Motion_Provider**: `src/motion/MotionProvider.tsx` (LazyMotion with `domAnimation` and MotionConfig).
- **Motion_Presets**: `src/motion/presets.ts`.
- **Reduced_Motion**: The browser setting `prefers-reduced-motion: reduce`.
- **Icon_Set**: `src/ui/icons.ts`, the single import point for lucide-react icons.
- **Brand_Marks**: The custom SVG components in `src/brand/`: the MindMate mark, the five mood shapes and the question mark.
- **UI_Primitives**: The components in `src/ui/`: Button, Disclosure, Dialog, Field, Notice, RadioCards, Card and VisuallyHidden.
- **Disclosure**: A UI_Primitives control made of a button with `aria-expanded` and a panel that is not rendered while collapsed.
- **Shell**: `src/AppShell.tsx` and `src/shell/*`: header, skip link, notices, gate, navigation and routes.
- **Header**: The Shell's top bar.
- **Help_Entry**: The "Help now" link in the Header.
- **Nav_Bar**: The Shell's navigation: a bottom bar below the `md` breakpoint and a side rail from `md`.
- **Gate**: `src/shell/Gate.tsx`, which decides between splash, login, consent, declined view and the app.
- **Route_Focus**: The Shell behaviour that moves focus to the screen's `h1` and updates `document.title` after navigation.
- **Language_Module**: `src/i18n/language.ts` and `src/i18n/index.ts`.
- **App_Language**: `en` or `roman_ur`.
- **API_Layer**: `src/api/client.ts`, `src/api/endpoints.ts`, `src/api/types.ts`, `src/api/hooks.ts`, `src/api/queryClient.ts` and `src/api/crisisCache.ts`.
- **Endpoint_Table**: The `ENDPOINTS` constant in `src/api/endpoints.ts`.
- **Crisis_Cache**: The `localStorage` entry `mindmate.crisisResources.v1` holding the last crisis resources list and the time it was saved.
- **Base_Handlers**: The MSW handlers in `src/mocks/handlers.ts`, used by tests.
- **Sample_Handlers**: The MSW handlers in `src/mocks/sampleHandlers.ts`, used in Sample_Mode.
- **Dev_Handlers**: The MSW handlers in `src/mocks/devHandlers.ts`, used by the Vite development server.
- **Mock_Starter**: `src/mocks/start.ts`, which chooses the handler set for the running mode.
- **Sample_Mode**: The Vite mode `screenshot` (`vite build --mode screenshot` or `vite --mode screenshot`).
- **Sample_Data**: Mock free text that starts with `SAMPLE`, and mock crisis resources whose text fields start with `PLACEHOLDER`.
- **Scene**: The value of the `scene` query parameter read by the Sample_Handlers.
- **Sample_Trigger**: The chat messages `/sample-insight` and `/sample-crisis` answered by the Dev_Handlers.
- **Contract_Snapshot**: `src/api/contract/openapi.json`, the normalised OpenAPI document of the Backend plus `x-mindmate-export-keys`.
- **Snapshot_Tool**: `mindmate/backend/tools/export_api_contract.py`.
- **Snapshot_Test**: The pytest file `mindmate/backend/tests/test_api_contract_snapshot.py`.
- **Contract_Validator**: `src/api/contract/validate.ts`.
- **Contract_Test**: The vitest file `src/api/contract/contract.test.ts`.
- **Crisis_Resource**: One active row of `crisis_resources` as returned by the Backend: `id`, `name`, `phone`, `url`, `notes`, `country_code` and `language`.
- **Repository**: The Backend data-access protocol in `app/db/repository.py` with its in-memory and Postgres implementations.
- **Public_Read_Migration**: `mindmate/supabase/migrations/20270102000000_crisis_resources_public_read.sql`.
- **Crisis_Route**: `GET /v1/crisis-resources` in `app/api/crisis.py`.
- **Crisis_Loader**: `load_active_resources(repo)` in `app/api/crisis.py`.
- **Chat_Route**: `POST /v1/chat` in `app/api/chat.py`.
- **Crisis_Payload**: The optional `crisis` field of the chat response: `message` (the fixed crisis text without resource lines) and `resources` (a list of Crisis_Resource).
- **Safety_Module**: The Backend package `app/safety`.
- **Mood_Entries_Route**: `GET /v1/mood/entries` in `app/api/mood.py`.
- **Trend_Output**: The `trend` object of `GET /v1/mood/trends` (`TrendResultOut`).
- **Screenshot_Harness**: `mindmate/frontend/scripts/screenshots.mjs` and `scripts/lib/*.mjs`.
- **Capture**: One PNG produced by the Screenshot_Harness for one screen, state, language, theme and viewport.
- **Dist_Check**: `mindmate/frontend/scripts/check-dist.mjs`.
- **Budget_Check**: `mindmate/frontend/scripts/check-budget.mjs` with its limits in `perf-budget.json`.
- **Insight_Card**: The shared component `src/insights/InsightCard.tsx`.
- **Patterns_Screen**: The screen at `/patterns` (`src/insights/PatternsScreen.tsx`).
- **Chat_Screen**: The screen at `/talk` (`src/chat/ChatScreen.tsx` and the components it renders).
- **Chat_Session**: `src/chat/session.tsx`, the provider that holds the conversation state above the routes.
- **Composer**: `src/chat/Composer.tsx`.
- **Why_Panel**: The "Why this reply?" Disclosure (`src/chat/WhyThisReply.tsx` and `src/chat/explain.ts`).
- **Crisis_Reply**: `src/chat/CrisisReply.tsx`, the container for a chat reply whose `is_crisis` is true.
- **Resource_Card**: `src/help/ResourceCard.tsx`, which shows one Crisis_Resource.
- **Check_In_Screen**: The screen at `/check-in` (`src/mood/CheckInScreen.tsx`).
- **Mood_Scale**: `src/mood/MoodScale.tsx`, the five-point labelled scale.
- **Trends_Screen**: The screen at `/trends` (`src/dashboard/TrendsScreen.tsx`).
- **Trend_Summary**: `src/dashboard/TrendSummary.tsx`.
- **Mood_Chart**: `src/dashboard/MoodChart.tsx`, the lazily loaded Recharts chart.
- **Memory_Screen**: The screen at `/memory` (`src/memory/MemoryScreen.tsx`).
- **Settings_Screen**: The screen at `/settings` (`src/settings/SettingsScreen.tsx`).
- **Delete_Dialog**: `src/settings/DeleteAccountDialog.tsx`.
- **Help_Screen**: The screen at `/help` (`src/help/HelpScreen.tsx`).
- **Consent_Screen**: `src/consent/ConsentScreen.tsx` and `src/consent/ConsentDeclined.tsx`.
- **Login_Screen**: `src/auth/LoginScreen.tsx`.
- **Locale_Files**: `src/i18n/locales/en/*.json` and `src/i18n/locales/roman_ur/*.json`.
- **Review_Marker**: `src/i18n/locales/roman_ur/_review.json`.
- **Review_List**: `mindmate/docs/roman_urdu_ui_review.md`.
- **Parity_Test**, **Guardrail_Test**, **Review_Test**: The vitest files `src/i18n/parity.test.ts`, `src/i18n/guardrails.test.ts` and `src/i18n/review.test.ts`.
- **Rule_Key**: A locale key with a `rules` segment (for example `consent.rules.noDiagnosis`); only Rule_Keys may name what MindMate never does.
- **A11y_Test**: The vitest file `src/a11y/a11y.test.tsx`.
- **Fake_Contact_Scan**: The tests `mindmate/backend/tests/test_no_invented_contacts.py` and `src/help/noInventedContacts.test.ts`.
- **Decision_Record**: `mindmate/docs/decisions/0007-frontend-experience.md`.
- **Manual_Check_Doc**: `mindmate/docs/frontend_manual_check.md`.
- **Manual_Check_Test**: The vitest file `src/test/manualCheckDoc.test.ts`.
- **Quality_Gates**: From `mindmate/frontend`: `vitest run`, `eslint .`, `tsc -b`, `vite build`, `npm audit`; from `mindmate/backend`: `pytest` and `ruff check`.
- **Coarse_Pointer**: A device whose primary pointer matches `(pointer: coarse)`, such as a phone.
- **Implementation_Task**: A task or sub-task of this spec's `tasks.md`, carried out by a coding agent.

## Requirements

### Requirement 1: Colour tokens and themes

**User Story:** As a student using MindMate late at night, I want a calm light theme and a dark theme that follows my phone, so that the screen is comfortable and never looks clinical or alarming.

#### Acceptance Criteria

1. THE Token_Sheet SHALL define every colour token of the design's colour table with its Dawn value on `:root` and its Dusk value on `:root[data-theme="dusk"]`.
2. THE Token_Sheet SHALL reset Tailwind's default colour palette with `--color-*: initial` and expose only the design's tokens as colour utilities.
3. WHEN the Contrast_Test runs, THE Contrast_Test SHALL compute the WCAG contrast ratio of every pair in Contrast_Pairs for both themes and fail for a text pair below 4.5:1 or a UI pair below 3:1.
4. IF a token is missing from either theme block of the Token_Sheet, THEN THE Contrast_Test SHALL fail and name the token.
5. IF a component source file under `src/` contains a hex colour, an `rgb(` or `hsl(` colour value, or a Tailwind default palette class, THEN THE Colour_Scan_Test SHALL fail and name the file.
6. WHILE the Theme_Preference is `system`, THE Theme_Module SHALL apply Dusk when the browser reports `prefers-color-scheme: dark` and Dawn otherwise, and SHALL follow changes of that setting while the app is open.
7. WHEN the user chooses `dawn` or `dusk` in the Settings_Screen, THE Theme_Module SHALL apply that theme and store the choice in `localStorage` under `mindmate.theme`.
8. WHEN the page loads, THE Pre_Paint_Script SHALL set `data-theme` on the `html` element and the `theme-color` meta content from the stored Theme_Preference before the first paint.
9. THE Crisis_Reply SHALL use the `crisis`, `crisis-raised`, `on-crisis` and `crisis-edge` tokens, which are deep plum and contain no red hue.

### Requirement 2: Typography and fonts

**User Story:** As a student reading on a cheap phone, I want legible, warm type that loads quickly, so that long Roman Urdu words and reflective text stay easy to read.

#### Acceptance Criteria

1. THE Font_Module SHALL import only the Latin 400 and Latin 600 files of `@fontsource/literata` and of `@fontsource/atkinson-hyperlegible-next`.
2. THE Frontend SHALL load fonts from its own build output and from no third-party font host.
3. THE Frontend SHALL use Literata for headings, assistant replies and insight questions, and Atkinson Hyperlegible Next for all other text.
4. THE Frontend SHALL declare fallback font stacks of `"Noto Serif", Georgia, serif` for Literata and `system-ui, "Segoe UI", Roboto, sans-serif` for Atkinson Hyperlegible Next.
5. THE Frontend SHALL set `font-synthesis: none` and SHALL render text at no font size below 0.8125rem.
6. THE Frontend SHALL render times, dates and character counters with tabular numerals.

### Requirement 3: Motion

**User Story:** As a student who may feel unsettled, I want motion that is slow and steady, and none at all when I ask for reduced motion, so that the app feels calm.

#### Acceptance Criteria

1. THE Motion_Provider SHALL wrap the app in `LazyMotion` with the `domAnimation` features in strict mode and in `MotionConfig` with `reducedMotion="user"`.
2. THE Motion_Presets SHALL use only tween transitions with the design's easing curves and durations, with no spring overshoot.
3. WHEN a chat message appears, THE Chat_Screen SHALL fade the message in and move it up by 6 pixels over 0.32 seconds.
4. WHILE Reduced_Motion is set, THE Motion_Presets SHALL return opacity-only variants for message entry, card unfold, card fold and Disclosure height changes.
5. WHILE Reduced_Motion is set, THE Frontend SHALL stop the breathing animation of the thinking indicator and SHALL scroll the message log without smooth scrolling.
6. THE Frontend SHALL set `MotionGlobalConfig.skipAnimations` to true in `src/test/setup.ts`, so that exit animations finish at once in tests.

### Requirement 4: Icons and brand marks

**User Story:** As a student, I want one consistent, quiet set of icons and a few marks made for MindMate, so that the app has its own identity without emoji or stock art.

#### Acceptance Criteria

1. THE Icon_Set SHALL re-export only the lucide-react icons approved in the design, and THE Frontend SHALL import lucide icons only through the Icon_Set.
2. THE Brand_Marks SHALL draw the MindMate mark, the five mood shapes and the question mark on a 24 by 24 view box with 2-pixel round strokes in `currentColor`.
3. THE Brand_Marks SHALL give each of the five mood shapes a different path outline.
4. THE Brand_Marks SHALL render each mark with `aria-hidden="true"` unless a text label is passed.
5. THE Frontend SHALL use no emoji as an interface element.
6. THE Frontend SHALL link the MindMate favicon from `src/brand/favicon.svg` in `index.html`.

### Requirement 5: UI primitives

**User Story:** As a developer, I want a small set of accessible building blocks, so that every screen gets correct keyboard and screen-reader behaviour without new dependencies.

#### Acceptance Criteria

1. THE UI_Primitives SHALL render every button and link with a minimum height of 44 CSS pixels.
2. WHEN a Disclosure is activated, THE Disclosure SHALL toggle `aria-expanded` and render its panel only while expanded.
3. WHEN a Dialog opens, THE Dialog SHALL move focus to its initial focus element, set the `inert` attribute on every other child of `body`, and prevent the page behind it from scrolling.
4. WHEN a Dialog closes, THE Dialog SHALL remove the `inert` attributes it set and return focus to the element that opened it.
5. WHEN the Escape key is pressed inside a Dialog that is not busy, THE Dialog SHALL close.
6. THE Field SHALL associate its label, hint, character counter and error with its control through `for`, `aria-describedby` and `role="alert"`.
7. THE RadioCards SHALL render native radio inputs inside a `fieldset` with a `legend`, so that arrow keys move the selection.
8. THE Notice SHALL show an icon and text for every tone, so that its meaning never depends on colour alone.
9. THE Frontend SHALL add no Radix, shadcn or other component library dependency.

### Requirement 6: Shell, navigation and the help entry

**User Story:** As a student, I want help, navigation and the basic page structure to be in the same place on every screen, so that I can always find help quickly and move around with a keyboard or screen reader.

#### Acceptance Criteria

1. THE Header SHALL show the Help_Entry in every Gate state: auth loading, signed out, checking consent, consent failed, no consent, declined, the app and the Help_Screen.
2. THE Shell SHALL render a skip link as the first focusable element that moves focus to `main#main`.
3. THE Shell SHALL render one `header` landmark, one `nav` landmark labelled "Main" while the app is shown, and one `main` landmark.
4. WHILE the viewport is narrower than 48rem, THE Nav_Bar SHALL show Talk, Check-in, Patterns, Trends and Memory as a bottom bar.
5. WHILE the viewport is narrower than 48rem and the app is shown, THE Header SHALL show a Settings button.
6. WHILE the viewport is at least 48rem wide, THE Nav_Bar SHALL show Talk, Check-in, Patterns, Trends, Memory and Settings as a side rail.
7. THE Nav_Bar SHALL mark the active item with an indicator bar and a text style in addition to colour.
8. WHEN the route changes after the first load, THE Route_Focus SHALL move focus to the new screen's `h1`, set `document.title` to the screen title followed by " · MindMate", and reset the scroll position of `main`.
9. WHEN the paths `/chat`, `/mood` or `/dashboard` are opened, THE Shell SHALL redirect to `/talk`, `/check-in` or `/trends`.
10. WHERE the auth mode is the development mode without sign-in, THE Shell SHALL show a developer notice with `role="note"` that says the build uses no sign-in and test data only.
11. WHILE the browser reports offline, THE Shell SHALL show an offline notice with `role="status"`.
12. WHILE a text field has focus on a Coarse_Pointer device with a viewport height below 30rem, THE Nav_Bar SHALL be hidden.

### Requirement 7: Language choice

**User Story:** As a student who writes in Roman Urdu, I want the app to keep the language I chose and never switch it for me, so that I stay in my own language.

#### Acceptance Criteria

1. WHEN the user chooses an App_Language, THE Language_Module SHALL change the UI language and store the choice in `localStorage` under `mindmate.lang`.
2. WHEN the app starts, THE Language_Module SHALL use the stored App_Language, or `en` when none is stored.
3. THE Frontend SHALL change the UI language only in response to a user choice.
4. THE Frontend SHALL set the `html` element's `lang` attribute to `en` for English and `ur-Latn` for Roman Urdu, and its `dir` attribute to `ltr` for both.
5. WHILE the Gate shows the Login_Screen, the Consent_Screen or the declined view, THE Header SHALL show a language toggle labelled with the other language's name.
6. THE Settings_Screen SHALL offer the App_Language as a radio group whose selected option is visible without relying on colour.

### Requirement 8: API layer

**User Story:** As a developer, I want one typed, well-behaved path to the Backend, so that screens use the real contract and handle slow or missing networks clearly.

#### Acceptance Criteria

1. THE Endpoint_Table SHALL list the method and path template of every Backend route the Frontend calls, and THE API_Layer SHALL build every request path from the Endpoint_Table.
2. WHEN a path template has a parameter, THE API_Layer SHALL insert the value encoded with `encodeURIComponent` as one path segment.
3. THE API_Layer SHALL send the `Content-Type: application/json` header only on requests that have a body.
4. IF `fetch` rejects, THEN THE API_Layer SHALL throw a `NetworkError`.
5. IF a chat request runs longer than 120 seconds or any other request runs longer than 20 seconds, THEN THE API_Layer SHALL abort the request and throw a `TimeoutError`.
6. THE API_Layer SHALL keep the existing behaviour of calling the sign-out handler on 401 and the consent handler on 403 with detail `consent_required`.
7. THE API_Layer SHALL define TypeScript types for every response the Frontend reads, with the field names and value types of the Backend models, including `InsightDetail`, `InsightList`, `InsightCorrection`, `TrendResult`, `MoodEntryList`, `CrisisResource` and `CrisisPayload`.
8. THE API_Layer SHALL type `ExportBundle` with every key returned by the Repository's `export_all`, including `evidence_items` and `insight_corrections`.

### Requirement 9: Data hooks

**User Story:** As a student, I want insights, corrections, trends, today's check-ins and help contacts to load reliably, so that the screens show what the Backend knows without surprises.

#### Acceptance Criteria

1. WHEN a component calls `useInsights`, THE API_Layer SHALL request `GET /v1/insights` with one automatic retry and no refetch on window focus.
2. WHEN `useRejectInsight` is called with a key, THE API_Layer SHALL remove the insight with that key from the cached insights list before the request is sent and SHALL send one `POST /v1/insights/{key}/correction` with an empty JSON object.
3. IF the correction request fails, THEN THE API_Layer SHALL restore the cached insights list to its value before the mutation and expose the error.
4. WHEN the correction request succeeds, THE API_Layer SHALL mark the insights query stale without refetching it.
5. WHEN `useSendChat` sends a message, THE API_Layer SHALL send a body with `message`, `history` and, when known, `conversation_id`, and with no `dismissed_insights` field.
6. THE API_Layer SHALL request mood trends with a 30-day window and return the Trend_Output with the points.
7. WHEN a check-in is saved, THE API_Layer SHALL invalidate the cached mood trends and mood entries.
8. WHEN the app has painted its first screen, THE API_Layer SHALL prefetch the crisis resources once, in every Gate state.
9. WHEN the crisis resources load, THE API_Layer SHALL write them with the current time to the Crisis_Cache.
10. WHILE the crisis resources request has not succeeded, THE API_Layer SHALL provide the Crisis_Cache content, when present, as placeholder data.
11. THE Frontend SHALL write only the keys `mindmate.theme`, `mindmate.lang` and `mindmate.crisisResources.v1` to `localStorage`, and no key to `sessionStorage`.

### Requirement 10: Mock API modes

**User Story:** As a developer and as the Owner, I want mocks that match the real API in tests and in screenshots and that stay out of production, so that tests run offline, screenshots show real states and the manual check uses the real Backend.

#### Acceptance Criteria

1. THE Base_Handlers SHALL answer every route in the Endpoint_Table with the Backend's response shape and empty or neutral data, and SHALL pass no request through to the network.
2. THE Frontend SHALL start the test MSW server through `src/test/msw.ts` with `onUnhandledFrame: "error"`, so that an unhandled request fails the test.
3. THE Sample_Handlers SHALL answer every route in the Endpoint_Table with Sample_Data in English or Roman Urdu according to the stored App_Language.
4. WHEN a Scene is given, THE Sample_Handlers SHALL answer with the data and errors of that Scene: `default`, `conversation`, `crisis`, `empty`, `error`, `rate-limited`, `no-consent`, `signed-out`, `dev`, `trend-falling`, `trend-flat` or `trend-not-enough`.
5. THE Sample_Handlers SHALL keep corrections, new check-ins and memory changes in memory until the page reloads.
6. THE Sample_Handlers SHALL answer crisis resources only with resources whose text fields start with `PLACEHOLDER`, whose phone has no digit and whose URL uses the `.invalid` top-level domain.
7. THE Dev_Handlers SHALL pass every request through to the Backend, except chat messages equal to a Sample_Trigger after trimming and lower-casing, and corrections of keys that start with `sample_`, which the Dev_Handlers answer with Sample_Data.
8. THE Mock_Starter SHALL start the Dev_Handlers when `import.meta.env.DEV` is true, the Sample_Handlers when the mode is `screenshot`, and no mock otherwise.
9. IF a production build contains Sample_Data text, the string `SAMPLE-policy` or the file `mockServiceWorker.js`, THEN THE Dist_Check SHALL fail.

### Requirement 11: Contract check

**User Story:** As a maintainer, I want a cheap check that the mocks, the types and the requests match the Backend, so that drift such as a mocked-only route is caught by a test.

#### Acceptance Criteria

1. THE Snapshot_Tool SHALL write the Contract_Snapshot from `create_app().openapi()` with the annotation keywords `title`, `description`, `summary`, `example` and `examples` removed from schema objects, the keys sorted, no timestamp, and `x-mindmate-export-keys` set to the sorted keys of `InMemoryRepository().export_all()`.
2. IF the committed Contract_Snapshot differs from the output of the Snapshot_Tool, THEN THE Snapshot_Test SHALL fail with the command that regenerates the snapshot.
3. IF an Endpoint_Table entry has no matching path and method in the Contract_Snapshot, THEN THE Contract_Test SHALL fail and name the entry.
4. WHEN the Contract_Test runs, THE Contract_Test SHALL validate every success response of the Base_Handlers and the Sample_Handlers, and every chat reply fixture, against the response schema of its route and status in the Contract_Snapshot.
5. WHEN the Contract_Test runs, THE Contract_Test SHALL validate the request bodies sent by the API_Layer hooks against the request schemas in the Contract_Snapshot.
6. THE Contract_Validator SHALL report an error with a JSON path for a missing required property, an undeclared property of an object schema with `properties`, a wrong JSON type, a value outside `enum` or `const`, a `date` or `date-time` string in the wrong format, and an unresolvable `$ref`.
7. THE Contract_Validator SHALL resolve `$ref`, `anyOf`, `oneOf` and `allOf`.
8. THE Contract_Test SHALL check that the export mock's keys equal `x-mindmate-export-keys`.
9. THE Frontend SHALL declare every mock fixture as an object literal checked with `satisfies` against its TypeScript type.

### Requirement 12: Crisis resources in the Backend

**User Story:** As a student in distress, I want the help contacts that people added to be reachable from any screen, even before I sign in or agree to anything, so that help is never locked behind a form.

#### Acceptance Criteria

1. THE Repository SHALL provide `list_active_crisis_resources()`, which returns the rows of `crisis_resources` whose `is_active` is true, ordered by `created_at` then `id`, with only the columns `id`, `name`, `phone`, `url`, `notes`, `country_code` and `language`.
2. THE Postgres Repository SHALL read crisis resources in a transaction with `SET LOCAL ROLE anon` and no JWT claims, and SHALL use no service-role key.
3. THE Public_Read_Migration SHALL add a select policy for the `anon` role on active rows of `crisis_resources`, grant `usage` on schema `public` and `select` on `crisis_resources` to `anon`, and add no row and no write policy.
4. WHEN `GET /v1/crisis-resources` is requested, THE Crisis_Route SHALL answer 200 with `{"resources": [...]}` and the header `Cache-Control: public, max-age=300`, without requiring a token or consent.
5. THE Crisis_Loader SHALL cache a successful read for 60 seconds.
6. IF a read fails and a successful read younger than 24 hours exists, THEN THE Crisis_Loader SHALL return that earlier result.
7. IF a read fails and no successful read younger than 24 hours exists, THEN THE Crisis_Route SHALL answer 503 with detail `crisis_resources_unavailable`.
8. IF a read fails, THEN THE Crisis_Loader SHALL log only the exception class name.
9. THE Backend SHALL create the `anon` role and its grants in the test database shim of `tests/conftest.py`, as Supabase provides them.
10. THE Backend SHALL prove in tests against the ephemeral Postgres that `anon` reads only active rows of `crisis_resources` and cannot insert, update or delete them.
11. THE Backend SHALL check in `tests/test_phase_c_migration.py` that the Phase C migration sorts after the provenance migration, instead of checking that it is the last migration.

### Requirement 13: Crisis resources in chat replies

**User Story:** As a student in distress, I want the fixed reply to come with tap-to-call contacts, so that I can reach a person without copying text.

#### Acceptance Criteria

1. WHEN the Chat_Route handles a message, THE Chat_Route SHALL load the active crisis resources through the Crisis_Loader and pass them to `respond()` as `crisis_resources`.
2. IF loading the crisis resources fails, THEN THE Chat_Route SHALL pass an empty list and still answer the message.
3. WHEN a reply has `is_crisis` true, THE Chat_Route SHALL return a Crisis_Payload whose `message` is the Safety_Module's fixed text for the reply language without resource lines and whose `resources` are the loaded resources.
4. WHEN a reply has `is_crisis` false, THE Chat_Route SHALL return `crisis` as null.
5. THE Chat_Route SHALL keep the `reply` field equal to the output of `build_fixed_response()` for crisis replies, so that older clients keep working.
6. THE Safety_Module SHALL provide `fixed_response_prefix(language)` with an English fallback and SHALL build `build_fixed_response()` from it without changing its output.
7. WHILE handling a crisis message, THE Chat_Route SHALL make no call to the LLM gateway.
8. THE Backend SHALL trigger the crisis path in tests only through a monkeypatched lexicon whose single entry is a nonsense test token.
9. IF code, a test, a fixture or a locale file contains a phone number other than a value with no digit or a value made of `+0` and zeros, or a URL whose host does not end in `.invalid` in crisis-related data, THEN THE Fake_Contact_Scan SHALL fail and name the file.

### Requirement 14: Mood entries and trend limits in the Backend

**User Story:** As a student, I want to see today's check-ins and to know how many days a trend needs, so that the numbers on screen come from the real rules and not from guesses in the Frontend.

#### Acceptance Criteria

1. WHEN `GET /v1/mood/entries?since=<datetime>` is requested by a user with consent, THE Mood_Entries_Route SHALL return the user's entries created at or after `since`, newest first, at most 50, as `{"items": [...]}`.
2. IF `since` has no time zone or is more than 31 days before the request time, THEN THE Mood_Entries_Route SHALL answer 422.
3. THE Mood_Entries_Route SHALL require consent in the same way as the other mood routes.
4. THE Trend_Output SHALL include `min_n`, `alpha` and `window_days` taken from the pattern policy, and SHALL set all three to null when the policy is unavailable.
5. THE Backend SHALL compute the trend label and its statistics exactly as before this spec.
6. THE Backend SHALL update `tests/test_mood_trend_api.py` to the new set of trend keys.

### Requirement 15: Screenshot harness

**User Story:** As an agent building the UI and as the Owner, I want every screen rendered to PNG in both themes and both languages with automatic checks, so that the visual design can be reviewed and fixed without anyone running the app.

#### Acceptance Criteria

1. THE Frontend SHALL add `playwright` 1.66.1 as an exact devDependency.
2. THE Screenshot_Harness SHALL use the Chromium headless shell installed with `node_modules\.bin\playwright.cmd install --only-shell chromium` into `D:\mm-dev\ms-playwright` through `PLAYWRIGHT_BROWSERS_PATH`.
3. IF `PLAYWRIGHT_BROWSERS_PATH` is unset or points to drive C:, THEN THE Screenshot_Harness SHALL exit with code 2 before building.
4. WHEN the Screenshot_Harness runs, THE Screenshot_Harness SHALL build the app in Sample_Mode into a new directory under `D:\mm-dev\tmp`, start `vite preview` programmatically on 127.0.0.1 with a free port, and stop it before exiting.
5. THE Screenshot_Harness SHALL close the preview server and the browser on success, on a failed check, on an exception, on SIGINT and after a 15-minute overall timeout.
6. THE Screenshot_Harness SHALL capture the login, consent, talk conversation, talk crisis, check-in, patterns, trends, memory, settings and help screens at 390×844 and at 1280×800, in Dawn and Dusk, and in English and Roman Urdu.
7. WHERE the `--states` option is given, THE Screenshot_Harness SHALL also capture the designed states listed in the design at phone size in both themes.
8. WHERE the `--a11y` option is given, THE Screenshot_Harness SHALL also capture screens with the root font size at 200% and at a 320-pixel-wide viewport.
9. THE Screenshot_Harness SHALL write each Capture to `D:\mm-dev\screens\<out>\` with a name made of the screen, state, language, theme and viewport, and SHALL write `report.json` and an `index.html` contact sheet.
10. WHEN a Capture is made, THE Screenshot_Harness SHALL record console errors, page errors, font requests, text contrast below the WCAG minimum, interactive targets smaller than 24×24 pixels, horizontal overflow and, for the scripted conversation, cumulative layout shift.
11. IF any Capture has a console error, a page error, a contrast failure, a target below 24×24 pixels, horizontal overflow or a cumulative layout shift above 0.02, THEN THE Screenshot_Harness SHALL exit with code 1 and list the failures.
12. THE Screenshot_Harness SHALL support `--only`, `--quick` and `--out`, and SHALL use a unique build directory per run, so that parallel runs do not collide.

### Requirement 16: Insight card

**User Story:** As a student, I want each insight shown as a question with my own words and a clear way to say it is wrong, so that I stay in charge of what MindMate suggests.

#### Acceptance Criteria

1. THE Insight_Card SHALL expose the role `article` with the question text as its accessible name.
2. THE Insight_Card SHALL render the label "A question, not a conclusion" with the question mark mark and the question text exactly as received.
3. WHERE the insight has `n_topic_days`, THE Insight_Card SHALL render the basis line with that number of days.
4. WHERE the insight has no `n_topic_days`, THE Insight_Card SHALL render the basis line "Based on things you wrote earlier".
5. THE Insight_Card SHALL render each evidence entry as a quotation of the user's text as plain text, preceded by its date in a `time` element when the entry has a date.
6. IF an insight has an empty question or no evidence entry with text, THEN THE Frontend SHALL render no Insight_Card for that insight.
7. THE Insight_Card SHALL render a "That's not right" button whose accessible description is the question text.
8. WHILE a correction request is pending, THE Insight_Card SHALL set `aria-disabled="true"` on its button and ignore activations.
9. IF the correction request for the card's key fails, THEN THE Insight_Card SHALL render the alert "That didn't save. Please try again." and SHALL keep its button operable.
10. WHERE the insight has the two scores and a policy version other than `unavailable`, THE Insight_Card SHALL render the Disclosure "How was this worked out?".
11. WHEN the "How was this worked out?" Disclosure is expanded, THE Insight_Card SHALL show the message comparison, the spread over several days, the two scores with two decimals and no percent sign, the stricter bar for many pairs, the statement that the two came up together and neither causes the other, the policy version and the statement that the numbers are placeholders under review.
12. THE Insight_Card SHALL show no score outside the "How was this worked out?" panel.

### Requirement 17: Patterns screen

**User Story:** As a student, I want one place that lists what MindMate noticed with the words behind it, so that I can check each item and correct the wrong ones.

#### Acceptance Criteria

1. THE Shell SHALL route `/patterns` to the Patterns_Screen and list Patterns in the Nav_Bar between Check-in and Trends.
2. THE Patterns_Screen SHALL render the `h1` "Patterns", the introduction and the hint about "That's not right".
3. WHILE the insights request is pending, THE Patterns_Screen SHALL render the loading status "Looking through your notes…".
4. WHEN the insights load with at least one insight, THE Patterns_Screen SHALL render one Insight_Card per insight in the order received, each question as a level-2 heading, and a count line inside an `aria-live="polite"` region.
5. WHEN the insights load empty and the policy version is not `unavailable`, THE Patterns_Screen SHALL render "Nothing to show yet" and the explanation that patterns appear only when the same topic and feeling come up on several different days.
6. WHEN the insights load with the policy version `unavailable`, THE Patterns_Screen SHALL render "Patterns can't be worked out right now." instead of the empty-state explanation.
7. IF the insights request fails with a status other than 403 `consent_required`, THEN THE Patterns_Screen SHALL render "Patterns didn't load." and a "Try again" button that repeats the request.
8. WHEN the user activates "That's not right" on a card, THE Patterns_Screen SHALL send one correction, replace the card in its position with "Thanks for telling me. MindMate won't suggest this again.", and move focus to that line.
9. IF the correction fails, THEN THE Patterns_Screen SHALL show the card again in its position with its error and move focus to its "That's not right" button.

### Requirement 18: Talk screen

**User Story:** As a student, I want a calm conversation that keeps my words safe when something goes wrong and remembers where I was, so that I can write freely on a slow connection.

#### Acceptance Criteria

1. THE Chat_Screen SHALL render assistant messages as open text in Literata with the MindMate mark in the gutter, and user messages as compact right-aligned bubbles in the `you` token, each with a `time` element.
2. THE Chat_Screen SHALL preserve line breaks and SHALL break long words in every message.
3. THE Chat_Screen SHALL render the message log with `role="log"`, `aria-live="polite"` and the label "Conversation", with a visually hidden sender and time before each message.
4. WHEN the opener endpoint returns text before the first message, THE Chat_Screen SHALL show it as the first assistant message and SHALL keep it unchanged once the conversation starts.
5. WHEN the opener endpoint returns null or fails, THE Chat_Screen SHALL show the empty state "This is your space to think out loud." and an invitation to write that contains no question about feelings.
6. WHILE a message is sending, THE Chat_Screen SHALL show a thinking row outside the log in the place of the coming reply, with the breathing mark and the status "MindMate is thinking…".
7. WHILE a message has been sending for more than 12 seconds, THE Chat_Screen SHALL add "Still thinking. On a slow connection this can take up to a minute.".
8. IF sending fails with a network error, a timeout or a 5xx status, THEN THE Chat_Session SHALL remove the unsent user turn, put its text back in the Composer, and show "That message didn't send. It's back in the box below, so nothing is lost." with a "Send again" button.
9. IF sending fails with status 429, THEN THE Chat_Session SHALL restore the draft, show the wait message with the `Retry-After` seconds, and keep Send and "Send again" disabled until that time has passed, using 10 seconds when the header is absent.
10. WHILE the browser is offline, THE Chat_Screen SHALL keep the Composer editable, disable Send and show the offline message.
11. THE Composer SHALL grow with its content up to a height of 9rem and then scroll, enforce 4,000 characters and show the counter from 3,500 characters.
12. WHERE the primary pointer is fine, THE Composer SHALL send on Enter and add a newline on Shift+Enter.
13. WHERE the primary pointer is coarse, THE Composer SHALL add a newline on Enter and send only through the Send button.
14. THE Composer SHALL never send while an input method composition is active.
15. WHILE a message is sending, THE Composer SHALL make the textarea read-only and disable Send.
16. WHEN the reply or an error arrives, THE Composer SHALL return focus to the textarea.
17. WHEN a reply arrives while the user has scrolled more than 80 pixels above the newest message, THE Chat_Screen SHALL keep the scroll position and show a "New reply" button.
18. THE Chat_Session SHALL keep the turns, the draft, the conversation id and the correction states across route changes, in memory only, and SHALL clear them on sign-out and on account deletion.

### Requirement 19: "Why this reply?"

**User Story:** As a student, I want to see in plain words why MindMate answered the way it did, so that I can judge the reply and correct it without being labelled.

#### Acceptance Criteria

1. THE Chat_Screen SHALL render one collapsed Why_Panel under each assistant reply, except the opener and crisis replies.
2. THE Why_Panel SHALL build its lines only from the reply fields `strategy`, `dialogue_act`, `emotion` and `used_fallback`.
3. WHEN `used_fallback` is true, THE Why_Panel SHALL show only the ready-made-reply line and the footer.
4. WHEN `used_fallback` is false, THE Why_Panel SHALL show one line for a known strategy (`reflect`, `support`, `clarify`) and one line for a known dialogue act (`discuss`, `reflect`, `summarize`, `ask_one_question`, `offer_guidance`, `challenge_gently`, `clarify`).
5. WHEN the strategy is `reflect` or `support` and the emotion is one of the five labels, THE Why_Panel SHALL show the possible-feeling line with the friendly word for that label and the statement that it is a guess and only the user can say if it is right.
6. THE Why_Panel SHALL end with the footer "MindMate never diagnoses. If this reading is off, just say so in your next message.".
7. THE Why_Panel SHALL show no confidence value, no raw label, no nuance and no line for an unknown strategy or act.

### Requirement 20: Crisis reply in Talk

**User Story:** As a student in distress, I want the fixed reply and the contacts people added shown clearly and steadily, so that I see only what people wrote and can reach them at once.

#### Acceptance Criteria

1. WHEN a reply has `is_crisis` true, THE Chat_Screen SHALL render it in the Crisis_Reply with the label "Support message", the crisis tokens, a border and an icon.
2. THE Crisis_Reply SHALL render the Crisis_Payload `message` exactly as received, or the `reply` text exactly as received when the reply has no Crisis_Payload.
3. THE Crisis_Reply SHALL render one Resource_Card per Crisis_Payload resource in the order received, and a link "Open Help now" to `/help`.
4. THE Crisis_Reply SHALL render no Insight_Card and no Why_Panel, whatever the reply's `insights` field contains.
5. THE Crisis_Reply SHALL appear with an opacity transition only and SHALL use no repeating animation.
6. THE Crisis_Reply SHALL contain no text other than its label, the received message, the resource fields, the call prefix and the link to Help now.

### Requirement 21: Check-in screen

**User Story:** As a student, I want a quick, clearly labelled mood check-in with an optional note and today's entries, so that I can log how I feel without being judged.

#### Acceptance Criteria

1. THE Check_In_Screen SHALL render the Mood_Scale as a radio group with the legend "How's your mood right now?" and the description "1 is very low, 5 is very good.".
2. THE Mood_Scale SHALL show for each of the five points its mood shape, its number and its label: Very low, Low, Okay, Good, Very good.
3. THE Mood_Scale SHALL mark the selected point with a border and a check mark in addition to colour.
4. THE Check_In_Screen SHALL offer an optional note of at most 1,000 characters with a counter from 900 characters.
5. WHILE no point is selected, THE Check_In_Screen SHALL keep "Save check-in" disabled and show "Choose a point on the scale first.".
6. WHEN "Save check-in" is activated, THE Check_In_Screen SHALL send `{mood}` or `{mood, note}` with the trimmed note, show "Saved at" with the local time in a status region, and clear the choice and the note.
7. IF saving fails, THEN THE Check_In_Screen SHALL keep the choice and the note and show "That didn't save. Your choice and note are still here.".
8. THE Check_In_Screen SHALL list today's entries since local midnight from the Mood_Entries_Route, newest first, each with its shape, label, time and note as a quote, and SHALL show "Nothing saved today." when there are none.
9. THE Check_In_Screen SHALL show no streak, no count of days and no praise.

### Requirement 22: Trends screen

**User Story:** As a student, I want a plain, hedged statement of how my check-ins are moving, with the reasoning available, so that I see a pattern without it feeling like a verdict.

#### Acceptance Criteria

1. THE Trends_Screen SHALL show the introduction with the window length and the statement that higher means a better mood.
2. WHEN the Trend_Output label is `rising` or `falling` and the policy version is not `unavailable`, THE Trend_Summary SHALL state the direction in words with the number of days with a check-in.
3. WHEN the Trend_Output label is `not_enough_evidence` and `n` is below `min_n`, THE Trend_Summary SHALL state the minimum number of days, the window length and the current number of days.
4. WHEN the Trend_Output label is `not_enough_evidence` and `n` is at least `min_n`, THE Trend_Summary SHALL state that the check-ins show no clear move up or down.
5. WHEN the policy version is `unavailable`, THE Trend_Summary SHALL show "The trend can't be worked out right now." and no statistics.
6. THE Trend_Summary SHALL show the scope line "This describes your check-ins only, and it can change as you add more." and use the same neutral style for every label.
7. WHEN the label is `falling`, THE Trend_Summary SHALL show the link "If you want, you can talk it through." to `/talk`.
8. THE Trend_Summary SHALL place `n`, S, z, p, Sen's slope, the limits from the Trend_Output and the policy version in a collapsed Disclosure, with p shown as `<0.001` below 0.001 and with three decimals otherwise.
9. THE Trends_Screen SHALL load the Mood_Chart as a separate chunk only when there is at least one point, with colours from `useThemeTokens()` and y-axis labels in words.
10. THE Trends_Screen SHALL hide the Mood_Chart from assistive technology and offer the daily averages as a table in a collapsed Disclosure.
11. THE Trends_Screen SHALL take the minimum days, the significance limit and the window length from the Trend_Output.

### Requirement 23: Login screen

**User Story:** As a new student, I want to understand in two sentences what MindMate is and is not before I sign in, so that I know it is a companion and not a clinic.

#### Acceptance Criteria

1. THE Login_Screen SHALL render the `h1` "A quiet place to think things through" and two sentences: what MindMate is, and that it is not a doctor or counsellor and never diagnoses.
2. THE Login_Screen SHALL keep the existing Supabase sign-in and sign-up flow, including the generic error messages and the confirm-email message.
3. THE Login_Screen SHALL show the privacy note "Only your account can read what you write here. You can download or delete everything at any time.".
4. WHILE a sign-in or sign-up is in progress, THE Login_Screen SHALL set `aria-busy` on the submit button and show its busy label.
5. WHEN a sign-in or sign-up fails, THE Login_Screen SHALL move focus to the error alert and SHALL show no provider detail and no password.

### Requirement 24: Consent screen

**User Story:** As a student, I want to read in plain words what is stored, who can see it, how replies are written and what MindMate never does, and to say yes or not now with equal ease, so that my agreement is informed and free.

#### Acceptance Criteria

1. THE Consent_Screen SHALL show the title "Before we begin", the lead sentence and the list of what MindMate never does without any interaction.
2. THE Consent_Screen SHALL offer the collapsed Disclosures "What is saved", "How replies are written", "Who can see it" and "You stay in control" with the design's text.
3. THE Consent_Screen SHALL state in "How replies are written" that recent conversation text goes to an AI service with emails, phone numbers and links masked, that names are not masked, and that a message showing urgent need is answered with a fixed message without the AI.
4. THE Consent_Screen SHALL render "I agree" and "Not now" with the same component variant, size and visual weight, and SHALL render no checkbox and no pre-selected option.
5. WHEN "I agree" is activated, THE Consent_Screen SHALL post `{"consent_type": "data_processing"}` once per burst of activations.
6. WHEN "Not now" is activated, THE Gate SHALL show the declined view, which states that chat is paused, that nothing was saved and that Help now is available, and offers "Read it again".
7. IF saving the consent fails, THEN THE Consent_Screen SHALL show "We couldn't save your choice. Please try again." and keep both buttons available.

### Requirement 25: What I remember

**User Story:** As a student, I want an honest list of the notes I asked MindMate to keep, with easy editing and deleting, so that I know exactly what is kept and why.

#### Acceptance Criteria

1. THE Memory_Screen SHALL render the `h1` "What I remember" and the introduction that the list holds only what the user adds, that MindMate does not fill it from chats, and that replies do not use the list yet.
2. THE Memory_Screen SHALL accept new notes of at most 2,000 characters with a counter from 1,800 characters.
3. THE Memory_Screen SHALL show each note's text with preserved line breaks and the date it was added.
4. WHEN a note is added, THE Memory_Screen SHALL keep focus in the add field, clear it and announce "Added.".
5. WHEN an edit is saved, THE Memory_Screen SHALL return focus to that note's Edit button.
6. WHEN "Delete" is activated, THE Memory_Screen SHALL ask "Delete this note? This can't be undone." inline and delete only after "Yes, delete".
7. WHEN a note is deleted, THE Memory_Screen SHALL move focus to the next note's Edit button, else the previous note's Edit button, else the add field.
8. THE Memory_Screen SHALL render distinct loading, load-error, empty and per-action error states with the design's text.

### Requirement 26: Settings screen

**User Story:** As a student, I want to change language and theme, take my data out, see my agreement and delete my account safely, so that I control my data and my experience.

#### Acceptance Criteria

1. THE Settings_Screen SHALL render the sections Language, Theme, Your data, Your agreement, Account and Delete account, each with a level-2 heading.
2. THE Settings_Screen SHALL offer the Theme_Preference as a radio group with "Match my device", "Dawn (light)" and "Dusk (dark, for night)".
3. WHEN "Download my data" is activated, THE Settings_Screen SHALL download the `GET /v1/export` response as a JSON file named `mindmate-export-<local date YYYY-MM-DD>.json` and announce the result.
4. THE Settings_Screen SHALL show the date the consent was granted and the statement that deleting the account is the way to stop MindMate using the data.
5. WHERE the user is signed in with Supabase, THE Settings_Screen SHALL offer "Sign out".
6. WHILE the typed confirmation in the Delete_Dialog is not `DELETE` after trimming and ignoring case, THE Delete_Dialog SHALL keep "Yes, delete my account" disabled.
7. WHEN the deletion succeeds, THE Settings_Screen SHALL sign the user out, or show the Consent_Screen in the development mode without sign-in, and clear the Chat_Session.
8. IF the deletion fails with 502 or 503, THEN THE Delete_Dialog SHALL show the matching specific message and keep the user signed in.

### Requirement 27: Help now screen

**User Story:** As a student in distress, I want a page that lists only the contacts people added, with tap-to-call, that works even offline after one visit, so that I can reach help quickly and trust what I see.

#### Acceptance Criteria

1. THE Shell SHALL make `/help` reachable in every Gate state, including signed out.
2. THE Help_Screen SHALL render the `h1` "Help now", the provenance line, and one Resource_Card per Crisis_Resource in the order received.
3. THE Resource_Card SHALL render the name, the phone, the URL and the notes exactly as received, and SHALL add no other contact information.
4. WHEN a phone contains at least one digit, THE Resource_Card SHALL render a call link whose `href` is `tel:` followed by an optional leading `+` and the phone's digits, and whose visible text is the call prefix followed by the phone as received.
5. WHEN a URL is an absolute `http` or `https` URL, THE Resource_Card SHALL render it as a link that opens in a new tab with `rel="noopener noreferrer"`.
6. WHEN a URL uses another scheme or cannot be parsed, THE Resource_Card SHALL render it as plain text.
7. WHEN the list is empty, THE Help_Screen SHALL render only "No contacts are listed right now." in addition to the heading and the provenance line.
8. WHERE the build is a development or Sample_Mode build and the list is empty, THE Help_Screen SHALL add a developer notice that release is blocked until people add and check the contacts.
9. IF the request fails and the Crisis_Cache has a list, THEN THE Help_Screen SHALL render the cached list with "Showing the list saved on this device on" and the saved date.
10. IF the request fails and the Crisis_Cache is empty, THEN THE Help_Screen SHALL render "The contact list didn't load." with "Try again", or the offline message while the browser is offline.

### Requirement 28: Localisation, guardrails and the review list

**User Story:** As a maintainer, I want every string in both languages, free of forbidden claims and ready for a native speaker to review, so that the product rules hold in the UI text.

#### Acceptance Criteria

1. THE Locale_Files SHALL keep one file per namespace and language, each with one top-level key equal to its namespace, merged at start by the Language_Module, which skips files whose name starts with `_`.
2. THE Parity_Test SHALL fail WHEN a key exists in one language and not the other, WHEN a `{{variable}}` of a string is missing from the other language's string of the same key, or WHEN a string is empty.
3. IF a string matches a term of `mindmate/backend/tests/fixtures/condition_denylist.txt` or of `src/i18n/denylist.roman_ur.txt` outside a Rule_Key, THEN THE Guardrail_Test SHALL fail and name the key.
4. IF a Rule_Key's English string contains no negation word ("never", "not", "doesn't", "don't") or its Roman Urdu string contains no "nahi", THEN THE Guardrail_Test SHALL fail and name the key.
5. IF a string contains a percent sign, a run of 7 or more digits, a URL or the text "How are you feeling", THEN THE Guardrail_Test SHALL fail and name the key.
6. THE Frontend SHALL render user text, evidence snippets and crisis resource fields as React children, and SHALL pass only app-controlled values (numbers, dates, times, feeling words, versions) to `t()` as interpolation values.
7. THE Locale_Files SHALL contain no crisis wording, no phone number and no URL.
8. THE Review_Marker SHALL contain the status "PENDING HUMAN REVIEW", an empty `reviewed_by` and the path of the Review_List.
9. THE Review_List SHALL list every Roman Urdu string with its key, English text, Roman Urdu text, status and reviewer.
10. THE Review_Test SHALL fail WHEN a Roman Urdu key is missing from the Review_List, WHEN a listed text differs from the Locale_Files, or WHEN a row has neither the status "PENDING HUMAN REVIEW" nor a reviewer name.

### Requirement 29: Accessibility

**User Story:** As a student who uses a keyboard, a screen reader, large text or reduced motion, I want every screen to work for me, so that MindMate is usable whatever my needs.

#### Acceptance Criteria

1. THE Frontend SHALL render exactly one `h1` per screen and use headings in order within it.
2. THE Frontend SHALL implement every control as a native `button`, `a`, `input`, `textarea` or radio input that is reachable and operable with the keyboard.
3. THE Frontend SHALL show a visible focus indicator with at least 3:1 contrast on every focusable element in both themes.
4. THE Frontend SHALL announce new chat turns, Patterns results and confirmations, check-in results and connectivity changes through polite live regions.
5. THE Frontend SHALL convey every state (selection, error, crisis, trend direction, expanded Disclosure, offline) with text or a shape in addition to colour.
6. THE Frontend SHALL size text in rem and keep content and functions available at 200% text size and at a 320-pixel-wide viewport without horizontal scrolling.
7. THE Frontend SHALL make every interactive target at least 24×24 CSS pixels, and every control other than inline text links at least 44×44 CSS pixels.
8. THE A11y_Test SHALL check landmarks, the single `h1`, the skip link, Route_Focus and accessible names on every screen using Testing Library role queries.
9. THE Frontend SHALL add no accessibility-testing dependency.

### Requirement 30: Performance and production build hygiene

**User Story:** As a student on slow mobile data, I want the first screen to load quickly and nothing unnecessary to ship, so that MindMate opens fast and stays lean.

#### Acceptance Criteria

1. THE Decision_Record SHALL record the JS and CSS sizes of `vite build` measured before any change of this spec and after the performance work.
2. THE Shell SHALL load every screen except the Login_Screen and the Consent_Screen with `React.lazy`.
3. THE Frontend SHALL load Recharts only in the Mood_Chart chunk.
4. THE Budget_Check SHALL read `dist/.vite/manifest.json`, compute the minified and gzip size of the entry chunk with its static imports and of every lazy chunk, and fail WHEN a size exceeds `perf-budget.json`.
5. THE `perf-budget.json` limits SHALL equal the measured after-sizes plus 10%, with the entry chunk at most 130 kB gzip and no chunk above 500 kB minified.
6. IF the entry chunk exceeds 130 kB gzip after route and chart splitting, THEN THE Frontend SHALL load `@supabase/supabase-js` with a dynamic import, and THE Decision_Record SHALL record the result.
7. WHERE the mode is `production`, THE Frontend build SHALL set `build.copyPublicDir` to false, so that `mockServiceWorker.js` is not copied.
8. THE Frontend build SHALL write `.vite/manifest.json` and the licence file `.vite/license.md`.
9. IF the licence file does not name both font packages, THEN THE Dist_Check SHALL fail.
10. THE Frontend SHALL request at most four font files of at most 75 kB in total on first load.

### Requirement 31: Quality gates, environment, dependencies and the manual check

**User Story:** As the Owner, I want the work to pass every gate, respect the machine's limits and come with exact steps for my own check, so that it is safe to merge and easy to verify.

#### Acceptance Criteria

1. WHEN the final checkpoint runs, THE Quality_Gates SHALL show every vitest test passing, `eslint .` reporting nothing, `tsc -b` reporting no error, `vite build` exiting 0 within the Budget_Check, `npm audit` reporting 0 vulnerabilities, and pytest and `ruff check` passing in the Backend.
2. THE Frontend SHALL type-check its test files in `tsc -b` through `tsconfig.test.json`.
3. THE Frontend SHALL add exactly the dependencies listed in the design, each pinned to an exact version, and THE Decision_Record SHALL give each a one-line reason and its licence.
4. THE Backend SHALL add no new Python dependency.
5. WHEN an Implementation_Task runs an npm or node command, THE Implementation_Task SHALL first set `TEMP`, `TMP`, `npm_config_cache` and `PLAYWRIGHT_BROWSERS_PATH` to directories on drive D:, run tools through `node_modules\.bin\*.cmd`, use no `npx`, and write long output to a log under `D:\mm-dev\tmp\`.
6. WHEN an Implementation_Task runs pytest, THE Implementation_Task SHALL use `mindmate\backend\.venv\Scripts\python.exe` with `-p no:cacheprovider` and a `--basetemp` under `D:\mm-dev\pytest-tmp\`.
7. THE Implementation_Task SHALL start no development server, SHALL start `vite preview` only through the Screenshot_Harness, SHALL write nothing to drive C:, and SHALL leave all changes uncommitted.
8. THE Manual_Check_Doc SHALL give the PowerShell commands to start the Backend with `APP_ENV=development` and `AUTH_MODE=dev-anonymous` and the Frontend development server with blank Supabase variables, the URL to open, what to check on each screen, both Sample_Triggers, the Sample_Mode command and the release blockers.
9. THE Manual_Check_Doc SHALL list as release blockers: crisis resource rows added and checked by people, the crisis lexicon authored by people, a recorded human review of the fixed crisis wording, human review of the Roman Urdu strings, Owner approval of the pattern policy placeholder values, and a live check that the Backend can read `crisis_resources` as `anon`.
10. IF the Manual_Check_Doc lacks `APP_ENV=development`, `AUTH_MODE=dev-anonymous` or either Sample_Trigger as defined in the Dev_Handlers, THEN THE Manual_Check_Test SHALL fail.
11. WHEN the final checkpoint runs, THE Implementation_Task SHALL copy a curated set of 8 Captures to `mindmate/docs/defense/screens/`.
12. THE Frontend SHALL remove the unused `@/*` path alias from `tsconfig.app.json` and use relative imports.
