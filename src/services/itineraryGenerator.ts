import { createLLMService, LLMConfig } from './llm';
import { ITINERARY_GENERATE_PROMPT, fillPrompt } from './prompts';
import type { ParsedIntent } from './intentParser';
import type { ItineraryPlan, ItineraryNode, UserPreferences } from '@/types/database';

export interface GenerateRequest {
  intent: ParsedIntent;
  userPreferences?: UserPreferences | null;
  llmConfig: LLMConfig;
}

export interface GenerateResult {
  success: boolean;
  plan?: ItineraryPlan;
  error?: string;
}

export class ItineraryGenerator {
  async generate(request: GenerateRequest): Promise<GenerateResult> {
    const { intent, userPreferences, llmConfig } = request;
    
    console.log('[ItineraryGenerator] 开始生成行程...');
    console.log('[ItineraryGenerator] Intent:', intent);

    try {
      console.log('[ItineraryGenerator] LLM配置:', { 
        apiKey: llmConfig.apiKey ? '已配置' : '未配置', 
        model: llmConfig.model, 
        baseUrl: llmConfig.baseUrl 
      });

      if (!llmConfig.apiKey) {
        console.error('[ItineraryGenerator] API Key 未配置');
        return { success: false, error: 'API Key 未配置' };
      }

      const llmService = createLLMService({ 
        apiKey: llmConfig.apiKey, 
        baseUrl: llmConfig.baseUrl, 
        model: llmConfig.model 
      });

      const userInfo = this.buildUserInfo(intent);
      const preferencesStr = this.buildPreferencesStr(userPreferences, intent);
      
      const budgetInfo = intent.budget 
        ? `${intent.budget.min || 0} - ${intent.budget.max || 0} ${intent.budget.currency || 'CNY'}`
        : '未指定';

      const startDate = intent.start_date || new Date().toISOString().split('T')[0];

      const prompt = fillPrompt(ITINERARY_GENERATE_PROMPT, {
        destination: intent.destination || '',
        durationDays: String(intent.duration_days || 3),
        budgetInfo,
        travelType: intent.preferences?.travel_style?.join(', ') || '',
        userInfo,
        preferences: preferencesStr,
        startDate,
      });

      console.log('[ItineraryGenerator] 生成的Prompt长度:', prompt.length);

      const response = await llmService.chat([
        { role: 'system', content: '你是一个专业的旅行规划助手，请按照指定格式输出JSON格式的行程规划。' },
        { role: 'user', content: prompt },
      ], 0.7, 8192);

      console.log('[ItineraryGenerator] LLM响应长度:', response.content.length);
      console.log('[ItineraryGenerator] LLM响应:', response.content.substring(0, 300) + (response.content.length > 300 ? '...' : ''));

      const plan = this.parsePlanResponse(response.content);
      
      if (plan) {
        return { success: true, plan };
      } else {
        return { success: false, error: '无法解析行程规划' };
      }
    } catch (error) {
      console.error('[ItineraryGenerator] 生成行程失败:', error);
      return { 
        success: false, 
        error: error instanceof Error ? error.message : '生成行程失败' 
      };
    }
  }

  private buildUserInfo(intent: ParsedIntent): string {
    const lines: string[] = [];

    if (intent.preferences?.travel_style && intent.preferences.travel_style.length > 0) {
      lines.push(`旅行类型: ${intent.preferences.travel_style.join(', ')}`);
    }

    if (intent.travelers?.companions && intent.travelers.companions.length > 0) {
      lines.push(`同行人员: ${intent.travelers.companions.join(', ')}`);
    }

    if (intent.preferences) {
      if (intent.preferences.dietary_restrictions && intent.preferences.dietary_restrictions.length > 0) {
        lines.push(`饮食偏好: ${intent.preferences.dietary_restrictions.join(', ')}`);
      }

      if (intent.preferences.accommodation && intent.preferences.accommodation.length > 0) {
        lines.push(`住宿偏好: ${intent.preferences.accommodation.join(', ')}`);
      }

      if (intent.preferences.pace) {
        const paceMap: Record<string, string> = {
          relaxed: '轻松',
          moderate: '适中',
          intensive: '紧凑',
        };
        lines.push(`节奏偏好: ${paceMap[intent.preferences.pace] || intent.preferences.pace}`);
      }
    }

    if (intent.notes) {
      lines.push(`备注: ${intent.notes}`);
    }

    return lines.join('\n');
  }

