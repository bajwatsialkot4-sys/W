import { ManufacturingAttachment } from '../types/marketplace';
import { createClientUuid } from './authUtils';

export const ALLOWED_MANUFACTURING_EXTENSIONS = [
  'jpg',
  'jpeg',
  'png',
  'webp',
  'pdf',
  'svg',
  'ai',
] as const;

export const ALLOWED_QC_PHOTO_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'] as const;

export const MAX_MANUFACTURING_FILE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_MANUFACTURING_ATTACHMENTS = 4;
export const MAX_QC_PHOTOS = 6;

const BLOCKED_EXTENSIONS = new Set([
  'exe',
  'dll',
  'bat',
  'cmd',
  'sh',
  'msi',
  'js',
  'mjs',
  'cjs',
  'ts',
  'html',
  'htm',
  'php',
  'py',
  'rb',
  'jar',
  'apk',
]);

const EXPECTED_MIME_MAP: Record<string, string[]> = {
  jpg: ['image/jpeg', 'image/pjpeg', ''],
  jpeg: ['image/jpeg', 'image/pjpeg', ''],
  png: ['image/png', ''],
  webp: ['image/webp', ''],
  pdf: ['application/pdf', ''],
  svg: ['image/svg+xml', 'text/plain', ''],
  ai: ['application/postscript', 'application/illustrator', 'application/pdf', 'application/octet-stream', ''],
};

const DANGEROUS_SVG_PATTERN =
  /<script\b|<foreignObject\b|\bon[a-z]+\s*=|javascript:|vbscript:|data:text\/html/i;

export interface FileValidationInput {
  name: string;
  type?: string;
  size: number;
}

export interface FileValidationResult {
  valid: boolean;
  ext: string;
  mimeType: string;
  error?: string;
}

export function extractFileExtension(filename: string): string {
  const clean = (filename || '').trim();
  const lastDot = clean.lastIndexOf('.');
  if (lastDot < 0 || lastDot === clean.length - 1) return '';
  return clean.slice(lastDot + 1).toLowerCase();
}

export function isSvgContentSafe(svgText: string): boolean {
  if (!svgText || typeof svgText !== 'string') return false;
  if (DANGEROUS_SVG_PATTERN.test(svgText)) return false;
  return /<svg[\s>]/i.test(svgText);
}

export function validateManufacturingFileMetadata(
  file: FileValidationInput,
  contentTextIfSvg?: string,
  allowedExtensions: readonly string[] = ALLOWED_MANUFACTURING_EXTENSIONS
): FileValidationResult {
  const ext = extractFileExtension(file.name);
  const rawType = (file.type || '').trim().toLowerCase();

  if (!file.name || !ext) {
    return { valid: false, ext: '', mimeType: rawType, error: 'File must have a valid extension.' };
  }

  if (BLOCKED_EXTENSIONS.has(ext) || !allowedExtensions.includes(ext)) {
    return {
      valid: false,
      ext,
      mimeType: rawType,
      error: `Unsupported file type ".${ext}". Allowed formats: ${allowedExtensions
        .map((e) => `.${e}`)
        .join(', ')}.`,
    };
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { valid: false, ext, mimeType: rawType, error: 'Selected file is empty.' };
  }

  if (file.size > MAX_MANUFACTURING_FILE_BYTES) {
    return {
      valid: false,
      ext,
      mimeType: rawType,
      error: `File "${file.name}" exceeds the 2 MB maximum limit (${(
        file.size /
        (1024 * 1024)
      ).toFixed(2)} MB).`,
    };
  }

  const allowedMimes = EXPECTED_MIME_MAP[ext] || [];
  if (rawType && allowedMimes.length > 0 && !allowedMimes.includes(rawType)) {
    return {
      valid: false,
      ext,
      mimeType: rawType,
      error: `File MIME type "${rawType}" does not match ".${ext}".`,
    };
  }

  if (ext === 'svg' && typeof contentTextIfSvg === 'string' && !isSvgContentSafe(contentTextIfSvg)) {
    return {
      valid: false,
      ext,
      mimeType: rawType,
      error: 'SVG file rejected because it contains active scripts or unsafe markup.',
    };
  }

  const resolvedMime =
    rawType ||
    (ext === 'jpg' || ext === 'jpeg'
      ? 'image/jpeg'
      : ext === 'png'
      ? 'image/png'
      : ext === 'webp'
      ? 'image/webp'
      : ext === 'pdf'
      ? 'application/pdf'
      : ext === 'svg'
      ? 'image/svg+xml'
      : 'application/postscript');

  return { valid: true, ext, mimeType: resolvedMime };
}

