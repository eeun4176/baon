/*
 * i18n.ts · On-screen text. Baon is English only; text is still wrapped in tr() so a language can be
 * added later without touching every screen. {0}, {1}… are filled from the extra arguments.
 * A word with two meanings may carry a note after "|" with no space after it (e.g. "Save|savings tab"):
 * only the part before it shows. A " | " with spaces (page titles) is ordinary text.
 * i18n.test.ts checks that every tr() call uses a plain text, so it stays easy to translate.
 */

/** Locale for dates and numbers. */
export const LOCALE = 'en-US'

/** Fills {0}, {1}… in `text` with `args` (and drops a '|note'). */
export function tr(text: string, ...args: unknown[]): string {
  const s = text.replace(/\|\S.*$/s, '') // drop a '|note' (a ' | ' with spaces is real text)
  return args.length ? s.replace(/\{(\d+)\}/g, (m, i: string) => (Number(i) < args.length ? String(args[Number(i)]) : m)) : s
}