  private buildPreferencesStr(
    userPreferences: UserPreferences | null | undefined,
    _intent: ParsedIntent
  ): string {
    const lines: string[] = [];

    if (userPreferences) {
      try {
        const travelTypes = JSON.parse(userPreferences.travel_types || '[]');
        if (travelTypes.length > 0) {
          lines.push(`旅行类型: ${travelTypes.join(', ')}`);
        }

        const transportTypes = JSON.parse(userPreferences.transport_types || '[]');
        if (transportTypes.length > 0) {
          lines.push(`交通方式: ${transportTypes.join(', ')}`);
        }

        const accommodationTypes = JSON.parse(userPreferences.accommodation_types || '[]');
        if (accommodationTypes.length > 0) {
          lines.push(`住宿偏好: ${accommodationTypes.join(', ')}`);
        }

        const companions = JSON.parse(userPreferences.companions || '[]');
        if (companions.length > 0) {
          lines.push(`同行人员: ${companions.join(', ')}`);
        }

        const dietaryRestrictions = JSON.parse(userPreferences.dietary_restrictions || '[]');
        if (dietaryRestrictions.length > 0) {
          lines.push(`饮食禁忌: ${dietaryRestrictions.join(', ')}`);
        }

        if (userPreferences.pace_preference) {
          const paceMap: Record<string, string> = {
            relaxed: '轻松',
            moderate: '适中',
            intensive: '紧凑',
          };
          lines.push(`节奏偏好: ${paceMap[userPreferences.pace_preference] || userPreferences.pace_preference}`);
        }

        if (userPreferences.budget_min && userPreferences.budget_max) {
          lines.push(`预算范围: ${userPreferences.budget_min} - ${userPreferences.budget_max} 元`);
        }
      } catch (e) {
        console.warn('[ItineraryGenerator] 解析用户偏好失败:', e);
      }
    }

    return lines.join('\n');
  }

