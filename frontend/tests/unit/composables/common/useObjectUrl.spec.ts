import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { effectScope, nextTick, ref } from "vue";

import { useObjectUrl } from "@/composables/common/useObjectUrl";

const fileNamed = (name: string): File => new File(["x"], name, { type: "image/png" });

const createObjectURL = vi.fn((file: File) => `blob:${file.name}`);
const revokeObjectURL = vi.fn();

beforeEach(() => {
  createObjectURL.mockClear();
  revokeObjectURL.mockReset();
  URL.createObjectURL = createObjectURL;
  URL.revokeObjectURL = revokeObjectURL;
});

afterEach(() => {
  vi.restoreAllMocks();
});

function setup(initial: File | null) {
  const file = ref<File | null>(initial);
  const scope = effectScope();
  const url = scope.run(() => useObjectUrl(file));
  if (!url) {
    throw new Error("useObjectUrl did not return a ref");
  }
  return { file, url, scope };
}

describe("useObjectUrl", () => {
  it("is null when there is no file", () => {
    const { url } = setup(null);

    expect(url.value).toBeNull();
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  it("creates a URL for the initial file", () => {
    const { url } = setup(fileNamed("first.png"));

    expect(url.value).toBe("blob:first.png");
  });

  it("revokes the old URL when the file changes", async () => {
    const { file, url } = setup(fileNamed("first.png"));

    file.value = fileNamed("second.png");
    await nextTick();

    expect(revokeObjectURL).toHaveBeenCalledWith("blob:first.png");
    expect(url.value).toBe("blob:second.png");
  });

  it("revokes the URL and becomes null when the file is cleared", async () => {
    const { file, url } = setup(fileNamed("first.png"));

    file.value = null;
    await nextTick();

    expect(revokeObjectURL).toHaveBeenCalledWith("blob:first.png");
    expect(url.value).toBeNull();
  });

  it("revokes the URL when its scope is disposed", () => {
    const { scope } = setup(fileNamed("first.png"));

    scope.stop();

    expect(revokeObjectURL).toHaveBeenCalledWith("blob:first.png");
  });
});
