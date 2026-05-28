import { createLLMService, LLMConfig } from './llm';
import { createIntentParser, IntentParser, ParsedIntent } from './intentParser';
import { createItineraryGenerator, ItineraryGenerator } from './itineraryGenerator';
import { createItineraryOptimizer, ItineraryOptimizer } from './itineraryOptimizer';
import { createChatService, ChatService, ChatMessage } from './chatService';
import { ItineraryDayService } from '@/lib/db-services';
import { getNodeEmoji } from '@/lib/nodeTypeMaps';
import type { ItineraryPlan, UserPreferences, Itinerary, ItineraryNode } from '@/types/database';

export type AgentActionType =
  | 'parse_intent'
  | 'generate_itinerary'
  | 'optimize_itinerary'
  | 'chat'
  | 'error';

export interface AgentAction {
  type: AgentActionType;
  payload?: unknown;
  error?: string;
}

export interface AgentResult {
  success: boolean;
  action: AgentAction;
  message: string;
  data?: {
    intent?: ParsedIntent;
    plan?: ItineraryPlan;
    itineraryId?: number;
  };
}

export interface AgentContext {
  llmConfig: LLMConfig;
  userPreferences?: UserPreferences | null;
  currentItinerary?: Itinerary | null;
  currentItineraryDays?: { id: number; day_number: number; date: string; nodes: ItineraryNode[]; daily_budget: number }[] | null;
  messageHistory: ChatMessage[];
}

/**
 * AI Agent 主控制器
 * 采用 ReAct (Reasoning + Acting) 模式
 */
export class AIAgent {
  private intentParser: IntentParser;
  private itineraryGenerator: ItineraryGenerator;
  private itineraryOptimizer: ItineraryOptimizer;
  private chatService: ChatService;

  constructor(llmConfig: LLMConfig) {
    const llmService = createLLMService(llmConfig);
    this.intentParser = createIntentParser(llmService);
    this.itineraryGenerator = createItineraryGenerator();
    this.itineraryOptimizer = createItineraryOptimizer(llmService);
    this.chatService = createChatService(llmService);
  }

  /**
   * 处理用户输入（ReAct 模式）
   * Reasoning: 理解用户意图
   * Acting: 执行相应动作
   */
  async process(
    userInput: string,
    context: AgentContext
  ): Promise<AgentResult> {
    try {
      // Step 1: 意图解析 (Reasoning)
      const parseResult = await this.intentParser.parse(userInput);

      if (!parseResult.success || !parseResult.intent) {
        // 意图解析失败，尝试直接聊天
        const chatResult = await this.chatService.chat(userInput, context.messageHistory);
        return {
          success: chatResult.success,
          action: { type: 'chat' },
          message: chatResult.content || chatResult.error || '抱歉，我没能理解您的意思',
        };
      }

      const intent = parseResult.intent;

      // Step 2: 根据意图执行动作 (Acting)
      switch (intent.intent) {
        case 'create_itinerary':
          return await this.handleCreateItinerary(intent, context);

        case 'optimize_itinerary':
          return await this.handleOptimizeItinerary(intent, userInput, context);

        case 'query_info':
          return await this.handleQueryInfo(intent, userInput, context);

        case 'chat':
        default:
          return await this.handleChat(userInput, context);
      }
    } catch (error) {
      console.error('Agent 处理失败:', error);
      return {
        success: false,
        action: { type: 'error' },
        message: error instanceof Error ? error.message : '处理失败，请重试',
      };
    }
  }

