// End-to-end check: start the built server over stdio and call every tool through a real MCP client.
import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const client = new Client({ name: 'smoke-test', version: '0.0.0' });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [new URL('../dist/index.js', import.meta.url).pathname] }));

const call = async (name, args = {}) => {
  const res = await client.callTool({ name, arguments: args });
  return { ...res, texts: res.content.map((c) => c.text) };
};
const decodeLink = (url) => JSON.parse(inflateRawSync(Buffer.from(url.split('#z/')[1], 'base64url')).toString('utf8'));

let passed = 0;
const test = async (title, fn) => {
  await fn();
  passed++;
  console.log(`ok - ${title}`);
};

await test('lists the four tools', async () => {
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((t) => t.name).sort(), ['build_email', 'get_block_reference', 'get_template', 'list_templates']);
});

await test('get_block_reference returns the format guide', async () => {
  const { texts } = await call('get_block_reference');
  assert.match(texts[0], /ColumnsContainer/);
});

await test('list_templates returns starters and header/footer ids', async () => {
  const data = JSON.parse((await call('list_templates')).texts[0]);
  assert.equal(data.starterTemplates.length, 31);
  assert.ok(data.headers.some((h) => h.id === 'header-centered-logo'));
  const tx = JSON.parse((await call('list_templates', { category: 'transactional' })).texts[0]);
  assert.ok(tx.starterTemplates.every((t) => t.categories.includes('transactional')));
});

await test('every starter template round-trips through tree format and builds', async () => {
  const { starterTemplates } = JSON.parse((await call('list_templates')).texts[0]);
  for (const { name } of starterTemplates) {
    const tree = JSON.parse((await call('get_template', { name })).texts[0]);
    const res = await call('build_email', { template: tree });
    assert.ok(!res.isError, `${name}: ${res.texts[0]}`);
    assert.match(res.texts[1], /^<!DOCTYPE html>/);
    assert.deepEqual(JSON.parse(res.texts[0]).warnings, [], `${name} has warnings`);
  }
});

await test('build_email warns about layouts that break in Outlook and Gmail', async () => {
  const res = await call('build_email', {
    template: {
      blocks: [
        { type: 'Image', props: { url: 'https://placehold.co/600x300/png' } },
        {
          type: 'ColumnsContainer',
          columns: [
            [{ type: 'ColumnsContainer', columns: [[{ type: 'Spacer' }], [{ type: 'Spacer' }]] }],
            [{ type: 'Image', props: { url: 'https://placehold.co/600x300/png', alt: 'wide', width: 600 } }],
          ],
        },
        { type: 'Image', props: { url: 'https://placehold.co/600x300/png', alt: 'fits', width: 552 } },
        { type: 'Html', props: { contents: '<div style="display:flex;background-image:url(https://x.com/a.png)"><img src="https://x.com/b.png"><script>1</script></div>' } },
        { type: 'Text', props: { html: `<p>${'x'.repeat(110 * 1024)}</p>` } },
      ],
    },
    include: [],
  });
  assert.ok(!res.isError, res.texts[0]);
  const warnings = JSON.parse(res.texts[0]).warnings.join('\n');
  const expected = [
    /blocks\[0\]: Image has no width/,
    /blocks\[0\]: Image has no alt text/,
    /blocks\[1\]\.columns\[0\]\[0\]: columns inside columns/,
    /blocks\[1\]\.columns\[1\]\[0\]: Image is 600px wide but only about 300px/,
    /<script> is removed/,
    /flexbox/,
    /background images/,
    /1 <img> without a width/,
    /Gmail clips emails over 102 KB/,
  ];
  for (const re of expected) assert.match(warnings, re);
  assert.doesNotMatch(warnings, /blocks\[2\]/);
});

await test('get_template rejects unknown names', async () => {
  const res = await call('get_template', { name: 'nope' });
  assert.equal(res.isError, true);
});

