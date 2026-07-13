import type { LLMConfig, Message, LLMResponse } from './llmTypes';
import { httpFetch } from '@/lib/httpClient';
import { logger } from '@/lib/logger';

export type { LLMConfig, Message, LLMResponse } from './llmTypes';

const console = logger;

const isTauri = (): boolean => {
  if (typeof window === 'undefined') {
    return false;
  }
  
  // 检查 Tauri 2 的全局对象
  const win = window as unknown as Record<string, unknown>;
  return !!(
    win.__TAURI__ || 
    win.tauri || 
    (win as Record<string, unknown>).Tauri ||
    (win as Record<string, unknown>).__TAURI_INTERNALS__
  );
};

let invoke: typeof import('@tauri-apps/api/core').invoke;

export function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, '').replace(/\/v1$/, '');
}

export function normalizeApiKey(apiKey: string): string {
  return apiKey.trim().replace(/^Bearer\s+/i, '').trim();
}

export function normalizeModelName(model: string): string {
  const trimmed = model.trim();
  return /^deepseek-/i.test(trimmed) ? trimmed.toLowerCase() : trimmed;
}

async function getInvoke() {
  if (invoke) return invoke;
  
  if (isTauri()) {
    try {
      const tauri = await import('@tauri-apps/api/core');
      invoke = tauri.invoke;
    } catch (e) {
      console.warn('[LLM] 无法加载 Tauri API:', e);
    }
  }
  return invoke;
}

export class LLMService {
  private config: LLMConfig;

  constructor(config: LLMConfig) {
    this.config = config;
  }

  async chat(messages: Message[], temperature = 0.7, maxTokens = 8192): Promise<LLMResponse> {
    const apiKey = normalizeApiKey(this.config.apiKey);
    const baseUrl = normalizeBaseUrl(this.config.baseUrl);

    if (!apiKey) {
      throw new Error('API Key 未配置，请先在系统设置中配置 API Key');
    }

    console.log('[LLM] 开始API调用...');
    console.log('[LLM] Tauri环境:', isTauri());
    console.log('[LLM] window.__TAURI__:', typeof window !== 'undefined' && (window as unknown as Record<string, unknown>).__TAURI__);

    const tauriInvoke = await getInvoke();
    
    if (tauriInvoke) {
      try {
        console.log('[LLM] 使用Tauri命令调用API...');
        const result = await tauriInvoke<{ content: string }>('llm_chat', {
          baseUrl,
          apiKey,
          request: {
            model: normalizeModelName(this.config.model),
            messages: messages.map(m => ({ role: m.role, content: m.content })),
            temperature,
            max_tokens: maxTokens,
          },
        });

        console.log('[LLM] 命令返回结果长度:', result.content.length);
        console.log('[LLM] 命令返回结果:', result.content.substring(0, 500) + (result.content.length > 500 ? '...' : ''));

        return {
          content: result.content,
        };
      } catch (error) {
        console.error('[LLM] Tauri命令调用失败:', error);
        console.log('[LLM] 降级到 fetch...');
        return this.chatWithFetch(messages, temperature, maxTokens);
      }
    }

    return this.chatWithFetch(messages, temperature, maxTokens);
  }

