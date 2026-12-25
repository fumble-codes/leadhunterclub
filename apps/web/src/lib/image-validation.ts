export type AllowedImageMime = 'image/png' | 'image/jpeg' | 'image/webp'

/**
 * Inspects the first bytes (magic bytes) of a buffer to verify it is genuinely
 * a PNG, JPEG, or WebP image — never trusting filename extensions or client MIME.
 */
export function detectImageMimeFromBytes(buf: Buffer): AllowedImageMime | null {
  if (buf.length < 12) return null

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png'
  }

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg'
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return 'image/webp'
  }

  return null
}

/**
 * Validates an uploaded File against maxBytes and real magic bytes,
 * returning a safe normalized `data:<mime>;base64,...` URL.
 */
export async function validateImageFileToDataUrl(
  file: File,
  maxBytes: number,
): Promise<{ ok: true; dataUrl: string; mime: AllowedImageMime } | { ok: false; error: string }> {
  if (file.size <= 0) {
    return { ok: false, error: 'Image file is empty' }
  }
  if (file.size > maxBytes) {
    const mb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10
    return { ok: false, error: `Image size must be under ${mb}MB` }
  }

  const buffer = Buffer.from(await file.arrayBuffer())
  const detectedMime = detectImageMimeFromBytes(buffer)
  if (!detectedMime) {
    return { ok: false, error: 'Invalid image file. Only genuine PNG, JPEG, or WebP images are allowed.' }
  }

  return {
    ok: true,
    mime: detectedMime,
    dataUrl: `data:${detectedMime};base64,${buffer.toString('base64')}`,
  }
}

/**
 * Validates a base64 data URL string by checking header + magic bytes.
 */
export function validateBase64ImageDataUrl(
  input: string,
  maxBytes: number,
): { ok: true; dataUrl: string } | { ok: false; error: string } {
  const trimmed = input.trim()
  const match = trimmed.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/i)
  if (!match) {
    return { ok: false, error: 'Only PNG, JPEG, or WebP base64 images are allowed.' }
  }
  const buffer = Buffer.from(match[2], 'base64')
  if (buffer.length > maxBytes) {
    const mb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10
    return { ok: false, error: `Image size must be under ${mb}MB` }
  }
  const detectedMime = detectImageMimeFromBytes(buffer)
  if (!detectedMime) {
    return { ok: false, error: 'Invalid image bytes. Only PNG, JPEG, or WebP allowed.' }
  }
  return { ok: true, dataUrl: `data:${detectedMime};base64,${buffer.toString('base64')}` }
}
