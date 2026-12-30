/**
 * Contrast pair definitions for the Sukoon design system.
 *
 * Every pair is derived from the "Contrast proof" table in design.md.
 * Minimum ratios:
 *   - 4.5 for text pairs (WCAG AA normal text)
 *   - 3.0 for UI pairs (component boundaries, focus indicators)
 *
 * Both Dawn (light) and Dusk (dark) values must pass their respective minRatio.
 */

export interface ContrastPair {
  /** Human-readable label for failure messages */
  name: string;
  /** The foreground CSS token name (--sk-<fgToken>) */
  fgToken: string;
  /** The background CSS token name (--sk-<bgToken>) */
  bgToken: string;
  /** Minimum WCAG contrast ratio required */
  minRatio: number;
  /** Which theme this pair applies to */
  theme: "dawn" | "dusk";
}

// ── Text pairs (minRatio 4.5) ────────────────────────────────────────────────
// ink on seven surfaces (Dawn)
const inkSurfacesDawn: ContrastPair[] = [
  { name: "Dawn ink on paper",        fgToken: "ink", bgToken: "paper",        minRatio: 4.5, theme: "dawn" },
  { name: "Dawn ink on raised",       fgToken: "ink", bgToken: "raised",       minRatio: 4.5, theme: "dawn" },
  { name: "Dawn ink on sunken",       fgToken: "ink", bgToken: "sunken",       minRatio: 4.5, theme: "dawn" },
  { name: "Dawn ink on you",          fgToken: "ink", bgToken: "you",          minRatio: 4.5, theme: "dawn" },
  { name: "Dawn ink on clay-tint",    fgToken: "ink", bgToken: "clay-tint",    minRatio: 4.5, theme: "dawn" },
  { name: "Dawn ink on sage-tint",    fgToken: "ink", bgToken: "sage-tint",    minRatio: 4.5, theme: "dawn" },
  { name: "Dawn ink on saffron-tint", fgToken: "ink", bgToken: "saffron-tint", minRatio: 4.5, theme: "dawn" },
];

// ink on seven surfaces (Dusk)
const inkSurfacesDusk: ContrastPair[] = [
  { name: "Dusk ink on paper",        fgToken: "ink", bgToken: "paper",        minRatio: 4.5, theme: "dusk" },
  { name: "Dusk ink on raised",       fgToken: "ink", bgToken: "raised",       minRatio: 4.5, theme: "dusk" },
  { name: "Dusk ink on sunken",       fgToken: "ink", bgToken: "sunken",       minRatio: 4.5, theme: "dusk" },
  { name: "Dusk ink on you",          fgToken: "ink", bgToken: "you",          minRatio: 4.5, theme: "dusk" },
  { name: "Dusk ink on clay-tint",    fgToken: "ink", bgToken: "clay-tint",    minRatio: 4.5, theme: "dusk" },
  { name: "Dusk ink on sage-tint",    fgToken: "ink", bgToken: "sage-tint",    minRatio: 4.5, theme: "dusk" },
  { name: "Dusk ink on saffron-tint", fgToken: "ink", bgToken: "saffron-tint", minRatio: 4.5, theme: "dusk" },
];

// ink-muted on seven surfaces (Dawn)
const inkMutedSurfacesDawn: ContrastPair[] = [
  { name: "Dawn ink-muted on paper",        fgToken: "ink-muted", bgToken: "paper",        minRatio: 4.5, theme: "dawn" },
  { name: "Dawn ink-muted on raised",       fgToken: "ink-muted", bgToken: "raised",       minRatio: 4.5, theme: "dawn" },
  { name: "Dawn ink-muted on sunken",       fgToken: "ink-muted", bgToken: "sunken",       minRatio: 4.5, theme: "dawn" },
  { name: "Dawn ink-muted on you",          fgToken: "ink-muted", bgToken: "you",          minRatio: 4.5, theme: "dawn" },
  { name: "Dawn ink-muted on clay-tint",    fgToken: "ink-muted", bgToken: "clay-tint",    minRatio: 4.5, theme: "dawn" },
  { name: "Dawn ink-muted on sage-tint",    fgToken: "ink-muted", bgToken: "sage-tint",    minRatio: 4.5, theme: "dawn" },
  { name: "Dawn ink-muted on saffron-tint", fgToken: "ink-muted", bgToken: "saffron-tint", minRatio: 4.5, theme: "dawn" },
];

