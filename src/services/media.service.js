import { PHOTO_MAX_BYTES, PHOTO_MAX_SIDE } from '../config/constants.js';

export function isCameraSupported() {
  return Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
}

export async function openRearCameraStream() {
  return navigator.mediaDevices.getUserMedia({
    video: { facingMode: 'environment' },
  });
}

export function stopMediaStream(stream) {
  if (stream) {
    stream.getTracks().forEach((track) => track.stop());
  }
}

export function captureVideoFrameToBlob(videoElement, quality = 0.95) {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    canvas.width = videoElement.videoWidth;
    canvas.height = videoElement.videoHeight;
    canvas.getContext('2d').drawImage(videoElement, 0, 0);
    canvas.toBlob((blob) => resolve(blob), 'image/jpeg', quality);
  });
}

async function loadImageSource(file) {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    return { src: bitmap, w: bitmap.width, h: bitmap.height };
  } catch {
    // Fallback jika imageOrientation tidak didukung
  }

  try {
    const bitmap = await createImageBitmap(file);
    return { src: bitmap, w: bitmap.width, h: bitmap.height };
  } catch {
    // Fallback ke elemen Image standar
  }

  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  await img.decode();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return { src: img, w: img.naturalWidth, h: img.naturalHeight };
}

/**
 * Mengompresi gambar ke JPEG di bawah PHOTO_MAX_BYTES (450 KB) dengan menurunkan kualitas lalu resolusi.
 */
export async function compressImageToJpeg(file) {
  const source = await loadImageSource(file);
  let side = PHOTO_MAX_SIDE;

  for (let attempt = 0; attempt < 6; attempt++) {
    const ratio = Math.min(1, side / Math.max(source.w, source.h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(source.w * ratio);
    canvas.height = Math.round(source.h * ratio);

    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; // PNG transparan → latar putih
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source.src, 0, 0, canvas.width, canvas.height);

    for (const quality of [0.85, 0.75, 0.65, 0.55, 0.45]) {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
      if (blob && blob.size <= PHOTO_MAX_BYTES) return blob;
    }
    side = Math.round(side * 0.8);
  }

  return null;
}
