import { LLMService } from './llm';
import { CHAT_RESPONSE_PROMPT, fillPrompt } from './prompts';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatResponse {
  success: boolean;
  content?: string;
  error?: string;
}

export class ChatService {
  private llmService: LLMService;

  constructor(llmService: LLMService) {
    this.llmService = llmService;
  }

  async chat(
    message: string,
    history: ChatMessage[] = []
  ): Promise<ChatResponse> {
    try {
      // 构建对话上下文
      const context = this.buildContext(history);

      // 填充 prompt
      const prompt = fillPrompt(CHAT_RESPONSE_PROMPT, {
        context,
        userQuestion: message,
      });

      // 调用 LLM
      const response = await this.llmService.chat([
        { role: 'system', content: '你是一个专业友好的AI旅行助手。' },
        { role: 'user', content: prompt },
      ], 0.8, 4096);

      return {
        success: true,
        content: response.content.trim(),
      };
    } catch (error) {
      console.error('聊天响应失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '聊天响应失败',
      };
    }
  }

  async chatStream(
    message: string,
    history: ChatMessage[] = [],
    onChunk: (chunk: string) => void
  ): Promise<ChatResponse> {
    try {
      // 构建对话上下文
      const context = this.buildContext(history);

      // 填充 prompt
      const prompt = fillPrompt(CHAT_RESPONSE_PROMPT, {
        context,
        userQuestion: message,
      });

      // 调用流式 LLM
      let fullContent = '';
      await this.llmService.chatStream(
        [
          { role: 'system', content: '你是一个专业友好的AI旅行助手。' },
          { role: 'user', content: prompt },
        ],
        (chunk) => {
          fullContent += chunk;
          onChunk(chunk);
        },
        0.8
      );

      return {
        success: true,
        content: fullContent.trim(),
      };
    } catch (error) {
      console.error('流式聊天响应失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '聊天响应失败',
      };
    }
  }

  private buildContext(history: ChatMessage[]): string {
    if (history.length === 0) {
      return '这是对话的开始。';
    }

    const recentHistory = history.slice(-6); // 只保留最近6条消息
    const lines: string[] = ['最近的对话记录:'];

    recentHistory.forEach((msg) => {
      const role = msg.role === 'user' ? '用户' : '助手';
      lines.push(`${role}: ${msg.content}`);
    });

    return lines.join('\n');
  }
}

export function createChatService(llmService: LLMService): ChatService {
  return new ChatService(llmService);
}