await test('build_email renders a tree with variables, columns and a built-in header', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'eeb-mcp-'));
  const res = await call('build_email', {
    template: {
      layout: { backdropColor: '#EEEEEE' },
      header: 'header-centered-logo',
      footer: { blocks: [{ type: 'Text', props: { html: '<p><a href="{%unsubscribe_link%}">Unsubscribe</a></p>' } }] },
      blocks: [
        { type: 'Heading', props: { text: 'Hi {{first_name}}!', level: 'h1' } },
        { type: 'Text', props: { message: 'Order {{order_id}} ships {%send_date%}.\nThanks!' } },
        { type: 'Text', props: { html: '<div><p>Hello <b>{{first_name}}</b></p></div>' } },
        {
          type: 'ColumnsContainer',
          columns: [
            [{ type: 'Image', props: { url: 'https://placehold.co/250x150/png', alt: 'a', width: 250 } }],
            [{ type: 'Button', props: { text: 'Shop', url: 'https://example.com' } }],
          ],
        },
      ],
    },
    variables: { first_name: 'there', order_id: '0000' },
    include: ['html', 'document'],
    htmlOutputPath: join(dir, 'email.html'),
  });
  assert.ok(!res.isError, res.texts[0]);
  const summary = JSON.parse(res.texts[0]);
  const html = res.texts[1];
  const document = JSON.parse(res.texts[2]);

  assert.match(html, /Hi \{\{first_name\}\}!/);
  assert.match(html, /data-text-variable="\{\{order_id\}\}"/);
  assert.match(html, /placehold\.co/);
  assert.equal(readFileSync(summary.savedFiles.html, 'utf8'), html);

  const byVar = Object.fromEntries(summary.variables.map((v) => [v.variable + v.default, v]));
  assert.ok(byVar['{{first_name}}there'], 'heading/text first_name default');
  assert.ok(byVar['{{order_id}}0000'], 'order_id default');
  assert.ok(byVar['{%send_date%}'], 'built-in send_date');
  assert.deepEqual(summary.warnings, []);

  // Header/footer sit first/last like in the editor; the preview link carries the same document
  assert.equal(document.root.data.childrenIds[0], 'header');
  assert.equal(document.root.data.childrenIds.at(-1), 'footer');
  assert.ok(document.header.data.props.childrenIds.length > 0);
  assert.deepEqual(decodeLink(summary.previewUrl), document);
  assert.ok(summary.previewUrl.startsWith('https://shahkarkhan440.github.io/Easy-Email-Builder/#z/'));
});

