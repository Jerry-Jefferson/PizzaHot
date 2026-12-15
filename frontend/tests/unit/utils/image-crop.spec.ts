import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";

import { AVATAR_OUTPUT_SIZE } from "@/utils/constants/limits.constants";
import { cropImageToSquare } from "@/utils/image-crop";

interface FakeBitmap {
  width: number;
  height: number;
  close: ReturnType<typeof vi.fn>;
}

const source = new File(["x"], "photo.jpg", { type: "image/jpeg" });

let bitmap: FakeBitmap;
let drawImage: ReturnType<typeof vi.fn>;
let encodedBlob: Blob | null;
let canvasSize: { width: number; height: number };
let getContext: MockInstance<HTMLCanvasElement["getContext"]>;

function fakeGetContext(this: HTMLCanvasElement): CanvasRenderingContext2D {
  canvasSize = { width: this.width, height: this.height };
  return { drawImage, imageSmoothingQuality: "low" } as unknown as CanvasRenderingContext2D;
}

function stubBitmap(width: number, height: number): void {
  bitmap = { width, height, close: vi.fn() };
}

beforeEach(() => {
  stubBitmap(800, 600);
  drawImage = vi.fn();
  encodedBlob = new Blob(["webp"], { type: "image/webp" });
  canvasSize = { width: 0, height: 0 };

  vi.stubGlobal(
    "createImageBitmap",
    vi.fn(() => Promise.resolve(bitmap))
  );
  getContext = vi
    .spyOn(HTMLCanvasElement.prototype, "getContext")
    .mockImplementation(fakeGetContext);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback) => {
    callback(encodedBlob);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("cropImageToSquare", () => {
  it("draws the centred square of a landscape image", async () => {
    await cropImageToSquare(source, 1);

    expect(drawImage).toHaveBeenCalledWith(
      bitmap,
      100,
      0,
      600,
      600,
      0,
      0,
      AVATAR_OUTPUT_SIZE,
      AVATAR_OUTPUT_SIZE
    );
  });

  it("draws the centred square of a portrait image", async () => {
    stubBitmap(400, 1000);

    await cropImageToSquare(source, 1);

    expect(drawImage).toHaveBeenCalledWith(
      bitmap,
      0,
      300,
      400,
      400,
      0,
      0,
      AVATAR_OUTPUT_SIZE,
      AVATAR_OUTPUT_SIZE
    );
  });

  it("takes a smaller centred square when zoomed in", async () => {
    await cropImageToSquare(source, 2);

    expect(drawImage).toHaveBeenCalledWith(
      bitmap,
      250,
      150,
      300,
      300,
      0,
      0,
      AVATAR_OUTPUT_SIZE,
      AVATAR_OUTPUT_SIZE
    );
  });

  it("applies the EXIF orientation when decoding", async () => {
    await cropImageToSquare(source, 1);

    expect(createImageBitmap).toHaveBeenCalledWith(source, { imageOrientation: "from-image" });
  });

  it("renders a square canvas of the output size", async () => {
    await cropImageToSquare(source, 1);

    expect(canvasSize).toEqual({ width: AVATAR_OUTPUT_SIZE, height: AVATAR_OUTPUT_SIZE });
  });

  it("returns a WebP file named avatar.webp", async () => {
    const result = await cropImageToSquare(source, 1);

    expect(result.name).toBe("avatar.webp");
    expect(result.type).toBe("image/webp");
  });

  it("names the file avatar.png when the browser falls back to PNG", async () => {
    encodedBlob = new Blob(["png"], { type: "image/png" });

    const result = await cropImageToSquare(source, 1);

    expect(result.name).toBe("avatar.png");
    expect(result.type).toBe("image/png");
  });

  it("rejects when the canvas cannot be encoded", async () => {
    encodedBlob = null;

    await expect(cropImageToSquare(source, 1)).rejects.toThrow("could not be encoded");
  });

  it("rejects when there is no 2D context", async () => {
    getContext.mockReturnValue(null);

    await expect(cropImageToSquare(source, 1)).rejects.toThrow("Canvas 2D context is unavailable");
  });

  it("closes the bitmap after a successful crop", async () => {
    await cropImageToSquare(source, 1);

    expect(bitmap.close).toHaveBeenCalledOnce();
  });

  it("closes the bitmap when the crop fails", async () => {
    encodedBlob = null;

    await cropImageToSquare(source, 1).catch(() => undefined);

    expect(bitmap.close).toHaveBeenCalledOnce();
  });
});
