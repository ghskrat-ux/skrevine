/** Select best supported MediaRecorder MIME type without assuming WebM (iOS Safari fallback). */
export const SK_AUDIO_MIME_CANDIDATES: readonly string[] = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4;codecs=mp4a.40.2",
  "audio/mp4",
  "audio/ogg;codecs=opus",
];

export const SK_VIDEO_MIME_CANDIDATES: readonly string[] = [
  "video/webm;codecs=vp8,opus",
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8",
  "video/webm",
  "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
  "video/mp4",
];

export function skIsMimeSupported(mime: string): boolean {
  if (typeof MediaRecorder === "undefined") return false;
  if (typeof MediaRecorder.isTypeSupported !== "function") return false;
  try {
    return MediaRecorder.isTypeSupported(mime);
  } catch {
    return false;
  }
}

export function skPickMimeType(candidates: readonly string[]): string | null {
  for (const mime of candidates) {
    if (skIsMimeSupported(mime)) return mime;
  }
  return null;
}

export function skPickAudioMimeType(): string | null {
  return skPickMimeType(SK_AUDIO_MIME_CANDIDATES);
}

export function skPickVideoMimeType(): string | null {
  return skPickMimeType(SK_VIDEO_MIME_CANDIDATES);
}

export function skExtensionFromMime(mime: string): string {
  const base = mime.split(";")[0]?.trim().toLowerCase() ?? "";
  if (base.includes("webm")) return "webm";
  if (base.includes("mp4") || base.includes("aac")) return "mp4";
  if (base.includes("ogg")) return "ogg";
  if (base.includes("mpeg")) return "mp3";
  if (base.includes("wav")) return "wav";
  if (base.includes("png")) return "png";
  if (base.includes("jpeg") || base.includes("jpg")) return "jpg";
  if (base.includes("webp")) return "webp";
  return "bin";
}
