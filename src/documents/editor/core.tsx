import { z } from 'zod';

import { Button, ButtonPropsSchema } from 'monto-email-block-button';
import { Divider, DividerPropsSchema } from 'monto-email-block-divider';
import { Heading } from 'monto-email-block-heading';
import { Html, HtmlPropsSchema } from 'monto-email-block-html';
import { ImagePropsSchema } from 'monto-email-block-image';
import { Spacer, SpacerPropsSchema } from 'monto-email-block-spacer';
import { Text, TextPropsSchema } from 'monto-email-block-text';
import {
  buildBlockComponent,
  buildBlockConfigurationDictionary,
  buildBlockConfigurationSchema,
} from 'monto-email-document-core';

import ColumnsContainerEditor from '../blocks/ColumnsContainer/ColumnsContainerEditor';
import ColumnsContainerPropsSchema from '../blocks/ColumnsContainer/ColumnsContainerPropsSchema';
import ContainerEditor from '../blocks/Container/ContainerEditor';
import ContainerPropsSchema from '../blocks/Container/ContainerPropsSchema';
import EmailLayoutEditor from '../blocks/EmailLayout/EmailLayoutEditor';
import EmailLayoutPropsSchema from '../blocks/EmailLayout/EmailLayoutPropsSchema';
import ImageEditor from '../blocks/Image/ImageEditor';
import VideoEditor from '../blocks/Video/VideoEditor';
import VideoPropsSchema from '../blocks/Video/VideoPropsSchema';
import SocialsEditor from '../blocks/Socials/SocialsEditor';
import SocialsPropsSchema, { type SocialsProps as LocalSocialsProps } from '../blocks/Socials/SocialsPropsSchema';
import TextEditor from '../blocks/Text/TextEditor';
import HeadingEditor from '../blocks/Heading/HeadingEditor';
import HeadingPropsSchema from '../blocks/Heading/HeadingPropsSchema';
import ButtonEditor from '../blocks/Button/ButtonEditor';
import EditorBlockWrapper from '../blocks/helpers/block-wrappers/EditorBlockWrapper';
import { withResponsive } from '../responsive';

// Every block but the layout may carry `responsive` (its mobile settings, see ../responsive);
// mirrored in ./schema.ts.
const EDITOR_DICTIONARY = buildBlockConfigurationDictionary({
  Button: {
    schema: withResponsive(ButtonPropsSchema),
    Component: (props) => (
      <EditorBlockWrapper>
        <ButtonEditor {...props} />
      </EditorBlockWrapper>
    ),
  },
  Container: {
    schema: withResponsive(ContainerPropsSchema),
    Component: (props) => (
      <EditorBlockWrapper>
        <ContainerEditor {...props} />
      </EditorBlockWrapper>
    ),
  },
  ColumnsContainer: {
    schema: withResponsive(ColumnsContainerPropsSchema),
    Component: (props) => (
      <EditorBlockWrapper>
        <ColumnsContainerEditor {...props} />
      </EditorBlockWrapper>
    ),
  },
  Heading: {
    schema: withResponsive(HeadingPropsSchema),
    Component: (props) => (
      <EditorBlockWrapper>
        <HeadingEditor {...props} />
      </EditorBlockWrapper>
    ),
  },
  Html: {
    schema: withResponsive(HtmlPropsSchema),
    Component: (props) => (
      <EditorBlockWrapper>
        <Html {...props} />
      </EditorBlockWrapper>
    ),
  },
  Image: {
    schema: withResponsive(ImagePropsSchema),
    Component: (data) => {
      return (
        <EditorBlockWrapper>
          <ImageEditor {...data} />
        </EditorBlockWrapper>
      );
    },
  },
  Video: {
    schema: withResponsive(VideoPropsSchema),
    Component: (data) => {
      return (
        <EditorBlockWrapper>
          <VideoEditor {...data} />
        </EditorBlockWrapper>
      );
    },
  },
  Text: {
    schema: withResponsive(TextPropsSchema),
    Component: (props) => (
      <EditorBlockWrapper>
        <TextEditor {...props} />
      </EditorBlockWrapper>
    ),
  },
  EmailLayout: {
    schema: EmailLayoutPropsSchema,
    Component: (p) => <EmailLayoutEditor {...p} />,
  },
  Spacer: {
    schema: withResponsive(SpacerPropsSchema),
    Component: (props) => (
      <EditorBlockWrapper>
        <Spacer {...props} />
      </EditorBlockWrapper>
    ),
  },
  Divider: {
    schema: withResponsive(DividerPropsSchema),
    Component: (props) => (
      <EditorBlockWrapper>
        <Divider {...props} />
      </EditorBlockWrapper>
    ),
  },
  Socials: {
    schema: withResponsive(SocialsPropsSchema),
    Component: (data: LocalSocialsProps) => {
      return (
        <EditorBlockWrapper>
          <SocialsEditor {...data} />
        </EditorBlockWrapper>
      );
    },
  },
});

export const EditorBlock = buildBlockComponent(EDITOR_DICTIONARY);
export const EditorBlockSchema = buildBlockConfigurationSchema(EDITOR_DICTIONARY);
export const EditorConfigurationSchema = z.record(z.string(), EditorBlockSchema);

export type TEditorBlock = z.infer<typeof EditorBlockSchema>;
export type TEditorConfiguration = Record<string, TEditorBlock>;
