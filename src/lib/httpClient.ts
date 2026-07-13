import { logger } from './logger';

const console = logger;

let tauriFetch: typeof globalThis.fetch | null = null;
let tauriFetchLoaded = false;

async function loadTauriFetch(): Promise<typeof globalThis.fetch | null> {
  if (tauriFetchLoaded) return tauriFetch;

  try {
    const mod = await import('@tauri-apps/plugin-http');
    tauriFetch = mod.fetch;
    console.log('[HttpClient] 使用 Tauri HTTP 插件 fetch');
  } catch {
    console.log('[HttpClient] Tauri HTTP 插件不可用，使用浏览器原生 fetch');
    tauriFetch = null;
  }

  tauriFetchLoaded = true;
  return tauriFetch;
}

export async function httpFetch(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  const fetchFn = await loadTauriFetch();

  if (fetchFn) {
    try {
      const response = await fetchFn(input, init);
      return response;
    } catch (tauriError) {
      console.warn('[HttpClient] Tauri fetch 失败，降级到浏览器原生 fetch:', tauriError);
    }
  }

  return globalThis.fetch(input, init);
}

export async function isNetworkReachable(): Promise<boolean> {
  try {
    const response = await httpFetch('https://api.open-meteo.com/v1/forecast?latitude=39.9&longitude=116.4&current=temperature_2m&forecast_days=1', {
      signal: AbortSignal.timeout(5000),
    });
    return response.ok;
  } catch {
    return false;
  }
}
