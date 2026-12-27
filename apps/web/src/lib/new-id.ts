// A unique id for things kept in the browser (cart tabs, lines, toasts). crypto.randomUUID only exists on https and
// localhost, so it is missing when the trial is opened from a phone at http://<computer's address>.
export function newId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}
