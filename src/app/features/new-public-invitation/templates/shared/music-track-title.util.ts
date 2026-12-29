const trackTitleCache = new Map<string, Promise<string>>();

export function extractYouTubeVideoId(url?: string | null): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  const patterns = [
    /(?:youtube\.com\/watch\?(?:.*&)?v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/
  ];
  for (const re of patterns) {
    const m = trimmed.match(re);
    if (m && m[1]) return m[1];
  }
  return null;
}

function cleanAudioFilename(url: string): string | null {
  try {
    const pathname = new URL(url, 'http://localhost').pathname;
    const raw = decodeURIComponent(pathname.split('/').pop() || '');
    const withoutExt = raw.replace(/\.(mp3|wav|ogg|m4a|aac|flac|webm)$/i, '').trim();
    if (!withoutExt) return null;
    // Strip leading numeric timestamp prefixes like "1712345678901-"
    const cleaned = withoutExt
      .replace(/^\d{10,16}[-_]/, '')
      .replace(/[-_]+/g, ' ')
      .trim();
    // Ignore random hashes/UUIDs
    if (!cleaned || /^[a-f0-9\s]{16,}$/i.test(cleaned)) return null;
    return cleaned;
  } catch {
    return null;
  }
}

export function resolveMusicTrackTitle(
  musicUrl?: string | null,
  fallback = 'Reproduciendo'
): Promise<string> {
  const trimmed = (musicUrl || '').trim();
  if (!trimmed) return Promise.resolve(fallback);

  const ytId = extractYouTubeVideoId(trimmed);
  if (ytId) {
    const cacheKey = `yt:${ytId}`;
    const cached = trackTitleCache.get(cacheKey);
    if (cached) return cached;

    const req = (async () => {
      try {
        if (typeof fetch !== 'function') return fallback;
        const watchUrl = `https://www.youtube.com/watch?v=${ytId}`;
        const res = await fetch(
          `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`
        );
        if (!res.ok) return fallback;
        const data = await res.json();
        const title = typeof data?.title === 'string' ? data.title.trim() : '';
        return title || fallback;
      } catch {
        return fallback;
      }
    })();

    trackTitleCache.set(cacheKey, req);
    return req;
  }

  const fromFile = cleanAudioFilename(trimmed);
  return Promise.resolve(fromFile || fallback);
}