// ink-muted on seven surfaces (Dusk)
const inkMutedSurfacesDusk: ContrastPair[] = [
  { name: "Dusk ink-muted on paper",        fgToken: "ink-muted", bgToken: "paper",        minRatio: 4.5, theme: "dusk" },
  { name: "Dusk ink-muted on raised",       fgToken: "ink-muted", bgToken: "raised",       minRatio: 4.5, theme: "dusk" },
  { name: "Dusk ink-muted on sunken",       fgToken: "ink-muted", bgToken: "sunken",       minRatio: 4.5, theme: "dusk" },
  { name: "Dusk ink-muted on you",          fgToken: "ink-muted", bgToken: "you",          minRatio: 4.5, theme: "dusk" },
  { name: "Dusk ink-muted on clay-tint",    fgToken: "ink-muted", bgToken: "clay-tint",    minRatio: 4.5, theme: "dusk" },
  { name: "Dusk ink-muted on sage-tint",    fgToken: "ink-muted", bgToken: "sage-tint",    minRatio: 4.5, theme: "dusk" },
  { name: "Dusk ink-muted on saffron-tint", fgToken: "ink-muted", bgToken: "saffron-tint", minRatio: 4.5, theme: "dusk" },
];

// primary on seven surfaces (Dawn)
const primarySurfacesDawn: ContrastPair[] = [
  { name: "Dawn primary on paper",        fgToken: "primary", bgToken: "paper",        minRatio: 4.5, theme: "dawn" },
  { name: "Dawn primary on raised",       fgToken: "primary", bgToken: "raised",       minRatio: 4.5, theme: "dawn" },
  { name: "Dawn primary on sunken",       fgToken: "primary", bgToken: "sunken",       minRatio: 4.5, theme: "dawn" },
  { name: "Dawn primary on you",          fgToken: "primary", bgToken: "you",          minRatio: 4.5, theme: "dawn" },
  { name: "Dawn primary on clay-tint",    fgToken: "primary", bgToken: "clay-tint",    minRatio: 4.5, theme: "dawn" },
  { name: "Dawn primary on sage-tint",    fgToken: "primary", bgToken: "sage-tint",    minRatio: 4.5, theme: "dawn" },
  { name: "Dawn primary on saffron-tint", fgToken: "primary", bgToken: "saffron-tint", minRatio: 4.5, theme: "dawn" },
];

// primary on seven surfaces (Dusk)
const primarySurfacesDusk: ContrastPair[] = [
  { name: "Dusk primary on paper",        fgToken: "primary", bgToken: "paper",        minRatio: 4.5, theme: "dusk" },
  { name: "Dusk primary on raised",       fgToken: "primary", bgToken: "raised",       minRatio: 4.5, theme: "dusk" },
  { name: "Dusk primary on sunken",       fgToken: "primary", bgToken: "sunken",       minRatio: 4.5, theme: "dusk" },
  { name: "Dusk primary on you",          fgToken: "primary", bgToken: "you",          minRatio: 4.5, theme: "dusk" },
  { name: "Dusk primary on clay-tint",    fgToken: "primary", bgToken: "clay-tint",    minRatio: 4.5, theme: "dusk" },
  { name: "Dusk primary on sage-tint",    fgToken: "primary", bgToken: "sage-tint",    minRatio: 4.5, theme: "dusk" },
  { name: "Dusk primary on saffron-tint", fgToken: "primary", bgToken: "saffron-tint", minRatio: 4.5, theme: "dusk" },
];

// on-primary (Dawn)
const onPrimaryDawn: ContrastPair[] = [
  { name: "Dawn on-primary on primary",        fgToken: "on-primary", bgToken: "primary",        minRatio: 4.5, theme: "dawn" },
  { name: "Dawn on-primary on primary-strong", fgToken: "on-primary", bgToken: "primary-strong", minRatio: 4.5, theme: "dawn" },
];

// on-primary (Dusk)
const onPrimaryDusk: ContrastPair[] = [
  { name: "Dusk on-primary on primary",        fgToken: "on-primary", bgToken: "primary",        minRatio: 4.5, theme: "dusk" },
  { name: "Dusk on-primary on primary-strong", fgToken: "on-primary", bgToken: "primary-strong", minRatio: 4.5, theme: "dusk" },
];

