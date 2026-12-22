import React, { useState } from 'react';

import { Box, Button, Divider, InputLabel, Stack, TextField, Typography } from '@mui/material';

import { TEditorBlock } from '../../../documents/editor/core';
import { setDocument, setSelectedScreenSize, useSelectedScreenSize } from '../../../documents/editor/EditorContext';
import { columnCount, getResponsive, type TMobileStyle, type TResponsive } from '../../../documents/responsive';
import { useTranslation } from '../../../i18n/useTranslation';

import BooleanInput from './input-panels/helpers/inputs/BooleanInput';
import FontSizeInput from './input-panels/helpers/inputs/FontSizeInput';
import LineHeightInput from './input-panels/helpers/inputs/LineHeightInput';
import PaddingInput from './input-panels/helpers/inputs/PaddingInput';
import TextAlignInput from './input-panels/helpers/inputs/TextAlignInput';

const ALIGNABLE = ['Text', 'Heading', 'Button', 'Image', 'Socials'];
const SIZED_TEXT = ['Text', 'Heading', 'Button'];
const HEADING_SIZES: Record<string, number> = { h1: 32, h2: 24, h3: 20 };

type Props = { blockId: string; block: TEditorBlock };

/** In the mobile view, in place of settings that only the desktop view edits: why, and the way back */
export function DesktopSettingsNotice({ message }: { message: string }) {
  const { t } = useTranslation();
  return (
    <Stack spacing={1} alignItems="flex-start">
      <Typography variant="body2" color="text.secondary">
        {message}
      </Typography>
      <Button size="small" variant="outlined" onClick={() => setSelectedScreenSize('desktop')}>
        {t('responsive.switchToDesktop')}
      </Button>
    </Stack>
  );
}

/**
 * The selected block's mobile settings (documents/responsive): where it shows, how a column row
 * stacks, and -- in the mobile view -- the styles that differ on a phone. Unset mobile values start
 * from the desktop ones and are only stored once changed.
 *
 * In the desktop view it follows the block's own panel; in the mobile view it is the whole inspector
 * (ConfigurationPanel), so it shows only what applies to phones.
 */
