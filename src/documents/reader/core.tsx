/**
 * The builder's own email renderer: monto-email-core's Reader (MIT), extended so a block can look
 * different on a phone (../responsive). Blocks render with the same monto-email-block-* components as
 * before, so a document without mobile settings produces the same markup on desktop; a block that has
 * mobile settings -- and every column row that stacks -- gets a class, and documentCss() writes the
 * `@media` rules for those classes.
 */
import React, { cloneElement, createContext, isValidElement, useContext } from 'react';
import { z } from 'zod';

import { Button, ButtonPropsSchema } from 'monto-email-block-button';
import { Container as BaseContainer } from 'monto-email-block-container';
import { Divider, DividerPropsSchema } from 'monto-email-block-divider';
import { Heading, HeadingPropsSchema } from 'monto-email-block-heading';
import { Html, HtmlPropsSchema } from 'monto-email-block-html';
import { Image, ImagePropsSchema } from 'monto-email-block-image';
import { Socials, SocialsPropsSchema } from 'monto-email-block-socials';
import { Spacer, SpacerPropsSchema } from 'monto-email-block-spacer';
import { Text, TextPropsSchema } from 'monto-email-block-text';
import { Video, VideoPropsSchema } from 'monto-email-block-video';

import ColumnsContainerPropsSchema from '../blocks/ColumnsContainer/ColumnsContainerPropsSchema';
import ContainerPropsSchema from '../blocks/Container/ContainerPropsSchema';
import EmailLayoutPropsSchema from '../blocks/EmailLayout/EmailLayoutPropsSchema';
import {
  HIDE_ON_DESKTOP_STYLE,
  baseMobileCss,
  blockMobileCss,
  columnsClassNames,
  columnsMobileCss,
  getResponsive,
  hasResponsive,
  mobileBreakpoint,
  mobileColumnsLayout,
  withResponsive,
} from '../responsive';

import ColumnsContainerReader from './ColumnsContainerReader';
import EmailLayoutReader from './EmailLayoutReader';

export type TReaderBlock = { type: string; data: any };
export type TReaderDocument = Record<string, TReaderBlock>;

const ReaderContext = createContext<TReaderDocument>({});
/** block id -> class name, for the blocks that have mobile rules */
const ClassNamesContext = createContext<Map<string, string>>(new Map());

export function useReaderDocument() {
  return useContext(ReaderContext);
}

export function useBlockClassName(id: string): string | undefined {
  return useContext(ClassNamesContext).get(id);
}

/** An element whose class and inline style the reader may set (React 19 types a bare ReactElement's props as unknown) */
type StyledElement = React.ReactElement<{ className?: string; style?: React.CSSProperties }>;

/** Props the reader passes to its own block readers (Container, ColumnsContainer, EmailLayout) */
export type OwnReaderProps = { className?: string; rootStyle?: React.CSSProperties };

function ContainerReader({ style, props, className, rootStyle }: any) {
  const childrenIds: string[] = props?.childrenIds ?? [];
  const element = BaseContainer({
    style,
    children: childrenIds.map((childId) => <ReaderBlock key={childId} id={childId} />),
  } as any);
  if (!isValidElement(element) || (!className && !rootStyle)) return element;
  return rootStyle ? withStyle(cloneElement(element as StyledElement, { className }), rootStyle) : cloneElement(element as StyledElement, { className });
}

type Entry = { schema: z.AnyZodObject; Component: (props: any) => React.ReactNode; ownClassName?: boolean };

const READER_DICTIONARY: Record<string, Entry> = {
  ColumnsContainer: { schema: ColumnsContainerPropsSchema, Component: ColumnsContainerReader, ownClassName: true },
  Container: { schema: ContainerPropsSchema as unknown as z.AnyZodObject, Component: ContainerReader, ownClassName: true },
  EmailLayout: { schema: EmailLayoutPropsSchema as unknown as z.AnyZodObject, Component: EmailLayoutReader, ownClassName: true },
  Button: { schema: ButtonPropsSchema, Component: Button },
  Divider: { schema: DividerPropsSchema, Component: Divider },
  Heading: { schema: HeadingPropsSchema, Component: Heading },
  Html: { schema: HtmlPropsSchema, Component: Html },
  Image: { schema: ImagePropsSchema, Component: Image },
  Spacer: { schema: SpacerPropsSchema, Component: Spacer },
  Text: { schema: TextPropsSchema, Component: Text },
  Video: { schema: VideoPropsSchema as unknown as z.AnyZodObject, Component: (p) => Video(p) ?? <div /> },
  Socials: { schema: SocialsPropsSchema as unknown as z.AnyZodObject, Component: Socials },
};