  /**
   * 流式处理用户输入
   */
  async processStream(
    userInput: string,
    context: AgentContext,
    onChunk: (chunk: string, isThinking?: boolean) => void
  ): Promise<AgentResult> {
    try {
      // 先进行意图解析（不流式）
      onChunk('🤔 正在理解您的需求...\n\n', true);

      console.log('[Agent] 开始意图解析...');
      const parseResult = await this.intentParser.parse(userInput);
      console.log('[Agent] 意图解析结果:', parseResult);

      if (!parseResult.success || !parseResult.intent) {
        onChunk('💬 让我为您解答...\n\n', true);

        // 使用非流式聊天回复
        console.log('[Agent] 意图解析失败，使用普通聊天...');
        const chatResult = await this.chatService.chat(userInput, context.messageHistory);
        console.log('[Agent] 聊天结果:', chatResult);

        const responseContent = chatResult.content || chatResult.error || '抱歉，我没能理解您的意思';
        onChunk(responseContent, false);

        return {
          success: chatResult.success,
          action: { type: 'chat' },
          message: responseContent,
        };
      }

      const intent = parseResult.intent;
      console.log('[Agent] 解析到的意图:', intent.intent);

      // 根据意图执行相应动作
      switch (intent.intent) {
        case 'create_itinerary':
          onChunk('✈️ 正在为您规划行程...\n\n', true);

          console.log('[Agent] 开始生成行程...');
          const genResult = await this.itineraryGenerator.generate({
            intent,
            userPreferences: context.userPreferences,
            llmConfig: context.llmConfig,
          });
          console.log('[Agent] 行程生成结果:', genResult);

          if (genResult.success && genResult.plan) {
            const summary = this.formatItinerarySummary(genResult.plan);
            onChunk(summary, false);

            return {
              success: true,
              action: { type: 'generate_itinerary', payload: genResult.plan },
              message: summary,
              data: {
                intent,
                plan: genResult.plan,
              },
            };
          } else {
            const errorMsg = genResult.error || '行程规划失败';
            onChunk(`❌ ${errorMsg}`, false);
            return {
              success: false,
              action: { type: 'error', error: errorMsg },
              message: errorMsg,
            };
          }

        case 'optimize_itinerary':
          if (!context.currentItinerary) {
            const msg = '您还没有选择要优化的行程，请先创建一个行程或从行程列表中选择一个。';
            onChunk(msg, false);
            return {
              success: false,
              action: { type: 'error' },
              message: msg,
            };
          }

          const days = context.currentItineraryDays ?? await this.loadItineraryDays(context.currentItinerary.id);
          if (!days || days.length === 0) {
            const msg = '当前行程没有日程数据，请先完善行程后再进行优化。';
            onChunk(msg, false);
            return {
              success: false,
              action: { type: 'error' },
              message: msg,
            };
          }

          onChunk('🔧 正在优化您的行程...\n\n', true);

          const optimizationRequest = intent.notes || userInput;
          const optResult = await this.itineraryOptimizer.optimize({
            itinerary: context.currentItinerary,
            days,
            optimizationRequest,
            userPreferences: context.userPreferences,
          });

          if (optResult.success && optResult.plan) {
            const summary = this.formatOptimizeResult(optResult);
            onChunk(summary, false);

            return {
              success: true,
              action: { type: 'optimize_itinerary', payload: optResult.plan },
              message: summary,
              data: {
                intent,
                plan: optResult.plan,
              },
            };
          } else {
            const errorMsg = optResult.error || '行程优化失败';
            onChunk(`❌ ${errorMsg}`, false);
            return {
              success: false,
              action: { type: 'error', error: errorMsg },
              message: errorMsg,
            };
          }

        case 'query_info':
        case 'chat':
        default:
          onChunk('💬 让我为您解答...\n\n', true);

          console.log('[Agent] 使用普通聊天回复...');
          const chatResult = await this.chatService.chat(userInput, context.messageHistory);
          console.log('[Agent] 聊天结果:', chatResult);

          const responseContent = chatResult.content || chatResult.error || '抱歉，我无法回答这个问题';
          onChunk(responseContent, false);

          return {
            success: chatResult.success,
            action: { type: 'chat' },
            message: responseContent,
          };
      }
    } catch (error) {
      console.error('[Agent] 流式处理失败:', error);
      const errorMsg = error instanceof Error ? error.message : '处理失败，请重试';
      onChunk(`❌ ${errorMsg}`, false);
      return {
        success: false,
        action: { type: 'error' },
        message: errorMsg,
      };
    }
  }

  /**
   * 处理创建行程请求
   */
  private async handleCreateItinerary(
    intent: ParsedIntent,
    context: AgentContext
  ): Promise<AgentResult> {
    const result = await this.itineraryGenerator.generate({
      intent,
      userPreferences: context.userPreferences,
      llmConfig: context.llmConfig,
    });

    if (result.success && result.plan) {
      const summary = this.formatItinerarySummary(result.plan);

      return {
        success: true,
        action: { type: 'generate_itinerary', payload: result.plan },
        message: summary,
        data: {
          intent,
          plan: result.plan,
        },
      };
    } else {
      const errorMsg = result.error || '行程规划失败';
      return {
        success: false,
        action: { type: 'error', error: errorMsg },
        message: errorMsg,
      };
    }
  }

