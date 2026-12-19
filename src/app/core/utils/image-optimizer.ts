export interface OptimizeImageOptions {
  /** Maximum allowed byte size for the resulting file (default: 4.5 MB, safely under the 5 MB S3 limit). */
  maxBytes?: number;
  /** Maximum width or height in pixels for the initial pass (default: 2048). */
  maxDimension?: number;
  /** Prefer WebP output when supported by the browser (default: true; set false for WhatsApp image messages). */
  preferWebp?: boolean;
  /**
   * When true, images already under maxBytes and under softTargetBytes are kept untouched.
   * When false (default), images over softTargetBytes (1.5 MB) or over maxDimension are also gently optimized.
   */
  onlyWhenOversized?: boolean;
  /** Soft size threshold above which images are gently optimized even if under maxBytes (default: 1.5 MB). */
  softTargetBytes?: number;
}

const OPTIMIZABLE_IMAGE_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const DEFAULT_MAX_BYTES = Math.floor(4.5 * 1024 * 1024); // 4.5 MB (under backend 5 MB cap)
const DEFAULT_SOFT_TARGET_BYTES = Math.floor(1.5 * 1024 * 1024); // 1.5 MB
const DEFAULT_MAX_DIMENSION = 2048;
const MIN_DIMENSION = 640;

let cachedWebpSupport: boolean | null = null;

function supportsWebpCanvasExport(): boolean {
  if (cachedWebpSupport !== null) return cachedWebpSupport;
  if (typeof document === 'undefined') {
    cachedWebpSupport = false;
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 2;
    cachedWebpSupport = canvas.toDataURL('image/webp').startsWith('data:image/webp');
  } catch {
    cachedWebpSupport = false;
  }
  return cachedWebpSupport;
}

function replaceExtension(fileName: string, mimeType: string): string {
  const ext = mimeType === 'image/webp' ? '.webp' : mimeType === 'image/png' ? '.png' : '.jpg';
  const clean = (fileName || 'imagen').trim();
  if (/\.[a-z0-9]{2,5}$/i.test(clean)) {
    return clean.replace(/\.[a-z0-9]{2,5}$/i, ext);
  }
  return `${clean}${ext}`;
}

interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}

async function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close()
      };
    } catch {
      // Fall back to HTMLImageElement below
    }
  }

  return new Promise<DecodedImage>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(url)
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('No se pudo leer la imagen para optimizarla.'));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mimeType, quality);
    } catch {
      resolve(null);
    }
  });
}

function renderToCanvas(source: CanvasImageSource, width: number, height: number, fillWhite: boolean): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Contexto 2D no disponible para optimizar imagen.');
  }
  if (fillWhite) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/**
 * Automatically resizes and compresses raster images (JPG, PNG, WebP) so they fit
 * comfortably under the upload limit (e.g. 5 MB for editor/gallery assets, 8 MB for album photos).
 *
 * - Animated GIFs, SVGs, videos, audio, and PDFs are returned untouched.
 * - If an image exceeds `maxBytes`, iteratively lowers quality and/or dimensions until it fits.
 * - Never returns a larger file than the original when the original was already under `maxBytes`.
 */
export async function optimizeImageForUpload(file: File, options: OptimizeImageOptions = {}): Promise<File> {
  if (!file || typeof document === 'undefined') return file;
  const mime = (file.type || '').toLowerCase();
  if (!OPTIMIZABLE_IMAGE_TYPES.has(mime)) {
    return file;
  }

  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const softTargetBytes = Math.min(options.softTargetBytes ?? DEFAULT_SOFT_TARGET_BYTES, maxBytes);
  const maxDimension = options.maxDimension ?? DEFAULT_MAX_DIMENSION;
  const preferWebp = options.preferWebp !== false;
  const onlyWhenOversized = options.onlyWhenOversized === true;

  if (onlyWhenOversized && file.size <= maxBytes) {
    return file;
  }

  let decoded: DecodedImage | null = null;
  try {
    decoded = await decodeImage(file);
    const { width: origW, height: origH, source } = decoded;
    const longestSide = Math.max(origW, origH);

    // Already small enough in both file size and pixel dimensions
    if (file.size <= softTargetBytes && longestSide <= maxDimension) {
      return file;
    }

    const useWebp = preferWebp && supportsWebpCanvasExport();
    const targetMime = useWebp ? 'image/webp' : 'image/jpeg';
    const fillWhite = targetMime === 'image/jpeg';

    const initialScale = longestSide > maxDimension ? maxDimension / longestSide : 1;
    let currentWidth = Math.max(1, Math.round(origW * initialScale));
    let currentHeight = Math.max(1, Math.round(origH * initialScale));

    const qualitySteps = [0.85, 0.78, 0.7, 0.62, 0.52, 0.42];
    let bestBlob: Blob | null = null;

    for (let dimPass = 0; dimPass < 5; dimPass++) {
      const canvas = renderToCanvas(source, currentWidth, currentHeight, fillWhite);

      for (const quality of qualitySteps) {
        const blob = await canvasToBlob(canvas, targetMime, quality);
        if (!blob) continue;
        if (!bestBlob || blob.size < bestBlob.size) {
          bestBlob = blob;
        }
        if (blob.size <= maxBytes) {
          // If the original was already under maxBytes, only replace if we actually saved bytes
          if (file.size <= maxBytes && blob.size >= file.size) {
            return file;
          }
          const outMime = blob.type || targetMime;
          return new File([blob], replaceExtension(file.name, outMime), {
            type: outMime,
            lastModified: Date.now()
          });
        }
      }

      // Still above maxBytes: shrink dimensions by ~22% and retry
      const nextLongest = Math.max(currentWidth, currentHeight) * 0.78;
      if (nextLongest < MIN_DIMENSION) break;
      currentWidth = Math.max(1, Math.round(currentWidth * 0.78));
      currentHeight = Math.max(1, Math.round(currentHeight * 0.78));
    }

    if (bestBlob && (bestBlob.size < file.size || file.size > maxBytes)) {
      const outMime = bestBlob.type || targetMime;
      return new File([bestBlob], replaceExtension(file.name, outMime), {
        type: outMime,
        lastModified: Date.now()
      });
    }

    return file;
  } catch {
    return file;
  } finally {
    decoded?.cleanup();
  }
}
