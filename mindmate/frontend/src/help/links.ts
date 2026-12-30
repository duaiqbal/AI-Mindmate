/** `tel:` href for a phone as entered by people: optional leading "+" and the digits. Null when it has no digit. */
export function telHref(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (digits === "") return null;
  return "tel:" + (phone.trim().startsWith("+") ? "+" : "") + digits;
}

/** The URL exactly as given when it is an absolute http(s) URL; otherwise null (render as plain text). */
export function safeWebUrl(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? url.trim() : null;
  } catch {
    return null;
  }
}
