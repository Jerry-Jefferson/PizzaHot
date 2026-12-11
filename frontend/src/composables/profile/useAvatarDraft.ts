import { readonly, type Ref, ref, shallowRef } from "vue";

import { type ImageFilePicker, useImageFilePicker } from "@/composables/common/useImageFilePicker";
import { useObjectUrl } from "@/composables/common/useObjectUrl";
import { AVATAR_ZOOM_MIN } from "@/utils/constants/limits.constants";
import { cropImageToSquare } from "@/utils/image-crop";

interface AvatarDraft extends ImageFilePicker {
  draftFile: Readonly<Ref<File | null>>;
  previewUrl: Readonly<Ref<string | null>>;
  zoom: Ref<number>;
  clear: () => void;
  toCroppedFile: () => Promise<File | null>;
}

export function useAvatarDraft(isDisabled: () => boolean = () => false): AvatarDraft {
  const draftFile = shallowRef<File | null>(null);
  const zoom = ref(AVATAR_ZOOM_MIN);
  const previewUrl = useObjectUrl(draftFile);
  const picker = useImageFilePicker({
    onPick: (file) => {
      draftFile.value = file;
      zoom.value = AVATAR_ZOOM_MIN;
    },
    isDisabled,
  });

  function clear(): void {
    draftFile.value = null;
    zoom.value = AVATAR_ZOOM_MIN;
    picker.clearError();
  }

  async function toCroppedFile(): Promise<File | null> {
    return draftFile.value ? cropImageToSquare(draftFile.value, zoom.value) : null;
  }

  return { ...picker, draftFile: readonly(draftFile), previewUrl, zoom, clear, toCroppedFile };
}
