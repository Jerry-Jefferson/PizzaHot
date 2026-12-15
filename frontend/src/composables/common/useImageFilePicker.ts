import { readonly, type Ref, ref } from "vue";

import type { MessageKey } from "@/locales/en";
import { getImageFileErrorKey } from "@/utils/media";

interface ImageFilePickerOptions {
  onPick: (file: File) => void;
  isDisabled?: () => boolean;
}

export interface ImageFilePicker {
  errorKey: Readonly<Ref<MessageKey | null>>;
  isDragging: Ref<boolean>;
  pick: (file: File | undefined) => void;
  onFileChange: (event: Event) => void;
  onDrop: (event: DragEvent) => void;
  clearError: () => void;
}

export function useImageFilePicker({
  onPick,
  isDisabled = () => false,
}: ImageFilePickerOptions): ImageFilePicker {
  const errorKey = ref<MessageKey | null>(null);
  const isDragging = ref(false);

  function pick(file: File | undefined): void {
    if (!file || isDisabled()) {
      return;
    }
    errorKey.value = getImageFileErrorKey(file);
    if (errorKey.value === null) {
      onPick(file);
    }
  }

  function onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    pick(input.files?.[0]);
    input.value = "";
  }

  function onDrop(event: DragEvent): void {
    isDragging.value = false;
    pick(event.dataTransfer?.files[0]);
  }

  function clearError(): void {
    errorKey.value = null;
  }

  return { errorKey: readonly(errorKey), isDragging, pick, onFileChange, onDrop, clearError };
}