  private fixCommonJsonErrors(jsonStr: string): string {
    let fixed = jsonStr;
    
    fixed = fixed.replace(/,\s*([}\]])/g, '$1');
    fixed = fixed.replace(/}\s*{/g, '},{');
    fixed = fixed.replace(/]\s*\[/g, '],[');
    fixed = fixed.replace(/}\s*\[/g, '},[');
    fixed = fixed.replace(/]\s*\{/g, '],{');
    
    fixed = fixed.replace(/([^\\])'/g, '$1"');
    fixed = fixed.replace(/^'/g, '"');
    fixed = fixed.replace(/'([^']*)$/g, '"$1');
    
    fixed = fixed.replace(/([{,]\s*)([a-zA-Z_\u4e00-\u9fa5][a-zA-Z0-9_\u4e00-\u9fa5]*)(\s*:)/g, '$1"$2"$3');
    
    fixed = fixed.replace(/\\n/g, '');
    fixed = fixed.replace(/\\r/g, '');
    fixed = fixed.replace(/\\t/g, '');
    
    return fixed;
  }

  private aggressiveJsonFix(jsonStr: string): string {
    let fixed = jsonStr;
    
    const openBraces = (fixed.match(/\{/g) || []).length;
    const closeBraces = (fixed.match(/\}/g) || []).length;
    const openBrackets = (fixed.match(/\[/g) || []).length;
    const closeBrackets = (fixed.match(/\]/g) || []).length;

    for (let i = 0; i < openBraces - closeBraces; i++) {
      fixed += '}';
    }

    for (let i = 0; i < openBrackets - closeBrackets; i++) {
      fixed += ']';
    }

    const lastColon = fixed.lastIndexOf(':');
    if (lastColon > 0) {
      const afterColon = fixed.substring(lastColon + 1);
      const trimmedAfterColon = afterColon.trim();
      
      if (!trimmedAfterColon.startsWith('"') && !trimmedAfterColon.startsWith('{') && !trimmedAfterColon.startsWith('[') && 
          !trimmedAfterColon.startsWith('true') && !trimmedAfterColon.startsWith('false') && 
          !trimmedAfterColon.startsWith('null') && !/^-?\d/.test(trimmedAfterColon)) {
        
        const lastBrace = fixed.lastIndexOf('}', lastColon);
        const lastBracket = fixed.lastIndexOf(']', lastColon);
        const lastComma = fixed.lastIndexOf(',', lastColon);
        
        let cutPoint = Math.max(lastBrace, lastBracket, lastComma);
        if (cutPoint > 0) {
          if (fixed[cutPoint] === ',') {
            cutPoint--;
          }
          fixed = fixed.substring(0, cutPoint + 1);
        }
      }
    }

    const lastCompleteProp = fixed.lastIndexOf('"');
    if (lastCompleteProp > 0) {
      const afterLastQuote = fixed.substring(lastCompleteProp + 1);
      if (afterLastQuote && !afterLastQuote.includes(':') && !afterLastQuote.trim().startsWith('}') && !afterLastQuote.trim().startsWith(']')) {
        const secondLastQuote = fixed.lastIndexOf('"', lastCompleteProp - 1);
        if (secondLastQuote > 0) {
          const betweenQuotes = fixed.substring(secondLastQuote, lastCompleteProp + 1);
          if (!betweenQuotes.includes(':')) {
            const lastBrace = fixed.lastIndexOf('}', lastCompleteProp);
            const lastBracket = fixed.lastIndexOf(']', lastCompleteProp);
            const lastComplete = Math.max(lastBrace, lastBracket);
            if (lastComplete > 0) {
              fixed = fixed.substring(0, lastComplete + 1);
            }
          }
        }
      }
    }

    return fixed;
  }

  private cleanResponse(content: string): string {
    let cleaned = content;
    
    cleaned = cleaned.replace(/[\uFEFF\uFFFE\u200B\u200C\u200D\u200E\u200F]/g, '');
    cleaned = cleaned.replace(/[\x00-\x1F\x7F-\x9F]/g, '');
    
    cleaned = cleaned.replace(/\u201C/g, '"');
    cleaned = cleaned.replace(/\u201D/g, '"');
    cleaned = cleaned.replace(/\u2018/g, "'");
    cleaned = cleaned.replace(/\u2019/g, "'");
    
    cleaned = cleaned.replace(/\r\n/g, '\n');
    cleaned = cleaned.replace(/\r/g, '\n');
    
    cleaned = cleaned.replace(/\n\s*/g, ' ');
    
    return cleaned.trim();
  }

  private ensureProperJsonStructure(jsonStr: string): string {
    let fixed = jsonStr;
    
    if (!fixed.startsWith('{')) {
      fixed = '{' + fixed;
    }
    
    const stack: string[] = [];
    let inString = false;
    let escape = false;
    
    for (let i = 0; i < fixed.length; i++) {
      const char = fixed[i];
      
      if (escape) {
        escape = false;
        continue;
      }
      
      if (char === '\\') {
        escape = true;
        continue;
      }
      
      if (char === '"') {
        inString = !inString;
        continue;
      }
      
      if (inString) {
        continue;
      }
      
      if (char === '{' || char === '[') {
        stack.push(char === '{' ? '}' : ']');
      } else if (char === '}' || char === ']') {
        if (stack.length > 0 && stack[stack.length - 1] === char) {
          stack.pop();
        }
      }
    }
    
    const missingChars = stack.length;
    if (missingChars > 0) {
      console.log(`[ItineraryGenerator] 检测到 ${missingChars} 个缺失的闭合符号，自动补全`);
      fixed += stack.reverse().join('');
    }
    
    return fixed;
  }

  private parsePlanResponse(content: string): ItineraryPlan | null {
    try {
      console.log('[ItineraryGenerator] parsePlanResponse - 原始内容:', content.substring(0, 200) + (content.length > 200 ? '...' : ''));
      console.log('[ItineraryGenerator] 原始内容第一个字符:', content.charCodeAt(0), content[0]);
      console.log('[ItineraryGenerator] 原始内容最后一个字符:', content.charCodeAt(content.length - 1), content[content.length - 1]);
      
      let jsonStr = this.cleanResponse(content);
      
      console.log('[ItineraryGenerator] 清理后长度:', jsonStr.length);
      console.log('[ItineraryGenerator] 清理后前200字符:', jsonStr.substring(0, 200) + (jsonStr.length > 200 ? '...' : ''));

      let iteration = 0;
      const maxIterations = 3;
      
      while (iteration < maxIterations) {
        iteration++;
        console.log(`[ItineraryGenerator] 第 ${iteration} 次解析尝试`);
        
        if (jsonStr.startsWith('"') && jsonStr.endsWith('"')) {
          console.log('[ItineraryGenerator] 检测到被引号包围的字符串');
          try {
            const unescaped = JSON.parse(jsonStr);
            if (typeof unescaped === 'string') {
              console.log('[ItineraryGenerator] 成功解析外层字符串，新长度:', unescaped.length);
              jsonStr = this.cleanResponse(unescaped);
              console.log('[ItineraryGenerator] 解析后的前200字符:', jsonStr.substring(0, 200) + (jsonStr.length > 200 ? '...' : ''));
              continue;
            }
          } catch (e) {
            console.warn('[ItineraryGenerator] 解析外层字符串失败:', e);
            break;
          }
        }
        
        if (jsonStr.startsWith("'") && jsonStr.endsWith("'")) {
          console.log('[ItineraryGenerator] 检测到被单引号包围的字符串');
          jsonStr = this.cleanResponse(jsonStr.slice(1, -1));
          continue;
        }
        
        break;
      }

      const codeBlockMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (codeBlockMatch) {
        console.log('[ItineraryGenerator] 提取到代码块内容');
        jsonStr = this.cleanResponse(codeBlockMatch[1]);
      }

      const firstBrace = jsonStr.indexOf('{');
      const lastBrace = jsonStr.lastIndexOf('}');
      
      if (firstBrace !== -1) {
        let endIndex = lastBrace !== -1 && lastBrace > firstBrace ? lastBrace + 1 : jsonStr.length;
        console.log('[ItineraryGenerator] 提取 {} 之间的内容，位置:', firstBrace, '-', endIndex - 1);
        jsonStr = jsonStr.substring(firstBrace, endIndex);
        
        if (lastBrace === -1) {
          console.warn('[ItineraryGenerator] 未找到闭合的 }，内容被截断');
        }
      } else {
        console.warn('[ItineraryGenerator] 未找到起始的 {');
        return null;
      }

      console.log('[ItineraryGenerator] 准备解析的JSON长度:', jsonStr.length);
      console.log('[ItineraryGenerator] 准备解析的JSON:', jsonStr.substring(0, 300) + (jsonStr.length > 300 ? '...' : ''));

      jsonStr = this.fixCommonJsonErrors(jsonStr);
      jsonStr = this.ensureProperJsonStructure(jsonStr);

      let parsed: unknown;
      try {
        parsed = JSON.parse(jsonStr);
        console.log('[ItineraryGenerator] JSON解析成功');
      } catch (parseError) {
        console.warn('[ItineraryGenerator] 首次解析失败:', parseError);
        console.log('[ItineraryGenerator] 尝试激进修复...');
        jsonStr = this.aggressiveJsonFix(jsonStr);
        console.log('[ItineraryGenerator] 修复后的JSON:', jsonStr.substring(0, 300) + (jsonStr.length > 300 ? '...' : ''));
        try {
          parsed = JSON.parse(jsonStr);
          console.log('[ItineraryGenerator] 修复后解析成功');
        } catch (secondError) {
          console.error('[ItineraryGenerator] 修复后仍解析失败:', secondError);
          return null;
        }
      }

      const parsedPlan = parsed as {
        version?: string;
        summary?: string;
        destination?: string;
        total_budget?: number;
        days: Array<{
          day?: number;
          date?: string;
          theme?: string;
          daily_budget?: number;
          nodes?: Array<{
            type?: string;
            name?: string;
            start_time?: string;
            end_time?: string;
            duration?: number;
            budget?: number;
            location?: { lat: number; lng: number };
            notes?: string;
            booking_url?: string;
          }>;
        }>;
        alternatives?: string[];
        segments?: ItineraryPlan['segments'];
      };

      if (!parsedPlan.days || !Array.isArray(parsedPlan.days) || parsedPlan.days.length === 0) {
        console.error('[ItineraryGenerator] 行程缺少 days 字段');
        return null;
      }

      const plan: ItineraryPlan = {
        version: parsedPlan.version || '1.0',
        summary: parsedPlan.summary || '行程规划',
        destination: parsedPlan.destination || parsedPlan.days?.[0]?.theme || '未知目的地',
        total_budget: parsedPlan.total_budget || 0,
        days: parsedPlan.days.map((day) => ({
          day: day.day || 1,
          date: day.date || '',
          theme: day.theme || '',
          nodes: (day.nodes || []).map((node) => ({
            type: (node.type || 'activity') as ItineraryNode['type'],
            name: node.name || '',
            start_time: node.start_time || '',
            end_time: node.end_time || '',
            duration: node.duration || 0,
            budget: node.budget || 0,
            location: node.location,
            notes: node.notes,
            booking_url: node.booking_url,
          })),
          daily_budget: day.daily_budget || 0,
        })),
      };

      if (parsedPlan.alternatives) {
        (plan as ItineraryPlan & { alternatives: string[] }).alternatives = parsedPlan.alternatives;
      }

      if (parsedPlan.segments && Array.isArray(parsedPlan.segments)) {
        plan.segments = parsedPlan.segments;
      }

      console.log('[ItineraryGenerator] 行程解析成功');
      return plan;
    } catch (error) {
      console.error('[ItineraryGenerator] 解析行程规划失败:', error);
      return null;
    }
  }
}

export function createItineraryGenerator(): ItineraryGenerator {
  return new ItineraryGenerator();
}
