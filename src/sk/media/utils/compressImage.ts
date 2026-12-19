/** Dynamic image compression wrapper using browser-image-compression (EXIF-aware). */
export interface SkCompressImageOptions {
  maxSizeMB?: number;
  maxWidthOrHeight?: number;
  useWebWorker?: boolean;
  fileType?: string;
}

export interface SkCompressedImageResult {
  file: File;
  width?: number;
  height?: number;
}

function readImageDimensions(file: File | Blob): Promise<{ width?: number; height?: number }> {
  if (typeof window === "undefined" || typeof Image === "undefined" || typeof URL === "undefined") {
    return Promise.resolve({});
  }
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const dims = { width: img.naturalWidth, height: img.naturalHeight };
      URL.revokeObjectURL(objectUrl);
      resolve(dims);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({});
    };
    img.src = objectUrl;
  });
}

function isHeicFile(file: File): boolean {
  const mime = (file.type || "").toLowerCase();
  const name = (file.name || "").toLowerCase();
  return (
    mime === "image/heic" ||
    mime === "image/heif" ||
    name.endsWith(".heic") ||
    name.endsWith(".heif")
  );
}

export async function skCompressImage(
  file: File,
  options: SkCompressImageOptions = {}
): Promise<SkCompressedImageResult> {
  const maxSizeMB = options.maxSizeMB ?? 1;
  const maxWidthOrHeight = options.maxWidthOrHeight ?? 1920;
  const useWebWorker = options.useWebWorker ?? true;
  const targetType = options.fileType ?? (isHeicFile(file) ? "image/jpeg" : undefined);

  const mod = await import("browser-image-compression");
  const imageCompression = mod.default ?? (mod as unknown as typeof mod.default);

  const compressedBlob = await imageCompression(file, {
    maxSizeMB,
    maxWidthOrHeight,
    useWebWorker,
    preserveExif: false,
    ...(targetType ? { fileType: targetType } : {}),
  });

  const nextName =
    targetType === "image/jpeg" && isHeicFile(file)
      ? file.name.replace(/\.(heic|heif)$/i, ".jpg")
      : file.name;

  const resultBlob: File | Blob = compressedBlob;
  const outputFile =
    resultBlob instanceof File
      ? resultBlob
      : new File([resultBlob], nextName, {
          type: targetType ?? resultBlob.type ?? file.type ?? "image/jpeg",
        });

  const dims = await readImageDimensions(outputFile);
  return {
    file: outputFile,
    width: dims.width,
    height: dims.height,
  };
}