// clay text (Dawn + Dusk)
const clayTextPairs: ContrastPair[] = [
  { name: "Dawn clay on paper",     fgToken: "clay", bgToken: "paper",     minRatio: 4.5, theme: "dawn" },
  { name: "Dawn clay on raised",    fgToken: "clay", bgToken: "raised",    minRatio: 4.5, theme: "dawn" },
  { name: "Dawn clay on clay-tint", fgToken: "clay", bgToken: "clay-tint", minRatio: 4.5, theme: "dawn" },
  { name: "Dusk clay on paper",     fgToken: "clay", bgToken: "paper",     minRatio: 4.5, theme: "dusk" },
  { name: "Dusk clay on raised",    fgToken: "clay", bgToken: "raised",    minRatio: 4.5, theme: "dusk" },
  { name: "Dusk clay on clay-tint", fgToken: "clay", bgToken: "clay-tint", minRatio: 4.5, theme: "dusk" },
];

// sage text (Dawn + Dusk)
const sageTextPairs: ContrastPair[] = [
  { name: "Dawn sage on paper",     fgToken: "sage", bgToken: "paper",     minRatio: 4.5, theme: "dawn" },
  { name: "Dawn sage on raised",    fgToken: "sage", bgToken: "raised",    minRatio: 4.5, theme: "dawn" },
  { name: "Dawn sage on sage-tint", fgToken: "sage", bgToken: "sage-tint", minRatio: 4.5, theme: "dawn" },
  { name: "Dusk sage on paper",     fgToken: "sage", bgToken: "paper",     minRatio: 4.5, theme: "dusk" },
  { name: "Dusk sage on raised",    fgToken: "sage", bgToken: "raised",    minRatio: 4.5, theme: "dusk" },
  { name: "Dusk sage on sage-tint", fgToken: "sage", bgToken: "sage-tint", minRatio: 4.5, theme: "dusk" },
];

// saffron-ink (Dawn + Dusk)
const saffronInkPairs: ContrastPair[] = [
  { name: "Dawn saffron-ink on saffron-tint", fgToken: "saffron-ink", bgToken: "saffron-tint", minRatio: 4.5, theme: "dawn" },
  { name: "Dusk saffron-ink on saffron-tint", fgToken: "saffron-ink", bgToken: "saffron-tint", minRatio: 4.5, theme: "dusk" },
];

// on-crisis / crisis (Dawn + Dusk)
const crisisTextPairs: ContrastPair[] = [
  { name: "Dawn on-crisis on crisis",        fgToken: "on-crisis", bgToken: "crisis",        minRatio: 4.5, theme: "dawn" },
  { name: "Dawn on-crisis on crisis-raised", fgToken: "on-crisis", bgToken: "crisis-raised", minRatio: 4.5, theme: "dawn" },
  { name: "Dawn crisis on on-crisis",        fgToken: "crisis",    bgToken: "on-crisis",     minRatio: 4.5, theme: "dawn" },
  { name: "Dusk on-crisis on crisis",        fgToken: "on-crisis", bgToken: "crisis",        minRatio: 4.5, theme: "dusk" },
  { name: "Dusk on-crisis on crisis-raised", fgToken: "on-crisis", bgToken: "crisis-raised", minRatio: 4.5, theme: "dusk" },
  { name: "Dusk crisis on on-crisis",        fgToken: "crisis",    bgToken: "on-crisis",     minRatio: 4.5, theme: "dusk" },
];

// ── UI pairs (minRatio 3.0) ──────────────────────────────────────────────────
// line-strong on seven surfaces (Dawn)
const lineStrongDawn: ContrastPair[] = [
  { name: "Dawn line-strong on paper",        fgToken: "line-strong", bgToken: "paper",        minRatio: 3.0, theme: "dawn" },
  { name: "Dawn line-strong on raised",       fgToken: "line-strong", bgToken: "raised",       minRatio: 3.0, theme: "dawn" },
  { name: "Dawn line-strong on sunken",       fgToken: "line-strong", bgToken: "sunken",       minRatio: 3.0, theme: "dawn" },
  { name: "Dawn line-strong on you",          fgToken: "line-strong", bgToken: "you",          minRatio: 3.0, theme: "dawn" },
  { name: "Dawn line-strong on clay-tint",    fgToken: "line-strong", bgToken: "clay-tint",    minRatio: 3.0, theme: "dawn" },
  { name: "Dawn line-strong on sage-tint",    fgToken: "line-strong", bgToken: "sage-tint",    minRatio: 3.0, theme: "dawn" },
  { name: "Dawn line-strong on saffron-tint", fgToken: "line-strong", bgToken: "saffron-tint", minRatio: 3.0, theme: "dawn" },
];

