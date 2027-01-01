// 素材解析（Next/Worker 版）：灵兽精灵图与演示动图都在 public/ 下按
// 绝对路径引用；用户上传媒体存 R2，经 /api/media/<key> 播放。Space 预览版
// 的同名模块把素材打进 bundle 并经 action 解析 blob:，接口保持一致。

export function spiritSheetUrl(spirit: string): string {
  return `/spirits/${spirit}-sheet.webp`;
}

/**
 * 把存档里的媒体引用解析成可播放 URL：`blob:<key>`（Space 版上传的引用，
 * 备份互导时会出现）映射到 Worker 的媒体接口，其余原样透传。
 */
export function useResolvedMediaUrl(url: string): string | null {
  if (!url.startsWith('blob:')) return url;
  const key = url.slice('blob:'.length).replace(/^media\//, '');
  return key ? `/api/media/${key}` : null;
}

export function isBuiltinTaskDemoUrl(url?: string | null): boolean {
  return Boolean(url && url.startsWith('/task-demos/'));
}

export const MAX_MEDIA_BYTES = 2 * 1024 * 1024;

export type AllowedMediaMime = 'image/gif' | 'image/webp' | 'image/png' | 'image/jpeg';

export const ALLOWED_MEDIA_MIME: Record<AllowedMediaMime, { ext: string; kind: 'image' }> = {
  'image/gif': { ext: 'gif', kind: 'image' },
  'image/webp': { ext: 'webp', kind: 'image' },
  'image/png': { ext: 'png', kind: 'image' },
  'image/jpeg': { ext: 'jpg', kind: 'image' }
};

export const MEDIA_ERRORS = {
  unsupportedType: '只支持图片或动图（GIF / WebP / PNG / JPEG），不支持视频。建议 640×400（16:10）、透明底、≤2MB',
  tooLarge: '图片或动图不能超过 2MB，建议 640×400（16:10）',
  emptyFile: '文件内容为空',
  missingMultipartFile: 'multipart/form-data 需包含名为 file 的图片或动图文件字段',
  invalidDataUrl: 'dataUrl 格式无效，应为 data:image/webp;base64,...（支持 GIF / WebP / PNG / JPEG）'
} as const;

export const MEDIA_SPEC = {
  acceptedMimeTypes: ['image/webp', 'image/gif', 'image/png', 'image/jpeg'] as AllowedMediaMime[],
  recommendedFormat: 'image/webp' as AllowedMediaMime,
  maxBytes: MAX_MEDIA_BYTES,
  maxMB: 2,
  recommendedWidth: 640,
  recommendedHeight: 400,
  aspectRatio: '16:10',
  recommendedFps: '10-15',
  recommendedDurationSec: '1.5-4',
  loop: true,
  background: 'transparent',
  displayContainer: {
    cardMaxWidthPx: 300,
    cardHeightPx: '100-140',
    listThumbPx: '44x44',
    fit: 'contain'
  },
  uploadModes: [
    'raw binary body with Content-Type: image/webp, image/gif, image/png, or image/jpeg',
    'multipart/form-data with field "file"',
    'application/json with { contentType, base64 } or { dataUrl }'
  ]
};

export function normalizeMediaMime(mime?: string | null): string {
  return (mime ?? '').split(';')[0].trim().toLowerCase();
}

export function isAllowedMediaMime(mime: string): mime is AllowedMediaMime {
  return Object.prototype.hasOwnProperty.call(ALLOWED_MEDIA_MIME, mime);
}

export function sniffMediaImageMime(bytes: Uint8Array): AllowedMediaMime | null {
  if (bytes.length >= 6) {
    // GIF87a or GIF89a
    if (
      bytes[0] === 0x47 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x38 &&
      (bytes[4] === 0x37 || bytes[4] === 0x39) &&
      bytes[5] === 0x61
    ) {
      return 'image/gif';
    }
  }
  if (bytes.length >= 12) {
    // RIFF....WEBP
    if (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    ) {
      return 'image/webp';
    }
  }
  if (bytes.length >= 8) {
    // PNG
    if (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    ) {
      return 'image/png';
    }
  }
  if (bytes.length >= 3) {
    // JPEG
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return 'image/jpeg';
    }
  }
  return null;
}

export type MediaValidationResult =
  | { ok: true; mime: AllowedMediaMime; ext: string; kind: 'image'; status?: undefined; error?: undefined }
  | { ok: false; status: 400 | 413 | 415; error: string; mime?: undefined; ext?: undefined; kind?: undefined };

export function validateMediaUpload(input: {
  bytes?: Uint8Array | null;
  mime?: string | null;
  size?: number;
}): MediaValidationResult {
  const normalized = normalizeMediaMime(input.mime);
  const resolvedMime = isAllowedMediaMime(normalized)
    ? normalized
    : input.bytes
      ? sniffMediaImageMime(input.bytes)
      : null;

  if (!resolvedMime) {
    return { ok: false, status: 415, error: MEDIA_ERRORS.unsupportedType };
  }

  const effectiveSize = input.size ?? input.bytes?.byteLength;
  if (effectiveSize !== undefined && effectiveSize === 0) {
    return { ok: false, status: 400, error: MEDIA_ERRORS.emptyFile };
  }
  if (effectiveSize !== undefined && effectiveSize > MAX_MEDIA_BYTES) {
    return { ok: false, status: 413, error: MEDIA_ERRORS.tooLarge };
  }

  const meta = ALLOWED_MEDIA_MIME[resolvedMime];
  return { ok: true, mime: resolvedMime, ext: meta.ext, kind: meta.kind };
}
