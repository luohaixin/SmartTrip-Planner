import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "@/styles/globals.css";
import { initMobileOptimizations } from "@/lib/mobile";
import { initDatabase } from "@/lib/db";

// 初始化移动端优化和数据库
function AppInitializer() {
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const init = async () => {
      console.log('[App] Starting initialization...');
      
      try {
        // 初始化数据库（带超时保护）
        const dbInitPromise = initDatabase();
        const timeoutPromise = new Promise<null>((_, reject) => {
          setTimeout(() => reject(new Error('Database init timeout')), 5000);
        });
        
        let db = null;
        try {
          db = await Promise.race([dbInitPromise, timeoutPromise]);
          if (db) {
            console.log('[App] Database initialized successfully');
          } else {
            console.warn('[App] Database initialization returned null, continuing without DB');
          }
        } catch (dbError) {
          console.error('[App] Database initialization failed:', dbError);
          // 数据库失败不阻塞应用启动
        }

        // 初始化移动端优化
        initMobileOptimizations();

        setIsReady(true);
        console.log('[App] Initialization complete');
      } catch (err) {
        console.error('[App] Initialization error:', err);
        setError(err instanceof Error ? err.message : '初始化失败');
        setIsReady(true); // 即使出错也尝试渲染
      }
    };

    init();
  }, []);

  useEffect(() => {
    if (!isReady) return;

    const loading = document.getElementById('loading');
    loading?.classList.add('hidden');
  }, [isReady]);

  if (!isReady) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-gradient-to-br from-blue-500 to-purple-600">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white mb-4"></div>
        <div className="text-white text-lg font-medium">SmartTrip</div>
        <div className="text-white/70 text-sm mt-2">正在初始化...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-screen p-4">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 max-w-md">
          <h2 className="text-red-800 font-semibold mb-2">初始化警告</h2>
          <p className="text-red-600 text-sm">{error}</p>
          <button 
            onClick={() => window.location.reload()}
            className="mt-4 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 text-sm"
          >
            重试
          </button>
        </div>
      </div>
    );
  }

  return <App />;
}

// 错误边界
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('[ErrorBoundary] Caught error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center h-screen p-4">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 max-w-md">
            <h2 className="text-red-800 font-semibold mb-2">应用错误</h2>
            <p className="text-red-600 text-sm">{this.state.error?.message}</p>
            <button 
              onClick={() => window.location.reload()}
              className="mt-4 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 text-sm"
            >
              重新加载
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

const rootElement = document.getElementById("root");
if (!rootElement) {
  console.error('[Main] Root element not found!');
} else {
  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
      <ErrorBoundary>
        <AppInitializer />
      </ErrorBoundary>
    </React.StrictMode>
  );
}
