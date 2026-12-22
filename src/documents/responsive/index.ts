import { z } from 'zod';

import { columnWidths, type FixedWidths } from '../blocks/ColumnsContainer/columnWidths';

/**
 * Separate mobile styling for any block, and column rows that stack on phones.
 *
 * A block's `data.responsive` (next to `style` and `props`) holds what differs on a phone:
 *
 * ```json
 * { "hideOnMobile": false, "hideOnDesktop": false,
 *   "mobile": { "padding": {...}, "textAlign": "left", "fontSize": 28, "lineHeight": 1.4, "width": 140 } }
 * ```
 *
 * and a ColumnsContainer's `props.stackOnMobile` (default true) / `props.reverseOnMobile` stack its
 * columns into one on a phone. The exported HTML carries these as `@media` rules in `<head>` (see
 * ../reader/renderToStaticMarkup.tsx); the editor's mobile view applies the same CSS to the canvas
 * (EditorBlockWrapper), so what the editor shows is what a phone gets.
 *
 * Everything here is optional: a document without any of it renders exactly as before on desktop.
 */

const PaddingSchema = z.object({
  top: z.number(),
  bottom: z.number(),
  right: z.number(),
  left: z.number(),
});

export const MobileStyleSchema = z.object({
  padding: PaddingSchema.optional().nullable(),
  textAlign: z.enum(['left', 'center', 'right']).optional().nullable(),
  fontSize: z.number().min(0).optional().nullable(),
  lineHeight: z.number().min(0).optional().nullable(),
  /** Image width in px on mobile */
  width: z.number().min(0).optional().nullable(),
});

export const ResponsiveSchema = z.object({
  hideOnMobile: z.boolean().optional().nullable(),
  hideOnDesktop: z.boolean().optional().nullable(),
  mobile: MobileStyleSchema.optional().nullable(),
});

export type TMobileStyle = z.infer<typeof MobileStyleSchema>;
export type TResponsive = z.infer<typeof ResponsiveSchema>;

/** `schema` (a block's `{ style, props }` object) that also keeps `responsive` */
export function withResponsive<T extends z.ZodRawShape>(schema: z.ZodObject<T>) {
  return schema.extend({ responsive: ResponsiveSchema.optional().nullable() });
}

/** Width at or below which the mobile rules apply: the email's own width plus a little room */
export function mobileBreakpoint(layoutWidth?: number | null): number {
  return (layoutWidth && layoutWidth > 0 ? layoutWidth : 600) + 20;
}

export function getResponsive(data: unknown): TResponsive | null {
  const value = (data as { responsive?: unknown } | null | undefined)?.responsive;
  const parsed = ResponsiveSchema.safeParse(value ?? undefined);
  return parsed.success && parsed.data ? parsed.data : null;
}

function hasMobileStyle(mobile: TMobileStyle | null | undefined): boolean {
  return !!mobile && Object.values(mobile).some((v) => v !== null && v !== undefined);
}

export function hasResponsive(data: unknown): boolean {
  const r = getResponsive(data);
  return !!r && (!!r.hideOnMobile || !!r.hideOnDesktop || hasMobileStyle(r.mobile));
}

type ColumnsProps = {
  stackOnMobile?: boolean | null;
  reverseOnMobile?: boolean | null;
  mobileColumnsPerRow?: number | null;
  mobileFixedWidths?: FixedWidths;
  columnsCount?: number | null;
  columns?: unknown[] | null;
  columnsGap?: number | null;
} | null | undefined;

/** How many of a row's columns sit side by side on a phone: mobileColumnsPerRow when set, else one
 * (stacked) unless stackOnMobile is false (all of them, as on desktop) */
export function mobileColumnsPerRow(props: ColumnsProps): number {
  const count = columnCount(props);
  const set = props?.mobileColumnsPerRow;
  if (set != null && set >= 1) return Math.min(Math.floor(set), count);
  return props?.stackOnMobile === false ? count : 1;
}

