/**
 * A document as a complete HTML email. Same body as monto-email-core's renderToStaticMarkup, plus a
 * <head> with the viewport meta tag and the phone rules: `@media` rules for the blocks with mobile
 * settings and the column rows that stack (../responsive). Mail apps without <style> support simply
 * show the desktop layout.
 */
import React from 'react';
import { renderToStaticMarkup as baseRenderToStaticMarkup } from 'react-dom/server';

import Reader, { assignClassNames, documentBreakpoint, documentMobileCss, type TReaderDocument } from './core';

export function documentHeadCss(document: TReaderDocument, rootBlockId: string): string {
  const css = documentMobileCss(document, assignClassNames(document));
  return `@media only screen and (max-width:${documentBreakpoint(document, rootBlockId)}px){${css}}`;
}

export default function renderToStaticMarkup(document: TReaderDocument, { rootBlockId }: { rootBlockId: string }): string {
  const head =
    '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<meta name="x-apple-disable-message-reformatting">' +
    `<style>${documentHeadCss(document, rootBlockId)}</style></head>`;
  const body = baseRenderToStaticMarkup(
    <body>
      <Reader document={document} rootBlockId={rootBlockId} />
    </body>,
  );
  return `<!DOCTYPE html><html>${head}${body}</html>`;
}