  /**
   * 处理优化行程请求
   */
  private async handleOptimizeItinerary(
    intent: ParsedIntent,
    userInput: string,
    context: AgentContext
  ): Promise<AgentResult> {
    if (!context.currentItinerary) {
      return {
        success: false,
        action: { type: 'error' },
        message: '您还没有选择要优化的行程。请先创建一个行程，或在行程详情页中选择需要优化的行程。',
      };
    }

    const days = context.currentItineraryDays ?? await this.loadItineraryDays(context.currentItinerary.id);
    if (!days || days.length === 0) {
      return {
        success: false,
        action: { type: 'error' },
        message: '当前行程没有日程数据，请先完善行程后再进行优化。',
      };
    }

    const optimizationRequest = intent.notes || userInput;

    const result = await this.itineraryOptimizer.optimize({
      itinerary: context.currentItinerary,
      days,
      optimizationRequest,
      userPreferences: context.userPreferences,
    });

    if (result.success && result.plan) {
      const summary = this.formatOptimizeResult(result);
      return {
        success: true,
        action: { type: 'optimize_itinerary', payload: result.plan },
        message: summary,
        data: {
          intent,
          plan: result.plan,
        },
      };
    }

    return {
      success: false,
      action: { type: 'error' },
      message: result.error || '行程优化失败，请重试',
    };
  }

  /**
   * 处理信息查询请求
   */
  private async handleQueryInfo(
    _intent: ParsedIntent,
    userInput: string,
    context: AgentContext
  ): Promise<AgentResult> {
    // 使用聊天服务回答查询
    const chatResult = await this.chatService.chat(userInput, context.messageHistory);

    return {
      success: chatResult.success,
      action: { type: 'chat' },
      message: chatResult.content || chatResult.error || '抱歉，我无法回答这个问题',
    };
  }

  /**
   * 处理普通聊天
   */
  private async handleChat(
    userInput: string,
    context: AgentContext
  ): Promise<AgentResult> {
    const chatResult = await this.chatService.chat(userInput, context.messageHistory);

    return {
      success: chatResult.success,
      action: { type: 'chat' },
      message: chatResult.content || chatResult.error || '抱歉，我没能理解您的意思',
    };
  }

  /**
   * 格式化行程摘要
   */
  private formatItinerarySummary(plan: ItineraryPlan): string {
    const lines: string[] = [];

    lines.push(`🎯 ${plan.summary}`);
    lines.push('');

    plan.days.forEach((day) => {
      lines.push(`📅 第 ${day.day} 天 (${day.date}) - ${day.theme}`);

      day.nodes.forEach((node) => {
        const emoji = getNodeEmoji(node.type);
        lines.push(`  ${emoji} ${node.start_time} - ${node.end_time} ${node.name}`);
      });

      lines.push(`  💰 当日预算: ${day.daily_budget} CNY`);
      lines.push('');
    });

    lines.push(`💵 总预算: ${plan.total_budget} CNY`);
    lines.push('');
    lines.push('我已经为您生成了详细的行程规划！您可以选择保存此行程，或者告诉我需要调整的地方。');

    return lines.join('\n');
  }

  private async loadItineraryDays(itineraryId: number): Promise<{ id: number; day_number: number; date: string; nodes: ItineraryNode[]; daily_budget: number }[]> {
    try {
      const days = await ItineraryDayService.getByItineraryId(itineraryId);
      return days.map((d) => ({
        id: d.id,
        day_number: d.day_number,
        date: d.date,
        nodes: ItineraryDayService.parseNodes(d),
        daily_budget: d.daily_budget,
      }));
    } catch (error) {
      console.error('[AIAgent] 加载行程天数失败:', error);
      return [];
    }
  }

  private formatOptimizeResult(result: { changes?: string[]; reasoning?: string; plan?: ItineraryPlan }): string {
    const lines: string[] = [];
    lines.push('🔧 行程优化完成！\n');

    if (result.reasoning) {
      lines.push(`💡 ${result.reasoning}\n`);
    }

    if (result.changes && result.changes.length > 0) {
      lines.push('📋 主要改动：');
      result.changes.forEach((change) => {
        lines.push(`  ✨ ${change}`);
      });
      lines.push('');
    }

    if (result.plan) {
      const plan = result.plan;
      lines.push(`🎯 ${plan.summary}`);
      lines.push('');

      plan.days.forEach((day) => {
        lines.push(`📅 第 ${day.day} 天 (${day.date}) - ${day.theme}`);
        day.nodes.forEach((node) => {
          const emoji = getNodeEmoji(node.type);
          lines.push(`  ${emoji} ${node.start_time} - ${node.end_time} ${node.name}`);
        });
        lines.push(`  💰 当日预算: ${day.daily_budget} CNY`);
        lines.push('');
      });

      lines.push(`💵 总预算: ${plan.total_budget} CNY`);
      lines.push('');
    }

    lines.push('您可以保存此优化后的行程，或告诉我需要进一步调整的地方。');
    return lines.join('\n');
  }
}

/**
 * 创建 AI Agent 实例
 */
export function createAIAgent(llmConfig: LLMConfig): AIAgent {
  return new AIAgent(llmConfig);
}