export function validateExternalDesignUrl(rawUrl: string): {
  valid: boolean;
  normalizedUrl?: string;
  error?: string;
} {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return { valid: false, error: 'Please enter an HTTPS link.' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return {
        valid: false,
        error: 'External tech-pack or design links must start with https://',
      };
    }
    return { valid: true, normalizedUrl: parsed.toString() };
  } catch {
    return { valid: false, error: 'Invalid URL format.' };
  }
}

async function compressRasterImageToDataUrl(
  file: File,
  maxWidth = 1000,
  maxDataUrlBytes = 90 * 1024
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid or corrupted image file.'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        let quality = 0.78;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > maxDataUrlBytes && quality > 0.3) {
          quality -= 0.12;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        if (dataUrl.length > maxDataUrlBytes) {
          reject(
            new Error(
              'Image remains too large after compression. Please upload a smaller image or link via cloud URL.'
            )
          );
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

async function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(file);
  });
}

async function tryUploadToCloudinary(file: File): Promise<string | null> {
  const cloudName = (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string | undefined)?.trim();
  const uploadPreset = (import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string | undefined)?.trim();
  if (!cloudName || !uploadPreset) return null;

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', uploadPreset);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/auto/upload`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) {
    throw new Error(`Cloud upload failed (HTTP ${res.status}).`);
  }
  const json = (await res.json()) as { secure_url?: string };
  if (!json.secure_url) {
    throw new Error('Cloud upload did not return a secure URL.');
  }
  return json.secure_url;
}

export async function processManufacturingAttachmentFile(
  file: File
): Promise<ManufacturingAttachment> {
  const ext = extractFileExtension(file.name);
  let svgText: string | undefined;
  if (ext === 'svg') {
    svgText = await file.text();
  }

  const check = validateManufacturingFileMetadata(
    { name: file.name, type: file.type, size: file.size },
    svgText,
    ALLOWED_MANUFACTURING_EXTENSIONS
  );
  if (!check.valid) {
    throw new Error(check.error || 'Invalid file attachment.');
  }

  const now = new Date().toISOString();
  const cloudUrl = await tryUploadToCloudinary(file);
  if (cloudUrl) {
    return {
      id: createClientUuid('att'),
      name: file.name.slice(0, 120),
      mimeType: check.mimeType,
      sizeBytes: file.size,
      url: cloudUrl,
      storageMode: 'cloudinary',
      uploadedAt: now,
    };
  }

  if (['jpg', 'jpeg', 'png', 'webp'].includes(check.ext)) {
    const compressed = await compressRasterImageToDataUrl(file);
    return {
      id: createClientUuid('att'),
      name: file.name.slice(0, 120),
      mimeType: 'image/jpeg',
      sizeBytes: file.size,
      url: compressed,
      storageMode: 'inline_preview',
      uploadedAt: now,
    };
  }

  if (check.ext === 'svg' && svgText) {
    if (svgText.length > 60 * 1024) {
      throw new Error(
        'SVG file exceeds 60 KB inline storage limit. Paste a Google Drive / Dropbox / Figma HTTPS link instead.'
      );
    }
    const encoded = `data:image/svg+xml;utf8,${encodeURIComponent(svgText)}`;
    return {
      id: createClientUuid('att'),
      name: file.name.slice(0, 120),
      mimeType: 'image/svg+xml',
      sizeBytes: file.size,
      url: encoded,
      storageMode: 'inline_preview',
      uploadedAt: now,
    };
  }

  // PDF / AI files without external Cloudinary configured
  if (file.size <= 110 * 1024) {
    const dataUrl = await readFileAsDataUrl(file);
    return {
      id: createClientUuid('att'),
      name: file.name.slice(0, 120),
      mimeType: check.mimeType,
      sizeBytes: file.size,
      url: dataUrl,
      storageMode: 'inline_preview',
      uploadedAt: now,
    };
  }

  throw new Error(
    `Direct cloud hosting (Cloudinary) is not configured for large .${check.ext.toUpperCase()} files (>110 KB). Please paste a Google Drive, Dropbox, or Figma HTTPS link instead.`
  );
}

export async function processQcInspectionPhoto(file: File): Promise<string> {
  const check = validateManufacturingFileMetadata(
    { name: file.name, type: file.type, size: file.size },
    undefined,
    ALLOWED_QC_PHOTO_EXTENSIONS
  );
  if (!check.valid) {
    throw new Error(check.error || 'Invalid QC inspection photo.');
  }

  const cloudUrl = await tryUploadToCloudinary(file);
  if (cloudUrl) return cloudUrl;

  return compressRasterImageToDataUrl(file, 900, 80 * 1024);
}
