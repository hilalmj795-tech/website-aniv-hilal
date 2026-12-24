export interface CompressedPhotoPair {
  imageBlob: Blob;
  thumbBlob: Blob;
}

function isHeicFile(file: File): boolean {
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return (
    type === 'image/heic' ||
    type === 'image/heif' ||
    name.endsWith('.heic') ||
    name.endsWith('.heif')
  );
}

async function decodeToImageBitmapOrElement(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Gagal membaca gambar.'));
      img.src = url;
    });
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function resizeToJpegBlob(
  img: HTMLImageElement,
  maxSide: number,
  quality: number
): Promise<Blob> {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const scale = Math.min(1, maxSide / Math.max(srcW, srcH));
  const targetW = Math.max(1, Math.round(srcW * scale));
  const targetH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak tersedia.');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Gagal mengompres foto.'))),
      'image/jpeg',
      quality
    );
  });
}

/**
 * Converts HEIC/HEIF (iPhone) if needed, then compresses to max 1600px JPEG
 * plus a 420px thumbnail JPEG right on the device before upload.
 */
export async function compressPhotoForUpload(file: File): Promise<CompressedPhotoPair> {
  let workingBlob: Blob = file;

  if (isHeicFile(file)) {
    const heic2anyModule = await import('heic2any');
    const heic2any = heic2anyModule.default;
    const converted = await heic2any({
      blob: file,
      toType: 'image/jpeg',
      quality: 0.88,
    });
    workingBlob = Array.isArray(converted) ? converted[0] : converted;
  }

  const img = await decodeToImageBitmapOrElement(workingBlob);
  const imageBlob = await resizeToJpegBlob(img, 1600, 0.82);
  const thumbBlob = await resizeToJpegBlob(img, 420, 0.74);

  return { imageBlob, thumbBlob };
}
