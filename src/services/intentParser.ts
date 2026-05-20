import { LLMService } from './llm';
import { INTENT_PARSE_PROMPT, fillPrompt } from './prompts';

export type IntentType = 'create_itinerary' | 'optimize_itinerary' | 'query_info' | 'chat';

export interface ParsedIntent {
  intent: IntentType;
  destination: string | null;
  start_date: string | null;
  end_date: string | null;
  duration_days: number | null;
  budget: {
    min: number | null;
    max: number | null;
    currency: string;
  };
  travelers: {
    adults: number;
    children: number;
    companions: string[];
  };
  preferences: {
    travel_style: string[];
    interests: string[];
    transportation: string[];
    accommodation: string[];
    dietary_restrictions: string[];
    pace: 'relaxed' | 'moderate' | 'intensive' | null;
  };
  notes: string;
}

export interface IntentParseResult {
  success: boolean;
  intent?: ParsedIntent;
  error?: string;
}

export class IntentParser {
  private llmService: LLMService;

  constructor(llmService: LLMService) {
    this.llmService = llmService;
  }

  async parse(userInput: string): Promise<IntentParseResult> {
    try {
      console.log('[IntentParser] 开始解析意图:', userInput);
      const prompt = fillPrompt(INTENT_PARSE_PROMPT, { userInput });
      console.log('[IntentParser] 生成的prompt:', prompt.substring(0, 100) + '...');

      console.log('[IntentParser] 调用LLM...');
      const response = await this.llmService.chat([
        { role: 'system', content: '你是一个专业的意图解析助手。' },
        { role: 'user', content: prompt },
      ], 0.7, 2048);
      console.log('[IntentParser] LLM响应:', response);

      const content = response.content.trim();
      console.log('[IntentParser] 响应内容:', content.substring(0, 200) + '...');

      // 尝试解析 JSON 响应
      let parsedIntent: ParsedIntent;
      try {
        // 首先尝试直接解析
        let jsonStr = content.trim();

        // 处理双重转义的JSON字符串
        if (jsonStr.startsWith('"') && jsonStr.endsWith('"')) {
          try {
            const unescaped = JSON.parse(jsonStr);
            if (typeof unescaped === 'string') {
              jsonStr = unescaped.trim();
            }
          } catch {
            // 解析失败，继续处理原始字符串
          }
        }

        // 尝试提取 markdown 代码块中的 JSON
        const codeBlockMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
        if (codeBlockMatch) {
          jsonStr = codeBlockMatch[1].trim();
        }

        // 尝试找第一个 { 和最后一个 }
        const firstBrace = jsonStr.indexOf('{');
        const lastBrace = jsonStr.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
          jsonStr = jsonStr.substring(firstBrace, lastBrace + 1);
        }

        parsedIntent = JSON.parse(jsonStr);
      } catch (parseError) {
        console.error('JSON 解析错误:', parseError);
        console.error('原始响应:', content);

        return {
          success: false,
          error: '无法解析 AI 响应，请重试',
        };
      }

      // 验证必填字段
      if (!parsedIntent.intent) {
        return {
          success: false,
          error: '意图解析结果缺少必要字段',
        };
      }

      // 设置默认值
      let startDate = parsedIntent.start_date || null;
      let endDate = parsedIntent.end_date || null;
      const durationDays = parsedIntent.duration_days || null;

      // 如果用户未指定开始日期，使用当前系统日期作为默认值
      if (!startDate) {
        const now = new Date();
        startDate = now.toISOString().split('T')[0]; // YYYY-MM-DD 格式
        console.log('[IntentParser] 用户未指定开始日期，使用当前日期:', startDate);
      }

      // 如果用户未指定结束日期但有开始日期和行程天数，计算结束日期
      if (!endDate && startDate && durationDays) {
        const start = new Date(startDate);
        const end = new Date(start);
        end.setDate(start.getDate() + durationDays - 1);
        endDate = end.toISOString().split('T')[0];
        console.log('[IntentParser] 用户未指定结束日期，根据天数计算:', endDate);
      }

      const result: ParsedIntent = {
        intent: parsedIntent.intent,
        destination: parsedIntent.destination || null,
        start_date: startDate,
        end_date: endDate,
        duration_days: durationDays,
        budget: {
          min: parsedIntent.budget?.min || null,
          max: parsedIntent.budget?.max || null,
          currency: parsedIntent.budget?.currency || 'CNY',
        },
        travelers: {
          adults: parsedIntent.travelers?.adults || 1,
          children: parsedIntent.travelers?.children || 0,
          companions: parsedIntent.travelers?.companions || [],
        },
        preferences: {
          travel_style: parsedIntent.preferences?.travel_style || [],
          interests: parsedIntent.preferences?.interests || [],
          transportation: parsedIntent.preferences?.transportation || [],
          accommodation: parsedIntent.preferences?.accommodation || [],
          dietary_restrictions: parsedIntent.preferences?.dietary_restrictions || [],
          pace: parsedIntent.preferences?.pace || null,
        },
        notes: parsedIntent.notes || '',
      };

      return {
        success: true,
        intent: result,
      };
    } catch (error) {
      console.error('意图解析失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '意图解析失败',
      };
    }
  }

  /**
   * 快速检测意图类型（无需调用 LLM）
   */
  detectIntentQuick(userInput: string): IntentType {
    const input = userInput.toLowerCase();

    // 优化相关关键词
    const optimizeKeywords = ['优化', '修改', '调整', '改一下', '换成', '不要', '增加', '删除', '替换'];
    if (optimizeKeywords.some(kw => input.includes(kw))) {
      return 'optimize_itinerary';
    }

    // 创建行程关键词
    const createKeywords = ['规划', '安排', '想去', '计划', '帮我', '推荐', '制定'];
    if (createKeywords.some(kw => input.includes(kw))) {
      return 'create_itinerary';
    }

    // 查询信息关键词
    const queryKeywords = ['怎么样', '如何', '什么', '哪里', '推荐', '好吗', '值得'];
    if (queryKeywords.some(kw => input.includes(kw))) {
      return 'query_info';
    }

    return 'chat';
  }
}

export function createIntentParser(llmService: LLMService): IntentParser {
  return new IntentParser(llmService);
}
