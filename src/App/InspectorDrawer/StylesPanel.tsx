import React from 'react';

import { Box } from '@mui/material';

import { setDocument, useDocument, useSelectedScreenSize } from '../../documents/editor/EditorContext';
import { useTranslation } from '../../i18n/useTranslation';

import { DesktopSettingsNotice } from './ConfigurationPanel/ResponsivePanel';
import EmailLayoutSidebarPanel from './ConfigurationPanel/input-panels/EmailLayoutSidebarPanel';

export default function StylesPanel() {
  const { t } = useTranslation();
  const block = useDocument().root;
  const device = useSelectedScreenSize();
  // Email-wide styles have no phone version: the mobile view points back to the desktop one.
  if (device === 'mobile') {
    return (
      <Box p={2}>
        <DesktopSettingsNotice message={t('responsive.emailStylesOnDesktop')} />
      </Box>
    );
  }
  if (!block) {
    return <p>Block not found</p>;
  }

  const { data, type } = block;
  if (type !== 'EmailLayout') {
    throw new Error('Expected "root" element to be of type EmailLayout');
  }

  return <EmailLayoutSidebarPanel key="root" data={data} setData={(data) => setDocument({ root: { type, data } })} />;
}