/** A row's layout on phones, or null when it looks as on desktop:
 * - stack: one column under another
 * - grid: `perRow` equal columns per line, wrapping (e.g. four columns as 2x2)
 * - row: all columns side by side, with their own widths (`widths`) */
export type MobileColumnsLayout =
  | { kind: 'stack'; perRow: 1 }
  | { kind: 'grid'; perRow: number }
  | { kind: 'row'; perRow: number; widths: string[] };

export function mobileColumnsLayout(props: ColumnsProps): MobileColumnsLayout | null {
  const count = columnCount(props);
  if (count <= 1) return null;
  const perRow = mobileColumnsPerRow(props);
  if (perRow === 1) return { kind: 'stack', perRow: 1 };
  if (perRow < count) return { kind: 'grid', perRow };
  const mobileWidths = props?.mobileFixedWidths;
  if (!mobileWidths || mobileWidths.every((w) => w == null)) return null;
  return { kind: 'row', perRow, widths: columnWidths(mobileWidths, count) };
}

/** Column rows stack on phones (one column per line) unless set otherwise */
export function stacksOnMobile(props: ColumnsProps): boolean {
  return mobileColumnsLayout(props)?.kind === 'stack';
}

export function columnCount(props: ColumnsProps): number {
  return props?.columnsCount ?? props?.columns?.length ?? 3;
}

/** Reversing is offered for two columns (an image on the right on desktop comes first on a phone) */
export function reversesOnMobile(props: ColumnsProps): boolean {
  return stacksOnMobile(props) && !!props?.reverseOnMobile && columnCount(props) === 2;
}

/** The declarations of a block's mobile style, as `{ selector suffix: declarations }` */
function mobileDeclarations(m: TMobileStyle): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  const root: string[] = [];
  if (m.padding) {
    const p = m.padding;
    root.push(`padding:${p.top}px ${p.right}px ${p.bottom}px ${p.left}px !important`);
  }
  if (m.textAlign) root.push(`text-align:${m.textAlign} !important`);
  if (m.fontSize != null) root.push(`font-size:${m.fontSize}px !important`);
  if (m.lineHeight != null) root.push(`line-height:${m.lineHeight} !important`);
  if (root.length) out.push(['', root.join(';')]);
  // Rich text keeps its own paragraph alignment / size inline: those follow the block's mobile values.
  const text: string[] = [];
  if (m.textAlign) text.push(`text-align:${m.textAlign} !important`);
  if (m.fontSize != null) text.push(`font-size:${m.fontSize}px !important`);
  if (m.lineHeight != null) text.push(`line-height:${m.lineHeight} !important`);
  if (text.length) out.push([' p', text.join(';')]);
  if (m.width != null) {
    out.push([' img', `width:${m.width}px !important;max-width:100% !important;height:auto !important`]);
  }
  return out;
}

/** Only the block's mobile style (padding, alignment, sizes) as CSS for `selector`, without visibility:
 * the editor's mobile view, which shows hidden blocks dimmed instead of removing them. */
export function mobileStyleCss(selector: string, data: unknown): string {
  const mobile = getResponsive(data)?.mobile;
  if (!mobile) return '';
  return mobileDeclarations(mobile)
    .map(([suffix, declarations]) => `${selector}${suffix}{${declarations}}`)
    .join('');
}

/** Whether the block is hidden on `device` */
export function hiddenOn(data: unknown, device: 'desktop' | 'mobile'): boolean {
  const r = getResponsive(data);
  if (!r) return false;
  return device === 'mobile' ? !!r.hideOnMobile : !!r.hideOnDesktop && !r.hideOnMobile;
}

/**
 * The phone-only CSS for one block, for `selector` (the block's root element). Hidden on desktop is
 * not here: the renderer writes it inline (HIDE_ON_DESKTOP_STYLE) and this shows it again on phones.
 */
