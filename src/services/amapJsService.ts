import { getMapConfig } from "@/lib/tauriStore";

type AMapGlobal = any;

declare global {
  interface Window {
    AMap?: AMapGlobal;
    _AMapSecurityConfig?: {
      securityJsCode?: string;
    };
  }
}

let amapPromise: Promise<AMapGlobal> | null = null;
let loadedKey = "";

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("高德地图 JS API 加载失败")), { once: true });
      if (window.AMap) resolve();
      return;
    }

    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("高德地图 JS API 加载失败，请检查网络或 Key 类型"));
    document.head.appendChild(script);
  });
}

export async function loadAmapJs(): Promise<AMapGlobal> {
  const config = await getMapConfig();
  const key = (config.amapJsKey || config.amapKey || "").trim();

  if (!key) {
    throw new Error("未配置高德 Web端 JS API Key，无法显示真实地图底图。");
  }

  if (config.amapSecurityJsCode) {
    window._AMapSecurityConfig = {
      securityJsCode: config.amapSecurityJsCode.trim(),
    };
  }

  if (window.AMap && loadedKey === key) {
    return window.AMap;
  }

  if (!amapPromise || loadedKey !== key) {
    loadedKey = key;
    const params = new URLSearchParams({
      v: "2.0",
      key,
      plugin: "AMap.Scale,AMap.ToolBar,AMap.ControlBar",
    });
    amapPromise = loadScript(`https://webapi.amap.com/maps?${params}`).then(() => {
      if (!window.AMap) {
        throw new Error("高德地图 JS API 未正确初始化。");
      }
      return window.AMap;
    });
  }

  return amapPromise;
}
