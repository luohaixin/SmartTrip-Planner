import { useState, useEffect, useCallback } from 'react';
import { getLLMConfig, setLLMConfig, getMapConfig, setMapConfig } from '@/lib/tauriStore';

export interface APIConfig {
  apiKey: string;
  model: string;
  baseUrl: string;
}

const DEFAULT_CONFIG: APIConfig = {
  apiKey: '',
  model: 'deepseek-v4-flash',
  baseUrl: 'https://api.deepseek.com',
};

// API 配置 Hook - 使用 Tauri Store
export function useAPIConfig() {
  const [config, setConfig] = useState<APIConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    console.log('[useAPIConfig] Loading config from Tauri Store...');
    setError(null);
    
    getLLMConfig()
      .then((data) => {
        console.log('[useAPIConfig] Config loaded:', { 
          apiKey: data.apiKey ? '***' : '(empty)', 
          model: data.model 
        });
        setConfig(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error('[useAPIConfig] Failed to load config:', err);
        setError(err instanceof Error ? err.message : '加载配置失败');
        setConfig(DEFAULT_CONFIG);
        setLoading(false);
      });
  }, []);

  const updateConfig = useCallback(async (newConfig: APIConfig) => {
    console.log('[useAPIConfig] Saving config to Tauri Store...');
    setError(null);
    
    try {
      await setLLMConfig(newConfig);
      console.log('[useAPIConfig] Config saved successfully');
      setConfig(newConfig);
      return true;
    } catch (err) {
      console.error('[useAPIConfig] Failed to save config:', err);
      const errorMsg = err instanceof Error ? err.message : '保存配置失败';
      setError(errorMsg);
      throw new Error(errorMsg);
    }
  }, []);

  return { config, loading, error, updateConfig };
}

// 高德地图配置 Hook
export function useMapConfig() {
  const [config, setConfig] = useState<{ amapKey: string; amapJsKey: string; amapSecurityJsCode: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    console.log('[useMapConfig] Loading config from Tauri Store...');
    setError(null);
    
    getMapConfig()
      .then((data) => {
        console.log('[useMapConfig] Config loaded:', {
          amapKey: data.amapKey ? '***' : '(empty)',
          amapJsKey: data.amapJsKey ? '***' : '(empty)',
        });
        setConfig(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error('[useMapConfig] Failed to load config:', err);
        setError(err instanceof Error ? err.message : '加载配置失败');
        setConfig({ amapKey: '', amapJsKey: '', amapSecurityJsCode: '' });
        setLoading(false);
      });
  }, []);

  const updateConfig = useCallback(async (newConfig: { amapKey: string; amapJsKey?: string; amapSecurityJsCode?: string }) => {
    console.log('[useMapConfig] Saving config to Tauri Store...');
    setError(null);
    
    try {
      await setMapConfig(newConfig);
      console.log('[useMapConfig] Config saved successfully');
      setConfig({
        amapKey: newConfig.amapKey || '',
        amapJsKey: newConfig.amapJsKey || '',
        amapSecurityJsCode: newConfig.amapSecurityJsCode || '',
      });
      return true;
    } catch (err) {
      console.error('[useMapConfig] Failed to save config:', err);
      const errorMsg = err instanceof Error ? err.message : '保存配置失败';
      setError(errorMsg);
      throw new Error(errorMsg);
    }
  }, []);

  return { config, loading, error, updateConfig };
}