  private async chatWithFetch(messages: Message[], temperature: number, maxTokens: number): Promise<LLMResponse> {
    const apiKey = normalizeApiKey(this.config.apiKey);
    const baseUrl = normalizeBaseUrl(this.config.baseUrl);
    const url = `${baseUrl}/v1/chat/completions`;

    const abortController = new AbortController();
    const timeoutId = setTimeout(() => abortController.abort(), 120000);

    try {
      console.log('[LLM] 使用 fetch 调用API...');
      console.log('[LLM] URL:', url);
      
      const response = await httpFetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: normalizeModelName(this.config.model),
          messages,
          temperature,
          max_tokens: maxTokens,
        }),
        signal: abortController.signal,
      });

      console.log('[LLM] fetch 响应状态:', response.status);

      if (!response.ok) {
        const text = await response.text();
        console.error('[LLM] HTTP错误响应:', text);
        if (response.status === 401) {
          throw new Error('API 请求失败: 401，请检查 DeepSeek API Key 是否正确、是否复制完整，且 Base URL 为 https://api.deepseek.com');
        }
        throw new Error(`API 请求失败: ${response.status}`);
      }

      const rawText = await response.text();
      console.log('[LLM] 原始响应长度:', rawText.length);
      console.log('[LLM] 原始响应前1000字符:', rawText.substring(0, 1000) + (rawText.length > 1000 ? '...' : ''));

      const data = JSON.parse(rawText) as {
        choices: Array<{
          message: {
            content: string;
          };
        }>;
        usage?: {
          prompt_tokens: number;
          completion_tokens: number;
          total_tokens: number;
        };
      };

      const content = data.choices[0]?.message?.content || '';
      console.log('[LLM] content长度:', content.length);

      return {
        content,
        usage: data.usage,
      };
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        console.error('[LLM] 非流式请求超时');
        throw new Error('LLM 请求超时，请检查网络或 API 配置');
      }
      console.error('[LLM] fetch 请求失败:', error);
      throw new Error(error instanceof Error ? error.message : 'LLM API 请求失败');
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async chatStream(
    messages: Message[],
    onChunk: (chunk: string) => void,
    temperature = 0.7,
    maxTokens = 4096
  ): Promise<void> {
    if (!normalizeApiKey(this.config.apiKey)) {
      throw new Error('API Key 未配置，请先在系统设置中配置 API Key');
    }

    try {
      await this.chatStreamWithFetch(messages, onChunk, temperature, maxTokens);
      return;
    } catch (error) {
      console.warn('[LLM] SSE 流式调用失败，降级到 Tauri 命令:', error);
    }

    await this.chatStreamWithTauriFallback(messages, onChunk, temperature, maxTokens);
  }

  private async chatStreamWithTauriFallback(
    messages: Message[],
    onChunk: (chunk: string) => void,
    temperature: number,
    maxTokens: number
  ): Promise<void> {
    const tauriInvoke = await getInvoke();

    if (tauriInvoke) {
      try {
        const result = await tauriInvoke<{ content: string }>('llm_chat', {
          baseUrl: normalizeBaseUrl(this.config.baseUrl),
          apiKey: normalizeApiKey(this.config.apiKey),
          request: {
            model: normalizeModelName(this.config.model),
            messages: messages.map(m => ({ role: m.role, content: m.content })),
            temperature,
            max_tokens: maxTokens,
            stream: true,
          },
        });

        if (result.content) {
          onChunk(result.content);
        }
        return;
      } catch (error) {
        console.error('[LLM] Tauri 流式兜底调用失败:', error);
        throw error;
      }
    }

    throw new Error('LLM 流式请求失败，请检查网络或 API 配置');
  }

  private async chatStreamWithFetch(
    messages: Message[],
    onChunk: (chunk: string) => void,
    temperature: number,
    maxTokens: number
  ): Promise<void> {
    const apiKey = normalizeApiKey(this.config.apiKey);
    const baseUrl = normalizeBaseUrl(this.config.baseUrl);
    const url = `${baseUrl}/v1/chat/completions`;

    const abortController = new AbortController();
    const timeoutId = setTimeout(() => abortController.abort(), 120000);

    try {
      const response = await httpFetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: normalizeModelName(this.config.model),
          messages,
          temperature,
          max_tokens: maxTokens,
          stream: true,
        }),
        signal: abortController.signal,
      });

      if (!response.ok) {
        const text = await response.text();
        if (response.status === 401) {
          throw new Error('API 请求失败: 401，请检查 DeepSeek API Key 是否正确、是否复制完整，且 Base URL 为 https://api.deepseek.com');
        }
        throw new Error(`API 请求失败: ${response.status} - ${text}`);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('响应体不可读');
      }

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith('data: ')) continue;

          const data = trimmed.slice(6);
          if (data === '[DONE]') continue;

          try {
            const parsed = JSON.parse(data) as {
              choices: Array<{ delta: { content?: string } }>;
            };
            const content = parsed.choices?.[0]?.delta?.content;
            if (content) {
              onChunk(content);
            }
          } catch {
            // 忽略非 JSON 数据行
          }
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        console.error('[LLM] 流式请求超时');
        throw new Error('LLM 请求超时，请检查网络或 API 配置');
      }
      console.error('[LLM] SSE 请求失败:', error);
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

export function createLLMService(config: LLMConfig): LLMService {
  return new LLMService(config);
}
