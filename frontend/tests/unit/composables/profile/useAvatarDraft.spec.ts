import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope } from "vue";

import { useAvatarDraft } from "@/composables/profile/useAvatarDraft";
import { cropImageToSquare } from "@/utils/image-crop";

vi.mock("@/utils/image-crop", () => ({
  cropImageToSquare: vi.fn(),
}));

const photo = (type = "image/png"): File => new File(["x"], "photo.png", { type });

const scope = effectScope();

function setup() {
  const draft = scope.run(() => useAvatarDraft());
  if (!draft) {
    throw new Error("useAvatarDraft did not return a draft");
  }
  return draft;
}

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => "blob:preview");
  URL.revokeObjectURL = vi.fn();
  vi.mocked(cropImageToSquare).mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useAvatarDraft", () => {
  describe("pick", () => {
    it("keeps a valid photo as the draft and resets the zoom", () => {
      const draft = setup();
      draft.zoom.value = 1.5;
      const file = photo();

      draft.pick(file);

      expect(draft.draftFile.value).toBe(file);
      expect(draft.zoom.value).toBe(1);
    });

    it("keeps the previous draft when the new file is invalid", () => {
      const draft = setup();
      const file = photo();
      draft.pick(file);

      draft.pick(photo("image/gif"));

      expect(draft.draftFile.value).toBe(file);
      expect(draft.errorKey.value).toBe("errors.imageInvalidType");
    });
  });

  describe("clear", () => {
    it("resets the draft, the zoom and the error", () => {
      const draft = setup();
      draft.pick(photo());
      draft.zoom.value = 1.5;
      draft.pick(photo("image/gif"));

      draft.clear();

      expect(draft.draftFile.value).toBeNull();
      expect(draft.zoom.value).toBe(1);
      expect(draft.errorKey.value).toBeNull();
    });
  });

  describe("toCroppedFile", () => {
    it("returns null without a draft", async () => {
      const draft = setup();

      const result = await draft.toCroppedFile();

      expect(result).toBeNull();
      expect(cropImageToSquare).not.toHaveBeenCalled();
    });

    it("crops the draft at the current zoom", async () => {
      const cropped = new File(["y"], "avatar.webp", { type: "image/webp" });
      vi.mocked(cropImageToSquare).mockResolvedValue(cropped);
      const draft = setup();
      const file = photo();
      draft.pick(file);
      draft.zoom.value = 1.25;

      const result = await draft.toCroppedFile();

      expect(cropImageToSquare).toHaveBeenCalledWith(file, 1.25);
      expect(result).toBe(cropped);
    });
  });
});