// line-strong on seven surfaces (Dusk)
const lineStrongDusk: ContrastPair[] = [
  { name: "Dusk line-strong on paper",        fgToken: "line-strong", bgToken: "paper",        minRatio: 3.0, theme: "dusk" },
  { name: "Dusk line-strong on raised",       fgToken: "line-strong", bgToken: "raised",       minRatio: 3.0, theme: "dusk" },
  { name: "Dusk line-strong on sunken",       fgToken: "line-strong", bgToken: "sunken",       minRatio: 3.0, theme: "dusk" },
  { name: "Dusk line-strong on you",          fgToken: "line-strong", bgToken: "you",          minRatio: 3.0, theme: "dusk" },
  { name: "Dusk line-strong on clay-tint",    fgToken: "line-strong", bgToken: "clay-tint",    minRatio: 3.0, theme: "dusk" },
  { name: "Dusk line-strong on sage-tint",    fgToken: "line-strong", bgToken: "sage-tint",    minRatio: 3.0, theme: "dusk" },
  { name: "Dusk line-strong on saffron-tint", fgToken: "line-strong", bgToken: "saffron-tint", minRatio: 3.0, theme: "dusk" },
];

// primary focus ring / selected border on paper/raised/sunken (Dawn + Dusk)
const primaryUiPairs: ContrastPair[] = [
  { name: "Dawn primary (UI) on paper",  fgToken: "primary", bgToken: "paper",  minRatio: 3.0, theme: "dawn" },
  { name: "Dawn primary (UI) on raised", fgToken: "primary", bgToken: "raised", minRatio: 3.0, theme: "dawn" },
  { name: "Dawn primary (UI) on sunken", fgToken: "primary", bgToken: "sunken", minRatio: 3.0, theme: "dawn" },
  { name: "Dusk primary (UI) on paper",  fgToken: "primary", bgToken: "paper",  minRatio: 3.0, theme: "dusk" },
  { name: "Dusk primary (UI) on raised", fgToken: "primary", bgToken: "raised", minRatio: 3.0, theme: "dusk" },
  { name: "Dusk primary (UI) on sunken", fgToken: "primary", bgToken: "sunken", minRatio: 3.0, theme: "dusk" },
];

// crisis-edge on paper
const crisisEdgePairs: ContrastPair[] = [
  { name: "Dawn crisis-edge on paper", fgToken: "crisis-edge", bgToken: "paper", minRatio: 3.0, theme: "dawn" },
  { name: "Dusk crisis-edge on paper", fgToken: "crisis-edge", bgToken: "paper", minRatio: 3.0, theme: "dusk" },
];

// on-crisis focus ring / button on crisis / crisis-raised (Dawn + Dusk)
const onCrisisUiPairs: ContrastPair[] = [
  { name: "Dawn on-crisis (UI) on crisis",        fgToken: "on-crisis", bgToken: "crisis",        minRatio: 3.0, theme: "dawn" },
  { name: "Dawn on-crisis (UI) on crisis-raised", fgToken: "on-crisis", bgToken: "crisis-raised", minRatio: 3.0, theme: "dawn" },
  { name: "Dusk on-crisis (UI) on crisis",        fgToken: "on-crisis", bgToken: "crisis",        minRatio: 3.0, theme: "dusk" },
  { name: "Dusk on-crisis (UI) on crisis-raised", fgToken: "on-crisis", bgToken: "crisis-raised", minRatio: 3.0, theme: "dusk" },
];

// ── Exported array ───────────────────────────────────────────────────────────
export const contrastPairs: ContrastPair[] = [
  ...inkSurfacesDawn,
  ...inkSurfacesDusk,
  ...inkMutedSurfacesDawn,
  ...inkMutedSurfacesDusk,
  ...primarySurfacesDawn,
  ...primarySurfacesDusk,
  ...onPrimaryDawn,
  ...onPrimaryDusk,
  ...clayTextPairs,
  ...sageTextPairs,
  ...saffronInkPairs,
  ...crisisTextPairs,
  ...lineStrongDawn,
  ...lineStrongDusk,
  ...primaryUiPairs,
  ...crisisEdgePairs,
  ...onCrisisUiPairs,
];