export function blockMobileCss(selector: string, data: unknown): string {
  const r = getResponsive(data);
  if (!r) return '';
  if (r.hideOnMobile) {
    return `${selector}{display:none !important;max-height:0 !important;overflow:hidden !important}`;
  }
  const rules: string[] = [];
  if (r.hideOnDesktop) {
    rules.push(`${selector}{display:block !important;max-height:none !important;overflow:visible !important}`);
  }
  if (r.mobile) {
    for (const [suffix, declarations] of mobileDeclarations(r.mobile)) {
      rules.push(`${selector}${suffix}{${declarations}}`);
    }
  }
  return rules.join('');
}

/** Inline style of a block hidden on desktop (shown again on phones by blockMobileCss) */
export const HIDE_ON_DESKTOP_STYLE = { display: 'none', maxHeight: 0, overflow: 'hidden', msoHide: 'all' } as const;

/** Class names of one column row's parts: its outer wrapper (the block's root, which takes the block's
 * own mobile style), the table, its tbody and tr, and each cell */
export function columnsClassNames(prefix: string) {
  return { wrap: `${prefix}-w`, table: prefix, body: `${prefix}-b`, row: `${prefix}-r`, cell: (i: number) => `${prefix}-${i}` };
}

/** CSS for one column row's phone layout (classes from columnsClassNames(prefix)); `scope` prefixes
 * every selector (e.g. ".preview ") */
export function columnsMobileCss(prefix: string, props: ColumnsProps, scope = ''): string {
  const layout = mobileColumnsLayout(props);
  if (!layout) return '';
  const names = columnsClassNames(prefix);
  const c = {
    table: `${scope}.${names.table}`,
    body: `${scope}.${names.body}`,
    row: `${scope}.${names.row}`,
    cell: (i: number) => `${scope}.${names.cell(i)}`,
  };
  const count = columnCount(props);
  const gap = Math.max(0, props?.columnsGap ?? 0);
  if (layout.kind === 'row') {
    // Still side by side: only the widths change (a stylesheet !important beats the inline width)
    return layout.widths.map((w, i) => `${c.cell(i)}{width:${w} !important;max-width:${w} !important}`).join('');
  }
  if (layout.kind === 'grid') {
    // Cells flow as inline blocks, `perRow` to a line; the gap between lines and, halved, between cells
    const { perRow } = layout;
    const width = `${Number((100 / perRow).toFixed(4))}%`;
    const rules = [`${c.table},${c.body},${c.row}{display:block !important;width:100% !important}`];
    for (let i = 0; i < count; i++) {
      const col = i % perRow;
      const top = i >= perRow ? gap : 0;
      const left = col === 0 ? 0 : gap / 2;
      const right = col === perRow - 1 ? 0 : gap / 2;
      rules.push(
        `${c.cell(i)}{display:inline-block !important;width:${width} !important;max-width:${width} !important;` +
          `vertical-align:top !important;padding:${top}px ${right}px 0 ${left}px !important;box-sizing:border-box}`,
      );
    }
    return rules.join('');
  }
  const reverse = reversesOnMobile(props);
  // Two-column reverse: the row becomes a table and its cells header/footer groups, which swaps them
  const rules = reverse
    ? [`${c.table},${c.body}{display:block !important;width:100% !important}${c.row}{display:table !important;width:100% !important}`]
    : [`${c.table},${c.body},${c.row}{display:block !important;width:100% !important}`];
  for (let i = 0; i < count; i++) {
    const first = reverse ? i === count - 1 : i === 0;
    const display = reverse ? (i === 0 ? 'table-footer-group' : 'table-header-group') : 'block';
    rules.push(
      `${c.cell(i)}{display:${display} !important;width:100% !important;max-width:100% !important;` +
        `padding:${reverse || first || gap === 0 ? 0 : gap}px 0 0 0 !important;box-sizing:border-box}`,
    );
  }
  // Header/footer groups ignore padding: the reversed row's gap is a spacer before the column now second.
  if (reverse && gap > 0) rules.push(`${c.cell(0)}::before{content:"";display:block;height:${gap}px}`);
  return rules.join('');
}

/** Rules every exported email gets on phones: images never overflow the screen */
export function baseMobileCss(scope = ''): string {
  return `${scope}img{max-width:100% !important;height:auto !important}`;
}
