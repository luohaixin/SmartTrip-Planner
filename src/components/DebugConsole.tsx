import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import { Bug, Trash, Copy, RefreshCw } from 'lucide-react';

interface LogEntry {
  id: number;
  timestamp: string;
  level: 'log' | 'error' | 'warn' | 'info';
  message: string;
  source?: string;
}

export function DebugConsole() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [isVisible, setIsVisible] = useState(false);
  const logIdRef = useRef(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const originalLog = console.log;
    const originalError = console.error;
    const originalWarn = console.warn;
    const originalInfo = console.info;

    const addLog = (level: LogEntry['level'], args: unknown[]) => {
      const message = args.map(arg => {
        if (typeof arg === 'object') {
          try {
            return JSON.stringify(arg);
          } catch {
            return String(arg);
          }
        }
        return String(arg);
      }).join(' ');

      const newLog: LogEntry = {
        id: ++logIdRef.current,
        timestamp: new Date().toLocaleTimeString(),
        level,
        message: message.slice(0, 500), // 限制长度
      };

      setLogs(prev => [...prev.slice(-99), newLog]); // 只保留最近100条
    };

    console.log = (...args: unknown[]) => {
      addLog('log', args);
      originalLog.apply(console, args);
    };

    console.error = (...args: unknown[]) => {
      addLog('error', args);
      originalError.apply(console, args);
    };

    console.warn = (...args: unknown[]) => {
      addLog('warn', args);
      originalWarn.apply(console, args);
    };

    console.info = (...args: unknown[]) => {
      addLog('info', args);
      originalInfo.apply(console, args);
    };

    return () => {
      console.log = originalLog;
      console.error = originalError;
      console.warn = originalWarn;
      console.info = originalInfo;
    };
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  const clearLogs = () => setLogs([]);

  const copyLogs = () => {
    const text = logs.map(log => `[${log.timestamp}] [${log.level.toUpperCase()}] ${log.message}`).join('\n');
    navigator.clipboard.writeText(text).then(() => {
      console.log('Logs copied to clipboard');
    });
  };

  const testStorage = async () => {
    console.log('=== 测试存储功能 ===');
    try {
      const { getLLMConfig, setLLMConfig } = await import('@/lib/tauriStore');

      const originalConfig = await getLLMConfig();

      const testValue = `test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      console.log('1. 尝试保存测试配置...');
      await setLLMConfig({ apiKey: testValue, model: 'test-model', baseUrl: 'https://test.com' });
      console.log('✓ 保存成功');

      console.log('2. 尝试读取配置...');
      const config = await getLLMConfig();
      console.log('✓ 读取成功:', { apiKey: config.apiKey ? '***' : '(empty)', model: config.model });

      if (config.apiKey === testValue) {
        console.log('✓ 数据验证成功！');
      } else {
        console.error('✗ 数据验证失败！保存的值和读取的值不匹配');
      }

      console.log('3. 恢复原始配置...');
      await setLLMConfig(originalConfig);
      console.log('✓ 原始配置已恢复');
    } catch (error) {
      console.error('✗ 测试失败:', error);
    }
    console.log('=== 测试结束 ===');
  };

  if (!isVisible) {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={() => setIsVisible(true)}
        className="fixed bottom-4 right-4 z-50 hidden opacity-50 hover:opacity-100 lg:inline-flex"
      >
        <Bug className="h-4 w-4 mr-2" />
        调试
      </Button>
    );
  }

  return (
    <Card className="fixed bottom-4 right-4 z-50 h-[400px] w-[90vw] max-w-[600px] shadow-xl">
      <CardHeader className="py-3 px-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Bug className="h-4 w-4" />
            调试控制台
          </CardTitle>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={testStorage} className="h-7 px-2">
              <RefreshCw className="h-3 w-3 mr-1" />
              测试存储
            </Button>
            <Button variant="ghost" size="sm" onClick={copyLogs} className="h-7 px-2">
              <Copy className="h-3 w-3 mr-1" />
              复制
            </Button>
            <Button variant="ghost" size="sm" onClick={clearLogs} className="h-7 px-2">
              <Trash className="h-3 w-3 mr-1" />
              清空
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setIsVisible(false)} className="h-7 px-2">
              关闭
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div ref={scrollRef} className="h-[320px] px-4 overflow-y-auto">
          <div className="space-y-1 font-mono text-xs">
            {logs.length === 0 ? (
              <div className="text-muted-foreground py-4">暂无日志...</div>
            ) : (
              logs.map((log) => (
                <div
                  key={log.id}
                  className={`break-all ${
                    log.level === 'error'
                      ? 'text-red-600'
                      : log.level === 'warn'
                      ? 'text-yellow-600'
                      : log.level === 'info'
                      ? 'text-blue-600'
                      : 'text-gray-700'
                  }`}
                >
                  <span className="text-gray-400">[{log.timestamp}]</span>
                  <span className={`ml-1 font-bold ${
                    log.level === 'error' ? 'text-red-500' : 
                    log.level === 'warn' ? 'text-yellow-500' :
                    log.level === 'info' ? 'text-blue-500' : 'text-green-500'
                  }`}>
                    {log.level.toUpperCase()}
                  </span>
                  <span className="ml-2">{log.message}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
