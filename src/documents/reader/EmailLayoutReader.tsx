/** monto-email-core's EmailLayoutReader (MIT): the backdrop and the centred canvas the blocks sit on. */
import React from 'react';

import { ReaderBlock, type OwnReaderProps } from './core';

export function getFontFamily(fontFamily: string | null | undefined): string {
  switch (fontFamily ?? 'MODERN_SANS') {
    case 'BOOK_SANS':
      return 'Optima, Candara, source-sans-pro, sans-serif';
    case 'ORGANIC_SANS':
      return 'Seravek, Ubuntu, Calibri, source-sans-pro, sans-serif';
    case 'GEOMETRIC_SANS':
      return 'Avenir, Montserrat, Corbel, source-sans-pro, sans-serif';
    case 'HEAVY_SANS':
      return 'Bahnschrift, sans-serif-condensed, sans-serif';
    case 'ROUNDED_SANS':
      return 'ui-rounded, Quicksand, Comfortaa, Manjari, Calibri, source-sans-pro, sans-serif';
    case 'MODERN_SERIF':
      return 'Charter, Cambria, serif';
    case 'BOOK_SERIF':
      return 'P052, serif';
    case 'MONOSPACE':
      return 'monospace';
    default:
      return 'Helvetica, Arial, sans-serif';
  }
}

export default function EmailLayoutReader(props: any & OwnReaderProps) {
  const childrenIds: string[] = props.childrenIds ?? [];
  return (
    <div
      style={{
        backgroundColor: props.backdropColor ?? '#F5F5F5',
        color: props.textColor ?? '#262626',
        fontFamily: getFontFamily(props.fontFamily),
        fontSize: '16px',
        fontWeight: '400',
        letterSpacing: '0.15008px',
        lineHeight: '1.5',
        margin: '0',
        padding: '32px 0',
        minHeight: '100%',
        width: '100%',
      }}
    >
      <table
        align="center"
        width="100%"
        style={{
          margin: '0 auto',
          maxWidth: props.width ? `${props.width}px` : '600px',
          backgroundColor: props.canvasColor ?? '#FFFFFF',
          borderRadius: props.borderRadius ?? undefined,
          border: props.borderColor ? `1px solid ${props.borderColor}` : undefined,
          overflow: 'hidden',
        }}
        role="presentation"
        cellSpacing="0"
        cellPadding="0"
        border={0}
      >
        <tbody>
          <tr style={{ width: '100%' }}>
            <td>
              {childrenIds.map((childId) => (
                <ReaderBlock key={childId} id={childId} />
              ))}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
