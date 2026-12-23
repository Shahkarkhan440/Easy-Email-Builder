import React, { useCallback, useRef, useState } from 'react';

import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';

import { useTranslation } from '../../i18n/useTranslation';

type TReplaceConfirmRequest = {
  title: string;
  message: string;
  confirmLabel: string;
};

/**
 * Asks before something on the left panel replaces what is on the canvas. `confirm` resolves true
 * when the user agrees, false when they keep what they have (Cancel, Escape or a click outside).
 * Render `dialog` once, next to the buttons that call `confirm`.
 */
export function useReplaceConfirm() {
  const { t } = useTranslation();
  const [request, setRequest] = useState<TReplaceConfirmRequest | null>(null);
  const resolveRef = useRef<((confirmed: boolean) => void) | null>(null);

  const confirm = useCallback((next: TReplaceConfirmRequest) => {
    // A second request while one is open answers the first with "keep".
    resolveRef.current?.(false);
    setRequest(next);
    return new Promise<boolean>((resolve) => {
      resolveRef.current = resolve;
    });
  }, []);

  const close = (confirmed: boolean) => {
    resolveRef.current?.(confirmed);
    resolveRef.current = null;
    setRequest(null);
  };

  const dialog = (
    <Dialog open={request !== null} onClose={() => close(false)} maxWidth="xs" fullWidth>
      <DialogTitle>{request?.title}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary">
          {request?.message}
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" onClick={() => close(false)}>
          {t('common.keepCurrent')}
        </Button>
        <Button variant="contained" color="error" onClick={() => close(true)} autoFocus>
          {request?.confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );

  return { confirm, dialog };
}
