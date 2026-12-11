import { beforeEach, describe, expect, it, vi } from "vitest";

import { useImageFilePicker } from "@/composables/common/useImageFilePicker";
import { MAX_IMAGE_BYTES } from "@/utils/constants/limits.constants";

const imageFile = (type = "image/png", size = 2048): File => {
  const file = new File(["x"], "photo.png", { type });
  Object.defineProperty(file, "size", { value: size });
  return file;
};

const onPick = vi.fn<(file: File) => void>();

beforeEach(() => {
  onPick.mockReset();
});

describe("useImageFilePicker", () => {
  describe("pick", () => {
    it("hands a valid image to onPick", () => {
      const picker = useImageFilePicker({ onPick });
      const file = imageFile();

      picker.pick(file);

      expect(onPick).toHaveBeenCalledWith(file);
      expect(picker.errorKey.value).toBeNull();
    });

    it.each([
      ["an unsupported type", imageFile("image/gif"), "errors.imageInvalidType"],
      [
        "a file that is too large",
        imageFile("image/png", MAX_IMAGE_BYTES + 1),
        "errors.imageTooLarge",
      ],
    ])("sets an error and does not pick %s", (_label, file, errorKey) => {
      const picker = useImageFilePicker({ onPick });

      picker.pick(file);

      expect(onPick).not.toHaveBeenCalled();
      expect(picker.errorKey.value).toBe(errorKey);
    });

    it("clears an earlier error after a valid pick", () => {
      const picker = useImageFilePicker({ onPick });
      picker.pick(imageFile("image/gif"));

      picker.pick(imageFile());

      expect(picker.errorKey.value).toBeNull();
    });

    it("ignores a missing file", () => {
      const picker = useImageFilePicker({ onPick });

      picker.pick(undefined);

      expect(onPick).not.toHaveBeenCalled();
      expect(picker.errorKey.value).toBeNull();
    });

    it("ignores files while disabled", () => {
      const picker = useImageFilePicker({ onPick, isDisabled: () => true });

      picker.pick(imageFile());

      expect(onPick).not.toHaveBeenCalled();
    });
  });

  describe("onFileChange", () => {
    it("picks the chosen file and resets the input so it can be chosen again", () => {
      const picker = useImageFilePicker({ onPick });
      const file = imageFile();
      const input = document.createElement("input");
      input.type = "file";
      Object.defineProperty(input, "files", { value: [file] });
      const valueSetter = vi.spyOn(input, "value", "set");

      picker.onFileChange({ target: input } as unknown as Event);

      expect(onPick).toHaveBeenCalledWith(file);
      expect(valueSetter).toHaveBeenCalledWith("");
    });
  });

  describe("onDrop", () => {
    it("stops the drag highlight and picks the dropped file", () => {
      const picker = useImageFilePicker({ onPick });
      const file = imageFile("image/webp");
      picker.isDragging.value = true;

      picker.onDrop({ dataTransfer: { files: [file] } } as unknown as DragEvent);

      expect(picker.isDragging.value).toBe(false);
      expect(onPick).toHaveBeenCalledWith(file);
    });
  });

  describe("clearError", () => {
    it("removes the current error", () => {
      const picker = useImageFilePicker({ onPick });
      picker.pick(imageFile("image/gif"));

      picker.clearError();

      expect(picker.errorKey.value).toBeNull();
    });
  });
});