export default function ResponsivePanel({ blockId, block }: Props) {
  const { t } = useTranslation();
  const device = useSelectedScreenSize();
  const isMobile = device === 'mobile';
  const [resetCount, setResetCount] = useState(0);
  if (block.type === 'EmailLayout') return null;

  const data = block.data as any;
  const responsive: TResponsive = getResponsive(data) ?? {};
  const mobile: TMobileStyle = responsive.mobile ?? {};
  const style = data.style ?? {};

  const setResponsive = (next: TResponsive) => {
    const cleanedMobile = Object.fromEntries(Object.entries(next.mobile ?? {}).filter(([, v]) => v != null));
    const cleaned: TResponsive = {
      ...(next.hideOnMobile ? { hideOnMobile: true } : {}),
      ...(next.hideOnDesktop ? { hideOnDesktop: true } : {}),
      ...(Object.keys(cleanedMobile).length ? { mobile: cleanedMobile } : {}),
    };
    setDocument({
      [blockId]: { ...block, data: { ...data, responsive: Object.keys(cleaned).length ? cleaned : null } } as TEditorBlock,
    });
  };
  const setMobile = (patch: Partial<TMobileStyle>) => setResponsive({ ...responsive, mobile: { ...mobile, ...patch } });
  const setColumnsProp = (patch: Record<string, boolean>) =>
    setDocument({ [blockId]: { ...block, data: { ...data, props: { ...(data.props ?? {}), ...patch } } } as TEditorBlock });

  const isColumns = block.type === 'ColumnsContainer';
  const columns = isColumns ? columnCount(data.props) : 0;
  const stacks = isColumns && data.props?.stackOnMobile !== false;
  const hasMobileStyle = Object.values(mobile).some((v) => v != null);
  const desktopFontSize =
    block.type === 'Heading' ? HEADING_SIZES[data.props?.level ?? 'h2'] : (style.fontSize ?? 16);

  return (
    <Box px={2} pt={isMobile ? 2 : 0} pb={3} sx={{ width: '100%', boxSizing: 'border-box' }}>
      {!isMobile && <Divider sx={{ mb: 2 }} />}
      <Typography variant="overline" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
        {t('responsive.title')}
      </Typography>
      <Stack spacing={2.5}>
        <Stack spacing={0}>
          {!isMobile && (
            <BooleanInput
              key={`desktop-${resetCount}`}
              label={t('responsive.showOnDesktop')}
              defaultValue={!responsive.hideOnDesktop}
              onChange={(show) => setResponsive({ ...responsive, hideOnDesktop: !show })}
            />
          )}
          <BooleanInput
            key={`mobile-${resetCount}`}
            label={t('responsive.showOnMobile')}
            defaultValue={!responsive.hideOnMobile}
            onChange={(show) => setResponsive({ ...responsive, hideOnMobile: !show })}
          />
        </Stack>

        {isMobile && responsive.hideOnMobile && (
          <Typography variant="body2" color="text.secondary">
            {t('responsive.hiddenOnMobileHint')}
          </Typography>
        )}

        {isColumns && columns > 1 && !(isMobile && responsive.hideOnMobile) && (
          <Stack spacing={0}>
            <BooleanInput
              label={t('responsive.stackOnMobile')}
              defaultValue={stacks}
              onChange={(stackOnMobile) => setColumnsProp({ stackOnMobile })}
            />
            {stacks && columns === 2 && (
              <BooleanInput
                label={t('responsive.reverseOnMobile')}
                defaultValue={!!data.props?.reverseOnMobile}
                onChange={(reverseOnMobile) => setColumnsProp({ reverseOnMobile })}
              />
            )}
          </Stack>
        )}

        {!responsive.hideOnMobile && !isMobile && (
          <Stack spacing={1} alignItems="flex-start">
            <Typography variant="body2" color="text.secondary">
              {hasMobileStyle ? t('responsive.hasMobileStyles') : t('responsive.mobileStylesHint')}
            </Typography>
            <Button size="small" variant="outlined" onClick={() => setSelectedScreenSize('mobile')}>
              {t('responsive.editMobileStyles')}
            </Button>
          </Stack>
        )}

        {!responsive.hideOnMobile && isMobile && (
          <Stack spacing={2.5} key={`styles-${resetCount}`}>
            <Typography variant="body2" color="text.secondary">
              {t('responsive.editingMobile')}
            </Typography>
            {block.type !== 'Spacer' && (
              <PaddingInput
                label={t('responsive.padding')}
                defaultValue={mobile.padding ?? style.padding ?? null}
                onChange={(padding) => setMobile({ padding })}
              />
            )}
            {ALIGNABLE.includes(block.type) && (
              <TextAlignInput
                label={t('responsive.alignment')}
                defaultValue={mobile.textAlign ?? style.textAlign ?? null}
                onChange={(textAlign) => setMobile({ textAlign: (textAlign as TMobileStyle['textAlign']) ?? null })}
              />
            )}
            {SIZED_TEXT.includes(block.type) && (
              <FontSizeInput
                label={t('responsive.fontSize')}
                defaultValue={mobile.fontSize ?? desktopFontSize}
                onChange={(fontSize) => setMobile({ fontSize })}
              />
            )}
            {block.type === 'Text' && (
              <LineHeightInput
                label={t('responsive.lineHeight')}
                defaultValue={mobile.lineHeight ?? style.lineHeight ?? null}
                onChange={(lineHeight) => setMobile({ lineHeight })}
              />
            )}
            {block.type === 'Image' && (
              <Stack spacing={1}>
                <InputLabel shrink>{t('responsive.imageWidth')}</InputLabel>
                <TextField
                  size="small"
                  type="number"
                  defaultValue={mobile.width ?? data.props?.width ?? ''}
                  inputProps={{ min: 16, max: 1200 }}
                  onChange={(ev) => {
                    const width = Number(ev.target.value);
                    setMobile({ width: ev.target.value === '' || !Number.isFinite(width) ? null : width });
                  }}
                />
              </Stack>
            )}
            {hasMobileStyle && (
              <Box>
                <Button
                  size="small"
                  onClick={() => {
                    setResponsive({ ...responsive, mobile: null });
                    setResetCount((n) => n + 1);
                  }}
                >
                  {t('responsive.resetMobileStyles')}
                </Button>
              </Box>
            )}
          </Stack>
        )}

        {isMobile && (
          <>
            <Divider />
            <DesktopSettingsNotice message={t('responsive.desktopSettingsElsewhere')} />
          </>
        )}
      </Stack>
    </Box>
  );
}
