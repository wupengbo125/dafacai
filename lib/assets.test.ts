import { describe, expect, it } from 'vitest';
import {
  ALLOWED_MEDIA_MIME,
  MAX_MEDIA_BYTES,
  MEDIA_ERRORS,
  MEDIA_SPEC,
  isBuiltinTaskDemoUrl,
  sniffMediaImageMime,
  useResolvedMediaUrl,
  validateMediaUpload
} from './assets';

const GIF87A = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x37, 0x61, 0x01, 0x00]);
const GIF89A = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00]);
// RIFF <size> WEBP VP8X (animated/extended WebP)
const WEBP_ANIMATED = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x58
]);
// RIFF <size> WEBP VP8  (static lossy WebP)
const WEBP_STATIC = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20
]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
// MP4 ftyp box header
const MP4 = new Uint8Array([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32]);
const GARBAGE = new Uint8Array([0xde, 0xad, 0xbe, 0xef]);

describe('sniffMediaImageMime', () => {
  it('detects GIF87a and GIF89a', () => {
    expect(sniffMediaImageMime(GIF87A)).toBe('image/gif');
    expect(sniffMediaImageMime(GIF89A)).toBe('image/gif');
  });

  it('detects animated and static WebP', () => {
    expect(sniffMediaImageMime(WEBP_ANIMATED)).toBe('image/webp');
    expect(sniffMediaImageMime(WEBP_STATIC)).toBe('image/webp');
  });

  it('detects PNG and JPEG', () => {
    expect(sniffMediaImageMime(PNG)).toBe('image/png');
    expect(sniffMediaImageMime(JPEG)).toBe('image/jpeg');
  });

  it('returns null for MP4, invalid, empty, or truncated bytes', () => {
    expect(sniffMediaImageMime(MP4)).toBeNull();
    expect(sniffMediaImageMime(GARBAGE)).toBeNull();
    expect(sniffMediaImageMime(new Uint8Array())).toBeNull();
    expect(sniffMediaImageMime(PNG.slice(0, 4))).toBeNull();
    expect(sniffMediaImageMime(WEBP_STATIC.slice(0, 8))).toBeNull();
    expect(sniffMediaImageMime(JPEG.slice(0, 2))).toBeNull();
  });
});

describe('validateMediaUpload', () => {
  it('accepts all four allowed MIME types up to MAX_MEDIA_BYTES', () => {
    for (const mime of Object.keys(ALLOWED_MEDIA_MIME)) {
      const res = validateMediaUpload({ mime, size: MAX_MEDIA_BYTES });
      expect(res).toEqual({
        ok: true,
        mime,
        ext: ALLOWED_MEDIA_MIME[mime as keyof typeof ALLOWED_MEDIA_MIME].ext,
        kind: 'image'
      });
    }
  });

  it('normalizes uppercase MIME and charset parameters', () => {
    const res = validateMediaUpload({ mime: ' Image/PNG; charset=utf-8 ', size: 128 });
    expect(res).toEqual({ ok: true, mime: 'image/png', ext: 'png', kind: 'image' });
  });

  it('falls back to magic-byte sniffing when declared MIME is absent or generic', () => {
    expect(validateMediaUpload({ bytes: PNG, mime: 'application/octet-stream' })).toEqual({
      ok: true,
      mime: 'image/png',
      ext: 'png',
      kind: 'image'
    });
    expect(validateMediaUpload({ bytes: JPEG, mime: '' })).toEqual({
      ok: true,
      mime: 'image/jpeg',
      ext: 'jpg',
      kind: 'image'
    });
    expect(validateMediaUpload({ bytes: WEBP_ANIMATED, mime: null })).toEqual({
      ok: true,
      mime: 'image/webp',
      ext: 'webp',
      kind: 'image'
    });
  });

  it('rejects unsupported types and video bytes with 415 and updated copy', () => {
    const mp4Res = validateMediaUpload({ bytes: MP4, mime: 'video/mp4' });
    expect(mp4Res).toEqual({ ok: false, status: 415, error: MEDIA_ERRORS.unsupportedType });
    if (!mp4Res.ok) {
      expect(mp4Res.error).toContain('GIF');
      expect(mp4Res.error).toContain('WebP');
      expect(mp4Res.error).toContain('PNG');
      expect(mp4Res.error).toContain('JPEG');
      expect(mp4Res.error).toContain('不支持视频');
    }
    expect(validateMediaUpload({ mime: 'image/svg+xml', size: 100 })).toEqual({
      ok: false,
      status: 415,
      error: MEDIA_ERRORS.unsupportedType
    });
  });

  it('rejects empty files with 400 and oversized files with 413', () => {
    expect(validateMediaUpload({ mime: 'image/png', size: 0 })).toEqual({
      ok: false,
      status: 400,
      error: MEDIA_ERRORS.emptyFile
    });
    expect(validateMediaUpload({ mime: 'image/webp', size: MAX_MEDIA_BYTES + 1 })).toEqual({
      ok: false,
      status: 413,
      error: MEDIA_ERRORS.tooLarge
    });
    expect(
      validateMediaUpload({ bytes: new Uint8Array(MAX_MEDIA_BYTES + 1), mime: 'image/gif' })
    ).toEqual({
      ok: false,
      status: 413,
      error: MEDIA_ERRORS.tooLarge
    });
  });

  it('keeps MEDIA_SPEC uploadModes aligned with all supported MIME types', () => {
    expect(MEDIA_SPEC.maxBytes).toBe(MAX_MEDIA_BYTES);
    expect(MEDIA_SPEC.acceptedMimeTypes).toEqual(
      expect.arrayContaining(['image/gif', 'image/webp', 'image/png', 'image/jpeg'])
    );
    expect(MEDIA_SPEC.uploadModes[0]).toContain('image/png');
    expect(MEDIA_SPEC.uploadModes[0]).toContain('image/jpeg');
  });
});

describe('isBuiltinTaskDemoUrl', () => {
  it('matches /task-demos/ prefix only', () => {
    expect(isBuiltinTaskDemoUrl('/task-demos/squat.webp')).toBe(true);
    expect(isBuiltinTaskDemoUrl('/api/media/abc.webp')).toBe(false);
    expect(isBuiltinTaskDemoUrl('https://example.com/task-demos/a.gif')).toBe(false);
    expect(isBuiltinTaskDemoUrl('')).toBe(false);
    expect(isBuiltinTaskDemoUrl(null)).toBe(false);
    expect(isBuiltinTaskDemoUrl(undefined)).toBe(false);
  });
});

describe('useResolvedMediaUrl', () => {
  it('passes through regular URLs unchanged', () => {
    expect(useResolvedMediaUrl('/task-demos/demo.webp')).toBe('/task-demos/demo.webp');
    expect(useResolvedMediaUrl('/api/media/abc.png')).toBe('/api/media/abc.png');
    expect(useResolvedMediaUrl('https://cdn.example.com/a.jpg')).toBe('https://cdn.example.com/a.jpg');
  });

  it('maps blob: references to /api/media/<key> and rejects empty keys', () => {
    expect(useResolvedMediaUrl('blob:abc-123.webp')).toBe('/api/media/abc-123.webp');
    expect(useResolvedMediaUrl('blob:media/abc-123.webp')).toBe('/api/media/abc-123.webp');
    expect(useResolvedMediaUrl('blob:')).toBeNull();
    expect(useResolvedMediaUrl('blob:media/')).toBeNull();
  });
});
