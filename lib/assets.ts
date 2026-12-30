// 素材解析（Next/Worker 版）：灵兽精灵图与官方演示动图都在 public/ 下按
// 绝对路径引用；用户上传媒体存 R2，经 /api/media/<key> 播放。Space 预览版
// 的同名模块把素材打进 bundle 并经 action 解析 blob:，接口保持一致。

export function spiritSheetUrl(spirit: string): string {
  return `/spirits/${spirit}-sheet.webp`;
}

/** 官方演示路径本身就是 public 绝对路径，原样返回。 */
export function resolveBundledMediaUrl(url: string): string {
  return url;
}

/**
 * 把存档里的媒体引用解析成可播放 URL：`blob:<key>`（Space 版上传的引用，
 * 备份互导时会出现）映射到 Worker 的媒体接口，其余原样透传。
 */
export function useResolvedMediaUrl(url: string): string | null {
  if (!url.startsWith('blob:')) return resolveBundledMediaUrl(url);
  const key = url.slice('blob:'.length).replace(/^media\//, '');
  return key ? `/api/media/${key}` : null;
}
