const HTTPS_UPGRADE_HOSTS = [
  'amap.com',
  'autonavi.com',
  'alicdn.com',
];

function canUpgradeToHttps(hostname: string): boolean {
  const normalizedHost = hostname.toLowerCase();
  return HTTPS_UPGRADE_HOSTS.some(
    (host) => normalizedHost === host || normalizedHost.endsWith(`.${host}`)
  );
}

export function normalizeImageUrl(url: string): string | null {
  if (!url || typeof url !== 'string') return null;

  const trimmedUrl = url.trim();
  if (!trimmedUrl) return null;

  try {
    const parsedUrl = new URL(
      trimmedUrl.startsWith('//') ? `https:${trimmedUrl}` : trimmedUrl
    );

    if (parsedUrl.protocol === 'http:' && canUpgradeToHttps(parsedUrl.hostname)) {
      parsedUrl.protocol = 'https:';
    }

    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      return null;
    }

    return parsedUrl.toString();
  } catch {
    return null;
  }
}

export function normalizeImageUrls(urls: string[]): string[] {
  return [...new Set(urls.map(normalizeImageUrl).filter((url): url is string => Boolean(url)))];
}
