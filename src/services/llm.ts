import type { LLMConfig, Message, LLMResponse } from './llmTypes';

export type { LLMConfig, Message, LLMResponse } from './llmTypes';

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
    if (!this.config.apiKey) {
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
          baseUrl: this.config.baseUrl,
          apiKey: this.config.apiKey,
          request: {
            model: this.config.model,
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
    try {
      console.log('[LLM] 使用 fetch 调用API...');
      const baseUrl = this.config.baseUrl.replace(/\/v1\/?$/, '');
      const url = `${baseUrl}/v1/chat/completions`;
      console.log('[LLM] URL:', url);
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.config.apiKey}`,
        },
        body: JSON.stringify({
          model: this.config.model,
          messages,
          temperature,
          max_tokens: maxTokens,
        }),
      });

      console.log('[LLM] fetch 响应状态:', response.status);

      if (!response.ok) {
        const text = await response.text();
        console.error('[LLM] HTTP错误响应:', text);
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
      console.error('[LLM] fetch 请求失败:', error);
      throw new Error(error instanceof Error ? error.message : 'LLM API 请求失败');
    }
  }

  async chatStream(
    messages: Message[],
    onChunk: (chunk: string) => void,
    temperature = 0.7,
    maxTokens = 4096
  ): Promise<void> {
    console.log('[LLM] 流式模式暂用非流式代替...');
    const result = await this.chat(messages, temperature, maxTokens);
    onChunk(result.content);
  }
}

export function createLLMService(config: LLMConfig): LLMService {
  return new LLMService(config);
}
