/** Helpers shared by the locale checks (parity, guardrails, review list). */
export type Tree = { [key: string]: string | Tree };

/** Dotted path -> string, for every leaf. Keys starting with "_" are skipped at the top level. */
export function flattenLeaves(tree: Tree, prefix = ""): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(tree)) {
    if (!prefix && key.startsWith("_")) continue;
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out[path] = value;
    else Object.assign(out, flattenLeaves(value, path));
  }
  return out;
}

/** Sorted, de-duplicated `{{name}}` placeholders in a string (format suffixes ignored). */
export function placeholders(text: string): string[] {
  const names = [...text.matchAll(/\{\{\s*([^},\s]+)[^}]*\}\}/g)].map((m) => m[1]);
  return [...new Set(names)].sort();
}