export const ReaderBlockSchema = z.discriminatedUnion(
  'type',
  Object.entries(READER_DICTIONARY).map(([type, { schema }]) =>
    z.object({ type: z.literal(type), data: type === 'EmailLayout' ? schema : withResponsive(schema) }),
  ) as any,
);
export const ReaderDocumentSchema = z.record(z.string(), ReaderBlockSchema);

/** One block. A monto block component is called directly (none of them use hooks) so its root element
 * can take the block's class and, when it is hidden on desktop, an inline display:none. */
export function ReaderBlock({ id }: { id: string }) {
  const document = useContext(ReaderContext);
  const classNames = useContext(ClassNamesContext);
  const block = document[id];
  if (!block) return null;
  const entry = READER_DICTIONARY[block.type];
  if (!entry) return null;
  const className = classNames.get(id);
  const responsive = getResponsive(block.data);
  const hideOnDesktop = !!responsive?.hideOnDesktop && !responsive?.hideOnMobile;
  if (entry.ownClassName) {
    const Own = entry.Component as React.ComponentType<any>;
    return <Own {...block.data} className={className} rootStyle={hideOnDesktop ? HIDE_ON_DESKTOP_STYLE : undefined} />;
  }
  const element = entry.Component({ ...block.data });
  if (!isValidElement(element)) return <>{element}</>;
  if (!className && !hideOnDesktop) return element;
  const props = element.props as { className?: string; style?: React.CSSProperties };
  return cloneElement(element as StyledElement, {
    className: [props.className, className].filter(Boolean).join(' ') || undefined,
    ...(hideOnDesktop ? { style: { ...(props.style ?? {}), ...HIDE_ON_DESKTOP_STYLE } } : {}),
  });
}

function withStyle(element: StyledElement, style: object) {
  const props = element.props as { style?: React.CSSProperties };
  return cloneElement(element, { style: { ...(props.style ?? {}), ...style } });
}

/** Class names for the blocks that have mobile rules: `eeb<n>` in document order, so the same
 * document always gets the same classes. */
export function assignClassNames(document: TReaderDocument): Map<string, string> {
  const names = new Map<string, string>();
  let n = 0;
  for (const [id, block] of Object.entries(document)) {
    if (!block || block.type === 'EmailLayout') continue;
    const ownLayout = block.type === 'ColumnsContainer' && mobileColumnsLayout(block.data?.props) != null;
    if (ownLayout || hasResponsive(block.data)) names.set(id, `eeb${++n}`);
  }
  return names;
}

/** The phone rules for the whole document (without the `@media` wrapper); `scope` prefixes every
 * selector, e.g. ".eeb-mobile-preview " for the editor's preview. */
export function documentMobileCss(document: TReaderDocument, classNames: Map<string, string>, scope = ''): string {
  const rules = [baseMobileCss(scope)];
  for (const [id, className] of classNames) {
    const block = document[id];
    if (!block) continue;
    if (block.type === 'ColumnsContainer') {
      rules.push(columnsMobileCss(className, block.data?.props, scope));
      rules.push(blockMobileCss(`${scope}.${columnsClassNames(className).wrap}`, block.data));
    } else {
      rules.push(blockMobileCss(`${scope}.${className}`, block.data));
    }
  }
  return rules.filter(Boolean).join('');
}

export const MOBILE_PREVIEW_CLASS = 'eeb-mobile-preview';

export function documentBreakpoint(document: TReaderDocument, rootBlockId: string): number {
  const root = document[rootBlockId];
  return mobileBreakpoint(root?.type === 'EmailLayout' ? root.data?.width : undefined);
}

const STRETCH_BLOCK_WRAPPER_STYLE = `[data-stretch-block-wrapper] > * { height: 100%; min-height: 0; box-sizing: border-box; }`;

type ReaderProps = {
  document: TReaderDocument;
  rootBlockId: string;
  /** "mobile" applies the phone rules unconditionally (the editor's mobile preview); otherwise none are
   * included here -- the exported HTML carries them in <head> (renderToStaticMarkup). */
  device?: 'desktop' | 'mobile';
};

export default function Reader({ document, rootBlockId, device }: ReaderProps) {
  const classNames = assignClassNames(document);
  return (
    <ReaderContext.Provider value={document}>
      <ClassNamesContext.Provider value={classNames}>
        <style>{STRETCH_BLOCK_WRAPPER_STYLE}</style>
        {device === 'mobile' ? (
          <div className={MOBILE_PREVIEW_CLASS}>
            <style>{documentMobileCss(document, classNames, `.${MOBILE_PREVIEW_CLASS} `)}</style>
            <ReaderBlock id={rootBlockId} />
          </div>
        ) : (
          <ReaderBlock id={rootBlockId} />
        )}
      </ClassNamesContext.Provider>
    </ReaderContext.Provider>
  );
}
