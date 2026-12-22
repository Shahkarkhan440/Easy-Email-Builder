import { BASE_VARIABLE_GROUPS } from '../../src/documents/blocks/Text/variableCatalog';

const builtInVariables = BASE_VARIABLE_GROUPS.flatMap((g) => g.items)
  .map((it) => (it.kind === 'builtin' ? `{%${it.name}%}` : `{{${it.name}}}`))
  .join(', ');

/** Reference for writing templates, returned by `get_block_reference` and served as a resource */
export const BLOCK_REFERENCE = `# Easy Email Builder template format

Write templates in the **tree format** and pass them to \`build_email\`:

\`\`\`json
{
  "layout": { "backdropColor": "#F4F4F5", "canvasColor": "#FFFFFF", "textColor": "#111827", "fontFamily": "MODERN_SANS", "borderRadius": 8, "width": 600 },
  "header": "header-centered-logo",
  "footer": "footer-simple",
  "blocks": [
    { "type": "Heading", "props": { "text": "Hi {{first_name}}", "level": "h1" }, "style": { "textAlign": "center", "padding": { "top": 32, "bottom": 8, "left": 24, "right": 24 } } },
    { "type": "Text", "props": { "message": "Thanks for joining.\\nYour account is ready." }, "style": { "fontSize": 16, "padding": { "top": 8, "bottom": 16, "left": 24, "right": 24 } } },
    { "type": "Button", "props": { "text": "Get started", "url": "https://example.com", "buttonBackgroundColor": "#4F46E5", "buttonTextColor": "#FFFFFF", "buttonStyle": "rounded", "size": "medium" }, "style": { "textAlign": "center", "padding": { "top": 16, "bottom": 32, "left": 24, "right": 24 } } }
  ]
}
\`\`\`

- \`header\` / \`footer\` (optional): a built-in id from \`list_templates\`, or \`{ "style": {...}, "blocks": [...] }\`.
- Every block is \`{ "type", "style"?, "props"?, "responsive"? }\`. \`Container\` adds \`"children": [blocks]\`; \`ColumnsContainer\` adds \`"columns": [[blocks], [blocks]]\` (1-4 columns).
- \`build_email\` also accepts the flat editor document (block id → \`{ type, data: { style, props } }\` with \`root\` as the EmailLayout), e.g. a document returned earlier.

## Shared values
- Colors: 6-digit hex only, e.g. \`"#1F2937"\` (no names, no 3-digit hex, no rgba).
- \`padding\`: \`{ "top": n, "bottom": n, "left": n, "right": n }\` in px (all four required).
- \`fontFamily\`: MODERN_SANS, BOOK_SANS, ORGANIC_SANS, GEOMETRIC_SANS, HEAVY_SANS, ROUNDED_SANS, MODERN_SERIF, BOOK_SERIF, MONOSPACE.
- \`textAlign\`: left | center | right. \`fontWeight\`: bold | normal.
- Email canvas is 600px wide by default; keep image widths ≤ 600 (≤ 552 with 24px side padding).

## Blocks
**Heading** — style: color, backgroundColor, fontFamily, fontWeight, textAlign, padding. props: \`text\` (plain text), \`level\`: h1 (32px) | h2 (24px) | h3 (20px).

**Text** — style: color, backgroundColor, fontSize, fontFamily, fontWeight, fontStyle (normal|italic), textDecoration, lineHeight (e.g. 1.5), letterSpacing, textAlign, padding. Content, pick one:
- \`message\`: plain text; \`\\n\` starts a new paragraph, an empty line is a blank paragraph.
- \`html\`: rich text, \`<div style="margin:0;padding:0;"><p style="margin:0;">…</p></div>\`. Allowed tags: p, br, a, b, strong, em, i, u, span, div; attributes: style, title, href, target. Use \`<a href="…" style="color:#4F46E5;">\` for links.

**Button** — style: backgroundColor (area behind the button), fontSize, fontFamily, fontWeight, textAlign, padding. props: text, url, buttonBackgroundColor, buttonTextColor, buttonStyle (rectangle | rounded | pill), size (x-small | small | medium | large), fullWidth (bool).

**Image** — style: padding, backgroundColor, textAlign. props: url (https), alt, width (px number), height (px number, optional), linkHref, contentAlignment (top | middle | bottom; for columns).

**Video** — style: padding, backgroundColor, textAlign. props: url, alt, width / height (strings, e.g. "100%"), linkHref, autoplay, loop, muted, controls. Most email clients do not play video; it renders as a thumbnail link.

**Divider** — style: backgroundColor, padding. props: lineColor, lineHeight (px).

**Spacer** — props: height (px).

**Socials** — style: backgroundColor, textAlign, padding. props: platforms (array of facebook, instagram, x, tiktok, youtube, whatsapp, threads, linkedin, discord, snapchat, telegram, reddit, twitch), iconStyle (standard, origin-colorful, no-border-black, no-border-white, with-border-black, with-border-white, with-border-line-colorful, with-border-line-black, with-border-line-white), iconSize (px), socials: [{ platform, url }] (one per platform).

**Html** — raw HTML for anything the other blocks can't do. style: color, backgroundColor, fontFamily, fontSize, textAlign, padding. props: contents (HTML string). Prefer the other blocks; they render consistently across email clients.

**Container** — groups blocks with a shared background. style: backgroundColor, borderColor, borderRadius, padding. \`children\`: blocks.

**ColumnsContainer** — side-by-side columns. style: backgroundColor, padding. props: columnsGap (px), contentAlignment (top | middle | bottom | stretch), fixedWidths ([n|null, n|null, n|null, n|null], null = equal share; when all set values are ≤ 100 they are percentages, e.g. [30, 70], otherwise px), stackOnMobile (bool, default true: on phones the columns show one under another, the gap between them), reverseOnMobile (bool, two columns only: the second column comes first when stacked), mobileColumnsPerRow (1-4: columns per line on phones, e.g. 2 lays four columns out as 2x2; overrides stackOnMobile), mobileFixedWidths (like fixedWidths, for phones when the columns stay side by side, e.g. stackOnMobile: false with mobileFixedWidths [50, 50, null, null] for a 70/30 desktop row). \`columns\`: 1-4 arrays of blocks. Set stackOnMobile: false for rows that must stay side by side on a phone (an icon next to its text, a row of small logos).

## Mobile (responsive)
Any block except the layout may have \`"responsive"\` for how it looks on phones (screens up to the email width + 20px):
- \`hideOnMobile\` / \`hideOnDesktop\` (bool): show the block on one kind of screen only.
- \`mobile\`: style used on phones instead of the desktop one -- \`padding\` (all four sides), \`textAlign\` (left | center | right), \`fontSize\` (px; Text, Heading, Button), \`lineHeight\` (Text), \`width\` (px; Image).
e.g. a header row with the logo left and a tagline right: \`{ "type": "Text", "props": { "message": "Tagline" }, "style": { "textAlign": "right" }, "responsive": { "mobile": { "textAlign": "left", "padding": { "top": 8, "bottom": 0, "left": 24, "right": 24 } } } }\` in the right column; the row stacks by itself. A large h1 can get \`"responsive": { "mobile": { "fontSize": 28 } }\`.

## Variables (personalization)
- Write \`{{name}}\` for contact data and \`{%name%}\` for values filled at send time, directly in Heading \`text\`, Text \`message\`/\`html\`, Button \`text\`, or link \`href\`s.
- In Text and Heading blocks they become editor variables automatically. Give contact variables a fallback with \`build_email\`'s \`variables\` argument, e.g. \`{ "first_name": "there" }\`.
- Built-in names: ${builtInVariables}. Any other \`{{custom_name}}\` (letters, digits, underscore) also works.
- Put \`{%unsubscribe_link%}\` in the footer's unsubscribe link for marketing email.

## Tips
- Start from a starter template (\`list_templates\` → \`get_template\`) when one is close, then edit it.
- Use 24px left/right padding on content blocks so text doesn't touch the edges.
- Outlook (Windows) renders with Word: don't nest ColumnsContainers, give every Image a \`width\` that fits its column and \`alt\` text, and avoid flex, grid, position, float and background images in raw HTML. \`build_email\` warns about these.
- Use real https image URLs. For placeholders: \`https://placehold.co/600x300/E5E7EB/111827/png?text=Hero\`.
`;
