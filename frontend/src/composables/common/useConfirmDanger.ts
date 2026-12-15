import type { ConfirmationOptions } from "primevue/confirmationoptions";
import { useConfirm } from "primevue/useconfirm";
import { onScopeDispose, reactive } from "vue";
import { useI18n } from "vue-i18n";

import { CONFIRM_DANGER_GROUP } from "@/utils/constants/ui.constants";

export interface ConfirmDangerOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  errorSummary?: string;
  onConfirm: () => unknown;
  onCancel?: () => void;
}

export interface ConfirmDangerMessage extends ConfirmationOptions {
  closeOnEscape: boolean;
  isConfirming: boolean;
  errorSummary?: string;
  onConfirm: () => Promise<void>;
}

interface ActiveConfirmation {
  message: ConfirmDangerMessage;
  cancel: () => void;
}

let activeConfirmation: ActiveConfirmation | null = null;

function isActive(message: ConfirmDangerMessage): boolean {
  return activeConfirmation?.message === message;
}

export function useConfirmDanger(): (options: ConfirmDangerOptions) => void {
  const confirm = useConfirm();
  const { t } = useI18n();
  let ownConfirmation: ActiveConfirmation | null = null;

  onScopeDispose(() => {
    if (ownConfirmation && activeConfirmation === ownConfirmation) {
      if (!ownConfirmation.message.isConfirming) {
        ownConfirmation.cancel();
        confirm.close();
      }
    }
    ownConfirmation = null;
  });

  return ({
    title,
    message,
    confirmLabel = t("common.delete"),
    cancelLabel = t("common.cancel"),
    errorSummary,
    onConfirm,
    onCancel,
  }) => {
    if (activeConfirmation && !activeConfirmation.message.isConfirming) {
      activeConfirmation.cancel();
    }

    const confirmation: ConfirmDangerMessage = reactive({
      group: CONFIRM_DANGER_GROUP,
      header: title,
      message,
      acceptLabel: confirmLabel,
      rejectLabel: cancelLabel,
      closeOnEscape: true,
      isConfirming: false,
      errorSummary,
      onConfirm: async () => {
        if (confirmation.isConfirming) {
          return;
        }
        confirmation.isConfirming = true;
        confirmation.closeOnEscape = false;
        try {
          await onConfirm();
        } finally {
          confirmation.isConfirming = false;
          confirmation.closeOnEscape = true;
        }
        if (isActive(confirmation)) {
          activeConfirmation = null;
          confirm.close();
        }
      },
      reject: cancel,
      onHide: cancel,
    });

    function cancel(): void {
      if (!isActive(confirmation)) {
        return;
      }
      activeConfirmation = null;
      onCancel?.();
    }

    activeConfirmation = { message: confirmation, cancel };
    ownConfirmation = activeConfirmation;
    confirm.require(confirmation);
  };
}
