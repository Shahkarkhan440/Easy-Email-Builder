import { createElement, Fragment } from 'react';
import { z } from 'zod';

import { ButtonPropsSchema } from 'monto-email-block-button';
import { DividerPropsSchema } from 'monto-email-block-divider';
import { HtmlPropsSchema } from 'monto-email-block-html';
import { ImagePropsSchema } from 'monto-email-block-image';
import { SpacerPropsSchema } from 'monto-email-block-spacer';
import { TextPropsSchema } from 'monto-email-block-text';
import { buildBlockConfigurationDictionary, buildBlockConfigurationSchema } from 'monto-email-document-core';

import ColumnsContainerPropsSchema from '../blocks/ColumnsContainer/ColumnsContainerPropsSchema';
import ContainerPropsSchema from '../blocks/Container/ContainerPropsSchema';
import EmailLayoutPropsSchema from '../blocks/EmailLayout/EmailLayoutPropsSchema';
import HeadingPropsSchema from '../blocks/Heading/HeadingPropsSchema';
import SocialsPropsSchema from '../blocks/Socials/SocialsPropsSchema';
import VideoPropsSchema from '../blocks/Video/VideoPropsSchema';
import { withResponsive } from '../responsive';

/**
 * The same block types/schemas as EDITOR_DICTIONARY in ./core.tsx, kept in its own module so
 * deriving a JSON Schema (scripts/export-schema.mjs, run in plain Node) never has to load the
 * Editor React components -- those pull in MUI/CodeMirror, which only resolve inside a bundler,
 * not a bare Node ESM import. buildBlockConfigurationSchema only ever reads `.schema` off each
 * entry (never `.Component`), so a no-op Component here produces an identical schema to core.tsx.
 *
 * If you add/remove a block type in core.tsx's EDITOR_DICTIONARY, mirror it here too.
 */
const noop = () => createElement(Fragment);
// Every block but the layout may carry `responsive` (its mobile settings, see ../responsive).
const SCHEMA_ONLY_DICTIONARY = buildBlockConfigurationDictionary({
  Button: { schema: withResponsive(ButtonPropsSchema), Component: noop },
  Container: { schema: withResponsive(ContainerPropsSchema), Component: noop },
  ColumnsContainer: { schema: withResponsive(ColumnsContainerPropsSchema), Component: noop },
  Heading: { schema: withResponsive(HeadingPropsSchema), Component: noop },
  Html: { schema: withResponsive(HtmlPropsSchema), Component: noop },
  Image: { schema: withResponsive(ImagePropsSchema), Component: noop },
  Video: { schema: withResponsive(VideoPropsSchema), Component: noop },
  Text: { schema: withResponsive(TextPropsSchema), Component: noop },
  EmailLayout: { schema: EmailLayoutPropsSchema, Component: noop },
  Spacer: { schema: withResponsive(SpacerPropsSchema), Component: noop },
  Divider: { schema: withResponsive(DividerPropsSchema), Component: noop },
  Socials: { schema: withResponsive(SocialsPropsSchema), Component: noop },
});

export const EditorBlockSchema = buildBlockConfigurationSchema(SCHEMA_ONLY_DICTIONARY);
export const EditorConfigurationSchema = z.record(z.string(), EditorBlockSchema);
