/**
 * How wide each column of a ColumnsContainer is, from props.fixedWidths (4 slots, null = no width set).
 *
 * - Percentages (every set width <= 100): a set column keeps its width, except the widest one, which takes
 *   whatever the others leave so the row fills 100%; unset columns split what the set ones leave.
 * - px (any set width > 100): set columns keep their px width, unset ones share the row equally.
 * - Nothing set, every share equal, or no room left for unset columns: equal shares.
 *
 * monto-email-block-columns-container's own calculation gave every column tied for widest the
 * remainder ([50, 50] drew two 100% columns) and unset columns an equal share of the whole row
 * ([30, null] drew 30% and 50%). The export (reader) uses `columnWidths`; the editor hands the monto
 * component `montoFixedWidths`, widths its calculation turns into the same result.
 */
export type FixedWidths = Array<number | null | undefined> | null | undefined;

/** Smallest share left for an unset column next to percentage columns before falling back to equal shares */
const MIN_UNSET_PERCENT = 5;

const equalShares = (count: number): string[] => {
  const share = 100 / count;
  return Array.from({ length: count }, (_, i) => `${(i === count - 1 ? 100 - share * (count - 1) : share).toFixed(2)}%`);
};

/** Each column's percentage (numbers summing to 100), or null when the row splits equally or uses px */
function percentages(fixedWidths: FixedWidths, count: number): number[] | null {
  const widths = Array.from({ length: count }, (_, i) => fixedWidths?.[i] ?? null);
  const set = widths.filter((w): w is number => w != null);
  if (set.length === 0 || set.some((w) => w > 100)) return null;
  const unset = count - set.length;
  if (unset > 0) {
    const left = 100 - set.reduce((sum, w) => sum + w, 0);
    if (left < unset * MIN_UNSET_PERCENT) return null;
    const filled = widths.map((w) => w ?? left / unset);
    return filled.every((w) => w === filled[0]) ? null : filled;
  }
  if (set.every((w) => w === set[0])) return null;
  const widest = set.indexOf(Math.max(...set));
  const others = set.reduce((sum, w, i) => (i === widest ? sum : sum + w), 0);
  if (others >= 100) return null;
  return set.map((w, i) => (i === widest ? 100 - others : w));
}

/** CSS width of each of the row's `count` columns */
export function columnWidths(fixedWidths: FixedWidths, count: number): string[] {
  const percents = percentages(fixedWidths, count);
  if (percents) return percents.map((p) => `${Number(p.toFixed(2))}%`);
  const set = Array.from({ length: count }, (_, i) => fixedWidths?.[i] ?? null);
  if (set.some((w) => w != null && w > 100)) {
    const equal = equalShares(count);
    return set.map((w, i) => (w != null ? `${w}px` : equal[i]));
  }
  return equalShares(count);
}

/**
 * fixedWidths for the monto component, so it draws the widths `columnWidths` gives: the widest column
 * alone at the top (a tie is broken by 0.01%) and every column set, or nothing set for equal shares.
 */
export function montoFixedWidths(fixedWidths: FixedWidths, count: number): FixedWidths {
  const percents = percentages(fixedWidths, count);
  if (!percents) {
    const set = Array.from({ length: count }, (_, i) => fixedWidths?.[i] ?? null);
    return set.some((w) => w != null && w > 100) ? fixedWidths : null;
  }
  const rounded = percents.map((p) => Math.round(p * 100) / 100);
  const top = Math.max(...rounded);
  const first = rounded.indexOf(top);
  const ties = rounded.filter((p, i) => p === top && i !== first).length;
  const out = rounded.map((p, i) => (p === top && i !== first ? Math.round((p - 0.01) * 100) / 100 : p));
  out[first] = Math.round((top + ties * 0.01) * 100) / 100;
  return [...out, null, null, null, null].slice(0, 4);
}