await test('build_email writes mobile rules: stacked columns, per-block mobile styles, show/hide per device', async () => {
  const res = await call('build_email', {
    template: {
      layout: { width: 600 },
      header: {
        blocks: [
          {
            type: 'ColumnsContainer',
            props: { reverseOnMobile: true },
            columns: [
              [{ type: 'Image', props: { url: 'https://placehold.co/160x49/png', alt: 'Logo', width: 160 }, responsive: { mobile: { width: 120 } } }],
              [
                {
                  type: 'Text',
                  props: { message: 'Agentic AI platform' },
                  style: { textAlign: 'right' },
                  responsive: { mobile: { textAlign: 'left', padding: { top: 8, bottom: 0, left: 0, right: 0 } } },
                },
              ],
            ],
          },
        ],
      },
      blocks: [
        { type: 'Heading', props: { text: 'Big headline', level: 'h1' }, responsive: { mobile: { fontSize: 26 } } },
        { type: 'Text', props: { message: 'Desktop only' }, responsive: { hideOnMobile: true } },
        { type: 'Text', props: { message: 'Phones only' }, responsive: { hideOnDesktop: true } },
        {
          type: 'ColumnsContainer',
          props: { stackOnMobile: false, columnsGap: 8 },
          columns: [[{ type: 'Text', props: { message: '1' } }], [{ type: 'Text', props: { message: 'Step one' } }]],
        },
        {
          type: 'ColumnsContainer',
          props: { columnsGap: 16 },
          columns: [[{ type: 'Text', props: { message: 'A' } }], [{ type: 'Text', props: { message: 'B' } }], [{ type: 'Text', props: { message: 'C' } }]],
        },
      ],
    },
    include: ['html', 'document'],
  });
  assert.ok(!res.isError, res.texts[0]);
  const html = res.texts[1];
  const document = JSON.parse(res.texts[2]);
  const head = html.slice(0, html.indexOf('</head>'));
  assert.match(head, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
  const media = head.match(/@media only screen and \(max-width:620px\)\{(.*)\}<\/style>/)?.[1];
  assert.ok(media, 'one @media block for phones');
  assert.match(media, /img\{max-width:100% !important;height:auto !important\}/);

  // The class of the nearest classed element before `text`
  const classOf = (text) => [...html.slice(0, html.indexOf(text)).matchAll(/class="(eeb\d+)"/g)].pop()?.[1];
  // The heading's mobile size and the hidden blocks are tied to their own class
  const heading = html.match(/<h1[^>]*class="(eeb\d+)"/)?.[1];
  assert.ok(heading);
  assert.ok(media.includes(`.${heading}{font-size:26px !important}`), media);
  const desktopOnly = classOf('Desktop only');
  assert.ok(media.includes(`.${desktopOnly}{display:none !important`), media);
  assert.match(html, /style="[^"]*display:none;max-height:0;overflow:hidden;mso-hide:all" class="eeb\d+"><div><div[^>]*><p[^>]*>Phones only/);
  const phonesOnly = classOf('Phones only');
  assert.ok(media.includes(`.${phonesOnly}{display:block !important`), media);
  // The tagline: right on desktop (inline), left with its own padding on phones
  const tagline = classOf('Agentic AI platform');
  assert.ok(media.includes(`.${tagline}{padding:8px 0px 0px 0px !important;text-align:left !important}`), media);
  // Rows: the header row stacks reversed, the 3-column row stacks with its gap, the stackOnMobile:false row stays
  const rows = [...html.matchAll(/<table class="(eeb\d+)"/g)].map((m) => m[1]);
  assert.equal(new Set(rows).size, rows.length);
  assert.equal(rows.length, 2, 'only the rows that stack get classes');
  const [headerRow, threeCols] = rows;
  assert.ok(media.includes(`.${headerRow}-0{display:table-footer-group !important`), media);
  assert.ok(media.includes(`.${headerRow}-1{display:table-header-group !important`), media);
  assert.ok(media.includes(`.${threeCols}-1{display:block !important;width:100% !important;max-width:100% !important;padding:16px 0 0 0 !important`), media);
  assert.ok(media.includes(`.${threeCols}-0{display:block !important;width:100% !important;max-width:100% !important;padding:0px 0 0 0 !important`), media);
  // The document keeps the settings, so the editor opens them as written
  assert.ok(Object.values(document).some((b) => b.data?.responsive?.mobile?.fontSize === 26));
  assert.ok(Object.values(document).some((b) => b.data?.props?.stackOnMobile === false));
});

await test('build_email draws equal and partly set column widths as meant', async () => {
  const row = (fixedWidths, n = 2) => ({
    type: 'ColumnsContainer',
    props: { fixedWidths },
    columns: Array.from({ length: n }, (_, i) => [{ type: 'Text', props: { message: `c${i}` } }]),
  });
  const res = await call('build_email', {
    template: { blocks: [row([50, 50, null, null]), row([30, null, null, null]), row([40, 40, 20, null], 3), row([12, 88, null, null])] },
  });
  assert.ok(!res.isError, res.texts[0]);
  const widths = [...res.texts[1].matchAll(/<td[^>]* width="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(widths, ['50.00%', '50.00%', '30%', '70%', '40%', '40%', '20%', '12%', '88%']);
});

await test('build_email writes phone layouts of their own: a 2x2 grid and side by side at other widths', async () => {
  const cols = (n) => Array.from({ length: n }, (_, i) => [{ type: 'Text', props: { message: `c${i}` } }]);
  const res = await call('build_email', {
    template: {
      blocks: [
        { type: 'ColumnsContainer', props: { columnsGap: 12, mobileColumnsPerRow: 2 }, columns: cols(4) },
        { type: 'ColumnsContainer', props: { fixedWidths: [70, 30, null, null], stackOnMobile: false, mobileFixedWidths: [50, 50, null, null] }, columns: cols(2) },
        { type: 'ColumnsContainer', props: { stackOnMobile: false }, columns: cols(2) },
      ],
    },
  });
  assert.ok(!res.isError, res.texts[0]);
  const html = res.texts[1];
  const media = html.match(/@media[^{]*\{(.*)\}<\/style>/)[1];
  const [grid, row, plain] = [...html.matchAll(/<table( class="(eeb\d+)")?[^>]* width="100%" cellPadding/g)].map((m) => m[2]);
  assert.ok(grid && row && !plain, 'the row kept as on desktop needs no class');
  assert.ok(media.includes(`.${grid}-0{display:inline-block !important;width:50% !important;max-width:50% !important;vertical-align:top !important;padding:0px 6px 0 0px`), media);
  assert.ok(media.includes(`.${grid}-3{display:inline-block !important;width:50% !important;max-width:50% !important;vertical-align:top !important;padding:12px 0px 0 6px`), media);
  assert.ok(media.includes(`.${row}-0{width:50.00% !important;max-width:50.00% !important}.${row}-1{width:50.00% !important`), media);
  assert.match(html, /width="70%"/);
});

await test('build_email rejects malformed mobile settings', async () => {
  const res = await call('build_email', {
    template: { blocks: [{ type: 'Text', props: { message: 'x' }, responsive: { mobile: { textAlign: 'middle' } } }] },
  });
  assert.ok(res.isError);
  assert.match(res.texts[0], /responsive/);
});

await test('build_email accepts a flat document', async () => {
  const doc = JSON.parse((await call('get_template', { name: 'welcome', format: 'document' })).texts[0]);
  const res = await call('build_email', { template: doc, include: [] });
  assert.ok(!res.isError, res.texts[0]);
  assert.equal(res.texts.length, 1);
});

await test('build_email reports readable errors', async () => {
  const res = await call('build_email', {
    template: {
      blocks: [
        { type: 'Heading', props: { text: 'x' }, style: { color: 'red' } },
        { type: 'Banner' },
        { type: 'ColumnsContainer', columns: [] },
      ],
    },
  });
  assert.equal(res.isError, true);
  assert.match(res.texts[0], /blocks\[1\]: unknown block type "Banner"/);
  assert.match(res.texts[0], /blocks\[2\]: ColumnsContainer needs "columns"/);

  const schema = await call('build_email', { template: { blocks: [{ type: 'Heading', style: { color: 'red' } }] } });
  assert.equal(schema.isError, true);
  assert.match(schema.texts[0], /blocks\[0\] → style\.color/);

  const flat = await call('build_email', { template: { root: { type: 'EmailLayout', data: { childrenIds: ['missing'] } } } });
  assert.equal(flat.isError, true);
  assert.match(flat.texts[0], /references missing block "missing"/);
});

await test('build_email reports tokens typed into raw HTML, like the unsubscribe link', async () => {
  const tree = JSON.parse((await call('get_template', { name: 'welcome' })).texts[0]);
  const summary = JSON.parse((await call('build_email', { template: tree, include: [] })).texts[0]);
  const unsubscribe = summary.variables.find((v) => v.variable === '{%unsubscribe_link%}');
  assert.deepEqual(unsubscribe, { variable: '{%unsubscribe_link%}', type: 'system', attribute: 'unsubscribe_link', default: '', inRawHtml: true });
  assert.match(summary.variablesNote, /sending platform/);

  const res = await call('build_email', {
    template: { blocks: [{ type: 'Text', props: { html: '<p><a href="https://x.com/?u={{ user_id }}">Hi {{first_name}}</a></p>' } }] },
  });
  const raw = JSON.parse(res.texts[0]);
  assert.deepEqual(raw.variables.map((v) => v.variable).sort(), ['{{first_name}}', '{{user_id}}']);
  assert.match(raw.warnings.join('\n'), /\{\{user_id\}\} is typed into raw HTML/);
});

await test('build_email warns about variables without a fallback', async () => {
  const res = await call('build_email', { template: { blocks: [{ type: 'Text', props: { message: 'Hi {{nickname}}' } }] } });
  assert.ok(!res.isError);
  assert.match(JSON.parse(res.texts[0]).warnings.join('\n'), /\{\{nickname\}\} has no fallback/);
});

await client.close();

/** Start a server process with extra env vars and return the preview link it builds */
async function previewUrlWith(env, args = [new URL('../dist/index.js', import.meta.url).pathname]) {
  const c = new Client({ name: 'smoke-test-env', version: '0.0.0' });
  await c.connect(new StdioClientTransport({ command: process.execPath, args, env: { ...process.env, ...env } }));
  const res = await c.callTool({ name: 'build_email', arguments: { template: { blocks: [] }, include: [] } });
  await c.close();
  return JSON.parse(res.content[0].text).previewUrl;
}

await test('EASY_EMAIL_BUILDER_EDITOR_URL sets the preview link base; empty or unfilled values fall back', async () => {
  assert.ok((await previewUrlWith({ EASY_EMAIL_BUILDER_EDITOR_URL: 'http://localhost:5173/' })).startsWith('http://localhost:5173/#z/'));
  for (const value of ['', '${user_config.editor_url}']) {
    assert.ok((await previewUrlWith({ EASY_EMAIL_BUILDER_EDITOR_URL: value })).startsWith('https://shahkarkhan440.github.io/Easy-Email-Builder/#z/'));
  }
});

const mcpbFile = new URL('../dist/easy-email-builder.mcpb', import.meta.url).pathname;
if (existsSync(mcpbFile)) {
  await test('the Claude Desktop extension runs from its unpacked bundle', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'eeb-mcpb-'));
    execFileSync(new URL('../node_modules/.bin/mcpb', import.meta.url).pathname, ['unpack', mcpbFile, dir], { stdio: 'ignore' });
    const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
    assert.equal(manifest.version, JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version);
    // Same command Claude Desktop runs: node ${__dirname}/server/index.js, with the editor URL left empty
    const args = manifest.server.mcp_config.args.map((a) => a.replace('${__dirname}', dir));
    assert.ok((await previewUrlWith({ EASY_EMAIL_BUILDER_EDITOR_URL: '' }, args)).includes('#z/'));
  });
}

console.log(`\n${passed} passed`);
