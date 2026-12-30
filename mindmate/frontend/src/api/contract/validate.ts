/**
 * Dependency-free validator for the JSON Schema subset FastAPI emits.
 * Design: .kiro/specs/frontend-experience/design.md "Contract check".
 *
 * Supported: $ref (#/components/schemas/*), type (string or array, incl. "null"),
 * anyOf, oneOf, allOf, enum, const, properties, required, items,
 * additionalProperties, format date / date-time. An object schema with
 * `properties` and no `additionalProperties` is closed.
 */

export type ErrorKind = "missing" | "unexpected" | "type" | "enum" | "format" | "ref";

export interface ValidationError {
  path: string;
  kind: ErrorKind;
  message: string;
}

export interface Schema {
  $ref?: string;
  type?: string | string[];
  anyOf?: Schema[];
  oneOf?: Schema[];
  allOf?: Schema[];
  enum?: unknown[];
  const?: unknown;
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  additionalProperties?: boolean | Schema;
  format?: string;
}

export interface Contract {
  paths: Record<string, Record<string, Operation>>;
  components?: { schemas?: Record<string, Schema> };
  "x-mindmate-export-keys"?: string[];
}

interface Operation {
  requestBody?: { content?: Record<string, { schema?: Schema }> };
  responses?: Record<string, { content?: Record<string, { schema?: Schema }> }>;
}

const REF_PREFIX = "#/components/schemas/";
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

function jsonType(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}

function matchesType(type: string, value: unknown): boolean {
  switch (type) {
    case "integer":
      return typeof value === "number" && Number.isInteger(value);
    case "number":
      return typeof value === "number" && Number.isFinite(value);
    default:
      return jsonType(value) === type;
  }
}

function validDate(text: string): boolean {
  const m = DATE.exec(text);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

function resolve(
  contract: Contract,
  schema: Schema,
  path: string,
): { schema: Schema } | { error: ValidationError } {
  let current = schema;
  for (let hops = 0; current.$ref !== undefined; hops++) {
    const ref = current.$ref;
    const target = ref.startsWith(REF_PREFIX)
      ? contract.components?.schemas?.[ref.slice(REF_PREFIX.length)]
      : undefined;
    if (!target || hops > 20) {
      return { error: { path, kind: "ref", message: `cannot resolve ${ref}` } };
    }
    current = target;
  }
  return { schema: current };
}

function declaredKeys(contract: Contract, schema: Schema): string[] {
  const r = resolve(contract, schema, "");
  if ("error" in r) return [];
  const keys = Object.keys(r.schema.properties ?? {});
  for (const part of r.schema.allOf ?? []) keys.push(...declaredKeys(contract, part));
  return keys;
}

function check(
  contract: Contract,
  input: Schema,
  value: unknown,
  path: string,
  extraKeys: readonly string[],
): ValidationError[] {
  const resolved = resolve(contract, input, path);
  if ("error" in resolved) return [resolved.error];
  const schema = resolved.schema;
  const errors: ValidationError[] = [];

  if (schema.allOf) {
    const siblings = schema.allOf.flatMap((s) => declaredKeys(contract, s));
    for (const part of schema.allOf) {
      errors.push(...check(contract, part, value, path, [...extraKeys, ...siblings]));
    }
  }
  for (const key of ["anyOf", "oneOf"] as const) {
    const branches = schema[key];
    if (!branches) continue;
    const results = branches.map((b) => check(contract, b, value, path, extraKeys));
    const passing = results.filter((r) => r.length === 0).length;
    if (passing === 0) {
      // Report the closest branch (fewest errors) so the message stays useful.
      errors.push(...results.reduce((a, b) => (b.length < a.length ? b : a)));
    } else if (key === "oneOf" && passing > 1) {
      errors.push({ path, kind: "type", message: "matches more than one oneOf branch" });
    }
  }

  if ("const" in schema && JSON.stringify(schema.const) !== JSON.stringify(value)) {
    errors.push({ path, kind: "enum", message: `expected const ${JSON.stringify(schema.const)}` });
  }
  if (schema.enum && !schema.enum.some((v) => JSON.stringify(v) === JSON.stringify(value))) {
    errors.push({ path, kind: "enum", message: `${JSON.stringify(value)} is not in the enum` });
  }

  if (schema.type !== undefined) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!types.some((t) => matchesType(t, value))) {
      errors.push({
        path,
        kind: "type",
        message: `expected ${types.join(" | ")}, got ${jsonType(value)}`,
      });
      return errors;
    }
  }

  if (typeof value === "string" && schema.format === "date" && !validDate(value)) {
    errors.push({ path, kind: "format", message: `"${value}" is not a date` });
  }
  if (typeof value === "string" && schema.format === "date-time") {
    if (!DATE_TIME.test(value) || Number.isNaN(Date.parse(value))) {
      errors.push({ path, kind: "format", message: `"${value}" is not a date-time` });
    }
  }

  if (Array.isArray(value) && schema.items) {
    value.forEach((item, i) =>
      errors.push(...check(contract, schema.items as Schema, item, `${path}[${i}]`, [])),
    );
  }

  if (jsonType(value) === "object" && (schema.properties || schema.additionalProperties)) {
    const obj = value as Record<string, unknown>;
    const props = schema.properties ?? {};
    for (const name of schema.required ?? []) {
      if (!(name in obj)) errors.push({ path: `${path}.${name}`, kind: "missing", message: "required" });
    }
    for (const [name, v] of Object.entries(obj)) {
      if (name in props) {
        errors.push(...check(contract, props[name], v, `${path}.${name}`, []));
      } else if (typeof schema.additionalProperties === "object") {
        errors.push(...check(contract, schema.additionalProperties, v, `${path}.${name}`, []));
      } else if (schema.additionalProperties !== true && !extraKeys.includes(name)) {
        // Closed unless additionalProperties is declared.
        if (schema.properties) {
          errors.push({ path: `${path}.${name}`, kind: "unexpected", message: "not declared" });
        }
      }
    }
  }
  return errors;
}

/** Validate `value` against `schema`; an empty array means it conforms. */
export function validate(contract: Contract, schema: Schema, value: unknown): ValidationError[] {
  return check(contract, schema, value, "$", []);
}

/** Find the operation for a method and a concrete path or `:param` path ({param} templates match any segment). */
export function findOperation(
  contract: Contract,
  method: string,
  concretePath: string,
): Operation | undefined {
  const segments = concretePath.split("?")[0].split("/");
  for (const [template, ops] of Object.entries(contract.paths)) {
    const parts = template.split("/");
    if (parts.length !== segments.length) continue;
    const same = parts.every((p, i) => /^(\{.+\}|:.+)$/.test(p) || /^(\{.+\}|:.+)$/.test(segments[i]) || p === segments[i]);
    const op = ops[method.toLowerCase()];
    if (same && op) return op;
  }
  return undefined;
}

export function responseSchema(op: Operation, status: number): Schema | undefined {
  return op.responses?.[String(status)]?.content?.["application/json"]?.schema;
}

export function requestSchema(op: Operation): Schema | undefined {
  return op.requestBody?.content?.["application/json"]?.schema;
}
