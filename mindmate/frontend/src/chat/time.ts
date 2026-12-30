/** Short local time such as "10:42 pm". Roman Urdu uses the same Latin digits. */
export function formatTime(at: number): string {
  return new Date(at).toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" });
}
