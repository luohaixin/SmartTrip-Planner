import { useEffect, useState } from "react";

/**
 * 检测是否为移动设备
 */
export function isMobileDevice(): boolean {
  if (typeof window === "undefined") return false;
  
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent
  ) || window.innerWidth < 1024;
}

/**
 * 检测是否为 iOS 设备
 */
export function isIOS(): boolean {
  if (typeof window === "undefined") return false;
  
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
}

/**
 * 检测是否为 Android 设备
 */
export function isAndroid(): boolean {
  if (typeof window === "undefined") return false;
  
  return /Android/.test(navigator.userAgent);
}

/**
 * 检测是否支持触摸
 */
export function isTouchDevice(): boolean {
  if (typeof window === "undefined") return false;
  
  return "ontouchstart" in window || navigator.maxTouchPoints > 0;
}

/**
 * 获取安全区域Insets（用于iPhone刘海屏等）
 */
export function getSafeAreaInsets(): {
  top: number;
  right: number;
  bottom: number;
  left: number;
} {
  if (typeof window === "undefined") {
    return { top: 0, right: 0, bottom: 0, left: 0 };
  }

  const styles = getComputedStyle(document.documentElement);
  
  return {
    top: parseInt(styles.getPropertyValue("--sat") || "0", 10), // safe-area-inset-top
    right: parseInt(styles.getPropertyValue("--sar") || "0", 10), // safe-area-inset-right
    bottom: parseInt(styles.getPropertyValue("--sab") || "0", 10), // safe-area-inset-bottom
    left: parseInt(styles.getPropertyValue("--sal") || "0", 10), // safe-area-inset-left
  };
}

/**
 * 检测是否为 PWA 模式
 */
export function isPWA(): boolean {
  if (typeof window === "undefined") return false;
  
  return window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as any).standalone === true;
}

/**
 * 震动反馈
 */
export function vibrate(pattern: number | number[] = 50): void {
  if (typeof navigator !== "undefined" && navigator.vibrate) {
    navigator.vibrate(pattern);
  }
}

/**
 * 轻触感反馈（iOS）
 */
export function hapticFeedback(type: "light" | "medium" | "heavy" | "success" | "error" = "light"): void {
  if (typeof window === "undefined") return;
  
  const HapticFeedback = (window as any).Tauri?.HapticFeedback;
  
  if (HapticFeedback) {
    try {
      HapticFeedback.impact({ style: type });
    } catch {
      // Fallback to vibration
      vibrate(10);
    }
  } else {
    // Fallback
    vibrate(10);
  }
}

/**
 * React Hook: 监听移动设备状态
 */
export function useMobile() {
  const [mobile, setMobile] = useState(false);
  const [touch, setTouch] = useState(false);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const checkMobile = () => {
      setMobile(isMobileDevice());
      setTouch(isTouchDevice());
      setViewport({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };

    checkMobile();

    window.addEventListener("resize", checkMobile);
    window.addEventListener("orientationchange", checkMobile);

    return () => {
      window.removeEventListener("resize", checkMobile);
      window.removeEventListener("orientationchange", checkMobile);
    };
  }, []);

  return {
    isMobile: mobile,
    isTouch: touch,
    isIOS: isIOS(),
    isAndroid: isAndroid(),
    isPWA: isPWA(),
    viewport,
  };
}

/**
 * React Hook: 监听屏幕方向
 */
export function useOrientation() {
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");

  useEffect(() => {
    const updateOrientation = () => {
      const angle = window.screen.orientation?.angle || 0;
      setOrientation(angle === 90 || angle === 270 ? "landscape" : "portrait");
    };

    updateOrientation();
    window.addEventListener("orientationchange", updateOrientation);

    return () => {
      window.removeEventListener("orientationchange", updateOrientation);
    };
  }, []);

  return orientation;
}

/**
 * React Hook: 监听键盘弹出（移动端）
 */
export function useKeyboard() {
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(
    typeof window === "undefined" ? 0 : window.visualViewport?.height || window.innerHeight
  );

  useEffect(() => {
    const handleResize = () => {
      const visualHeight = window.visualViewport?.height || window.innerHeight;
      const height = window.innerHeight - visualHeight;
      
      setViewportHeight(visualHeight);
      setKeyboardHeight(height);
      setKeyboardOpen(height > 150); // 认为超过150px是键盘弹出
    };

    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", handleResize);
      handleResize();
    }

    return () => {
      if (window.visualViewport) {
        window.visualViewport.removeEventListener("resize", handleResize);
      }
    };
  }, []);

  return { keyboardOpen, keyboardHeight, viewportHeight };
}

/**
 * 阻止双击缩放
 */
export function preventDoubleTapZoom(): void {
  if (typeof document === "undefined") return;

  let lastTouchEnd = 0;
  
  document.addEventListener("touchend", (event) => {
    const now = Date.now();
    if (now - lastTouchEnd <= 300) {
      event.preventDefault();
    }
    lastTouchEnd = now;
  }, { passive: false });
}

/**
 * 初始化移动端优化
 */
export function initMobileOptimizations(): void {
  if (typeof window === "undefined") return;

  // 阻止双击缩放
  preventDoubleTapZoom();

  // 添加 viewport meta 标签（如果不存在）
  let viewport = document.querySelector('meta[name="viewport"]');
  if (!viewport) {
    viewport = document.createElement("meta");
    viewport.setAttribute("name", "viewport");
    document.head.appendChild(viewport);
  }
  
  viewport.setAttribute(
    "content",
    "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover"
  );

  // 添加 theme-color
  let themeColor = document.querySelector('meta[name="theme-color"]');
  if (!themeColor) {
    themeColor = document.createElement("meta");
    themeColor.setAttribute("name", "theme-color");
    document.head.appendChild(themeColor);
  }
  themeColor.setAttribute("content", "#ffffff");

  // iOS 状态栏样式
  let statusBar = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if (!statusBar) {
    statusBar = document.createElement("meta");
    statusBar.setAttribute("name", "apple-mobile-web-app-status-bar-style");
    document.head.appendChild(statusBar);
  }
  statusBar.setAttribute("content", "default");

  // 启用 iOS Web App 模式
  let webAppCapable = document.querySelector('meta[name="apple-mobile-web-app-capable"]');
  if (!webAppCapable) {
    webAppCapable = document.createElement("meta");
    webAppCapable.setAttribute("name", "apple-mobile-web-app-capable");
    document.head.appendChild(webAppCapable);
  }
  webAppCapable.setAttribute("content", "yes");
}
