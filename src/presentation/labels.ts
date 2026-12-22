/**
 * The labels the screen says, where they differ from a piece's own title.
 *
 * A piece keeps its text and its title untouched; only what the player reads
 * changes. The mockup the content owner approved calls this "a label, not a
 * text", which is why this is a rule here and not an edit to the piece.
 */

/** Rules for a title that reads differently on screen. */
const RULES: Array<{ matches: (plain: string) => boolean; label: string }> = [
  // لحن البركة: every season's piece is titled with the whole rubric it is sung under,
  // and the deck calls it by its name.
  { matches: plain => plain.startsWith('لحن البركة'), label: 'لحن البركة' },
];

/** A title with its line breaks and repeated spaces flattened, for matching. */
function flat(title: string): string {
  return title.replace(/[\u000b\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/** What the screen says for a piece titled `title`. */
export function displayLabel(title: string | undefined): string {
  const plain = flat(title ?? '');
  if (plain.length === 0) return '';
  for (const rule of RULES) {
    if (rule.matches(plain)) return rule.label;
  }
  return title ?? '';
}
