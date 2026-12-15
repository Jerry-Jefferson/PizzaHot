import {
  AVATAR_OUTPUT_QUALITY,
  AVATAR_OUTPUT_SIZE,
  AVATAR_OUTPUT_TYPE,
} from "@/utils/constants/limits.constants";

const EXTENSION_BY_TYPE: Readonly<Record<string, string>> = {
  "image/webp": "webp",
  "image/png": "png",
  "image/jpeg": "jpg",
};

function extensionOf(type: string): string {
  return EXTENSION_BY_TYPE[type] ?? "png";
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("The canvas could not be encoded as an image"));
        }
      },
      AVATAR_OUTPUT_TYPE,
      AVATAR_OUTPUT_QUALITY
    );
  });
}

export async function cropImageToSquare(file: File, zoom: number): Promise<File> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const side = Math.min(bitmap.width, bitmap.height) / zoom;
    const sourceX = (bitmap.width - side) / 2;
    const sourceY = (bitmap.height - side) / 2;

    const canvas = document.createElement("canvas");
    canvas.width = AVATAR_OUTPUT_SIZE;
    canvas.height = AVATAR_OUTPUT_SIZE;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Canvas 2D context is unavailable");
    }
    context.imageSmoothingQuality = "high";
    context.drawImage(
      bitmap,
      sourceX,
      sourceY,
      side,
      side,
      0,
      0,
      AVATAR_OUTPUT_SIZE,
      AVATAR_OUTPUT_SIZE
    );

    const blob = await canvasToBlob(canvas);
    return new File([blob], `avatar.${extensionOf(blob.type)}`, { type: blob.type });
  } finally {
    bitmap.close();
  }
}
