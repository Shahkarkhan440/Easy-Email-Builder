/**
 * monto-email-core's ColumnsContainerReader (MIT), with classes on the table, tbody, tr and each cell so
 * a row can stack on phones (columnsMobileCss in ../responsive). The desktop markup is unchanged.
 */
import React from 'react';

import { columnsClassNames } from '../responsive';

import { ReaderBlock, useReaderDocument, type OwnReaderProps } from './core';

const STRETCH_BLOCK_TYPES = ['Heading', 'Text', 'Container'];
const VERTICAL_ALIGNMENT_MAP: Record<string, string> = { top: 'top', middle: 'middle', bottom: 'bottom', stretch: 'top' };
const COLUMN_WORD_WRAP: React.CSSProperties = { wordWrap: 'break-word', wordBreak: 'break-word', overflowWrap: 'break-word' };

type FixedWidths = Array<number | null | undefined> | null | undefined;

/** A column's width: an equal share, a percentage (when every set width is <= 100) or px */
export function getColumnWidth(fixedWidths: FixedWidths, index: number, columnsCount: number): string {
  const fixedW = fixedWidths?.[index];
  if (fixedW == null) {
    const equalWidth = 100 / columnsCount;
    if (index === columnsCount - 1) {
      return `${(100 - equalWidth * (columnsCount - 1)).toFixed(2)}%`;
    }
    return `${equalWidth.toFixed(2)}%`;
  }
  const inUse = (fixedWidths ?? []).slice(0, columnsCount).filter((v): v is number => v != null);
  const usePercentage = inUse.length > 0 && inUse.every((v) => v <= 100);
  if (usePercentage) {
    const maxVal = Math.max(...inUse);
    if (fixedW === maxVal) {
      const fixedTotal = inUse.filter((v) => v !== maxVal).reduce((sum, v) => sum + v, 0);
      return `${(100 - fixedTotal).toFixed(2)}%`;
    }
    return `${fixedW}%`;
  }
  return `${fixedW}px`;
}

export default function ColumnsContainerReader({ style, props, className, rootStyle }: any & OwnReaderProps) {
  const document = useReaderDocument();
  const { columns, columnsCount, ...restProps } = props ?? {};
  const count: number = columnsCount ?? columns?.length ?? 3;
  const columnsGap: number = restProps.columnsGap ?? 0;
  const contentAlignment: string = restProps.contentAlignment ?? 'middle';
  const fixedWidths: FixedWidths = restProps.fixedWidths;
  const isStretch = contentAlignment === 'stretch';
  const names = className ? columnsClassNames(className) : null;

  const cols: React.ReactNode[][] | undefined = columns?.map((col: { childrenIds: string[] }) =>
    col.childrenIds.map((childId) => {
      const blockType = document[childId]?.type;
      const content = <ReaderBlock key={childId} id={childId} />;
      if (isStretch && blockType && STRETCH_BLOCK_TYPES.includes(blockType)) {
        return (
          <div key={childId} data-stretch-block-wrapper="true" style={{ height: '100%', minHeight: 0, width: '100%' }}>
            {content}
          </div>
        );
      }
      return content;
    }),
  );

  const wStyle: React.CSSProperties = {
    width: '100%',
    boxSizing: 'border-box',
    backgroundColor: style?.backgroundColor ?? undefined,
    padding: style?.padding
      ? `${style.padding.top}px ${style.padding.right}px ${style.padding.bottom}px ${style.padding.left}px`
      : undefined,
    ...(rootStyle ?? {}),
  };
  const gapPadding = columnsGap / 2;
  const valign = VERTICAL_ALIGNMENT_MAP[contentAlignment] ?? 'middle';

  return (
    <div className={names?.wrap} style={wStyle}>
      <table
        className={names?.table}
        width="100%"
        cellPadding="0"
        cellSpacing="0"
        border={0}
        style={{ width: '100%', borderCollapse: 'collapse', display: 'table' }}
      >
        <tbody className={names?.body}>
          <tr className={names?.row}>
            {cols?.map((col, index) => {
              if (index >= count) return null;
              const columnWidth = getColumnWidth(fixedWidths, index, count);
              const paddingLeft = index === 0 ? 0 : gapPadding;
              const paddingRight = index === count - 1 ? 0 : gapPadding;
              const tdStyle: React.CSSProperties = {
                width: columnWidth,
                padding: `0 ${paddingRight}px 0 ${paddingLeft}px`,
                verticalAlign: valign as React.CSSProperties['verticalAlign'],
                ...COLUMN_WORD_WRAP,
              };
              const cellClass = names?.cell(index);
              if (isStretch) {
                return (
                  <td key={index} className={cellClass} width={columnWidth} valign="top" style={tdStyle}>
                    <table width="100%" cellPadding="0" cellSpacing="0" border={0} style={{ width: '100%', height: '100%', borderCollapse: 'collapse' }}>
                      <tbody>
                        <tr>
                          <td valign="top" style={{ height: '100%', ...COLUMN_WORD_WRAP }}>
                            {col}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </td>
                );
              }
              return (
                <td key={index} className={cellClass} width={columnWidth} valign={valign as any} style={tdStyle}>
                  {col}
                </td>
              );
            })}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
