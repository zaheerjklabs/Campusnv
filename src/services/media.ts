import type { AssetInventoryItem, VisualAssetType } from '../types/campus';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
const MAX_IMAGE_BYTES = 25 * 1024 * 1024; // 25 MB
const MAX_VIDEO_BYTES = 250 * 1024 * 1024; // 250 MB

export interface FileValidationResult {
  valid: boolean;
  reason?: string;
}

export function validateCampusAssetFile(file: File): FileValidationResult {
  const isImage = ALLOWED_IMAGE_TYPES.includes(file.type);
  const isVideo = ALLOWED_VIDEO_TYPES.includes(file.type);

  if (!isImage && !isVideo) {
    return {
      valid: false,
      reason: `Unsupported file type "${file.type || 'unknown'}". Allowed: JPG, PNG, WebP, MP4, WebM, MOV.`,
    };
  }

  if (isImage && file.size > MAX_IMAGE_BYTES) {
    return {
      valid: false,
      reason: `Image exceeds 25 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`,
    };
  }

  if (isVideo && file.size > MAX_VIDEO_BYTES) {
    return {
      valid: false,
      reason: `Video exceeds 250 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`,
    };
  }

  return { valid: true };
}

function readImageDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const dims = { width: img.naturalWidth, height: img.naturalHeight };
      URL.revokeObjectURL(url);
      resolve(dims);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read image dimensions'));
    };
    img.src = url;
  });
}

function readVideoMetadata(
  file: File
): Promise<{ width: number; height: number; durationSeconds: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onloadedmetadata = () => {
      const meta = {
        width: video.videoWidth,
        height: video.videoHeight,
        durationSeconds: Number.isFinite(video.duration)
          ? Number(video.duration.toFixed(1))
          : 0,
      };
      URL.revokeObjectURL(url);
      resolve(meta);
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read video metadata'));
    };
    video.src = url;
  });
}

/**
 * Inspects a local file without guessing its campus location from filename.
 * Requires manual admin verification before treating any 2:1 image as a 360° panorama.
 */
export async function inspectCampusAssetFile(file: File): Promise<AssetInventoryItem> {
  const isVideo = file.type.startsWith('video/');
  let width: number | null = null;
  let height: number | null = null;
  let durationSeconds: number | null = null;
  let assetType: VisualAssetType = isVideo ? 'video' : 'photo';
  let notes = 'Awaiting manual location assignment and verification.';

  if (isVideo) {
    try {
      const meta = await readVideoMetadata(file);
      width = meta.width;
      height = meta.height;
      durationSeconds = meta.durationSeconds;
      notes = 'Walking video candidate. Assign start/end locations and route segment.';
    } catch {
      notes = 'Video metadata could not be extracted in browser.';
    }
  } else {
    try {
      const dims = await readImageDimensions(file);
      width = dims.width;
      height = dims.height;
      const ratio = height > 0 ? width / height : 0;
      if (Math.abs(ratio - 2.0) <= 0.08 && width >= 2000) {
        notes =
          '2:1 aspect ratio detected (possible 360° equirectangular panorama). Verify manually before enabling Panorama mode.';
      }
    } catch {
      notes = 'Image dimensions could not be extracted.';
    }
  }

  return {
    id: crypto.randomUUID(),
    filename: file.name,
    assetType,
    mimeType: file.type,
    fileSizeBytes: file.size,
    width,
    height,
    durationSeconds,
    hasGpsMetadata: false,
    latitude: null,
    longitude: null,
    heading: null,
    assignedLocationId: null,
    processingStatus: 'pending_assignment',
    previewUrl: URL.createObjectURL(file),
    notes,
  };
}
