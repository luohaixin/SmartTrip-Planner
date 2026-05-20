import { LLMService } from './llm';
import { ITINERARY_OPTIMIZE_PROMPT, fillPrompt } from './prompts';
import type { ItineraryPlan, UserPreferences, Itinerary, ItineraryNode } from '@/types/database';

export interface OptimizeRequest {
  itinerary: Itinerary;
  days: { id: number; day_number: number; date: string; nodes: ItineraryNode[]; daily_budget: number }[];
  optimizationRequest: string;
  userPreferences?: UserPreferences | null;
}

export interface OptimizeResult {
  success: boolean;
  plan?: ItineraryPlan;
  changes?: string[];
  reasoning?: string;
  error?: string;
}

export class ItineraryOptimizer {
  private llmService: LLMService;

  constructor(llmService: LLMService) {
    this.llmService = llmService;
  }

  async optimize(request: OptimizeRequest): Promise<OptimizeResult> {
    try {
      const { itinerary, days, optimizationRequest, userPreferences } = request;

      // 构建现有行程字符串
      const currentItinerary = this.buildCurrentItineraryStr(itinerary, days);

      // 构建用户偏好字符串
      const preferencesStr = this.buildPreferencesStr(userPreferences);

      // 填充 prompt
      const prompt = fillPrompt(ITINERARY_OPTIMIZE_PROMPT, {
        currentItinerary,
        optimizationRequest,
        userPreferences: preferencesStr,
      });

      // 调用 LLM
      const response = await this.llmService.chat([
        { role: 'system', content: '你是一个专业的行程优化顾问。' },
        { role: 'user', content: prompt },
      ], 0.7);

      // 解析响应
      const result = this.parseOptimizeResponse(response.content);

      if (!result.plan) {
        return {
          success: false,
          error: '无法解析优化结果',
        };
      }

      return {
        success: true,
        ...result,
      };
    } catch (error) {
      console.error('行程优化失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '行程优化失败',
      };
    }
  }

  private buildCurrentItineraryStr(
    itinerary: Itinerary,
    days: { id: number; day_number: number; date: string; nodes: ItineraryNode[]; daily_budget: number }[]
  ): string {
    const lines: string[] = [];

    lines.push(`行程名称: ${itinerary.title}`);
    lines.push(`目的地: ${itinerary.destination}`);
    lines.push(`时间: ${itinerary.start_date} 至 ${itinerary.end_date}`);
    lines.push(`总预算: ${itinerary.total_budget} CNY`);
    lines.push('');

    days.forEach((day) => {
      lines.push(`第 ${day.day_number} 天 (${day.date}):`);
      lines.push(`  当日预算: ${day.daily_budget} CNY`);
      lines.push('  行程安排:');

      day.nodes.forEach((node, index) => {
        lines.push(`    ${index + 1}. [${this.getNodeTypeLabel(node.type)}] ${node.name}`);
        lines.push(`       时间: ${node.start_time} - ${node.end_time}`);
        if (node.budget > 0) {
          lines.push(`       预算: ${node.budget} CNY`);
        }
        if (node.notes) {
          lines.push(`       备注: ${node.notes}`);
        }
      });
      lines.push('');
    });

    return lines.join('\n');
  }

  private getNodeTypeLabel(type: string): string {
    const typeMap: Record<string, string> = {
      transport: '交通',
      attraction: '景点',
      dining: '餐饮',
      hotel: '住宿',
      activity: '活动',
      free_time: '自由时间',
    };
    return typeMap[type] || type;
  }

  private buildPreferencesStr(userPreferences: UserPreferences | null | undefined): string {
    if (!userPreferences) return '无特殊偏好';

    const lines: string[] = [];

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

      const dietaryRestrictions = JSON.parse(userPreferences.dietary_restrictions || '[]');
      if (dietaryRestrictions.length > 0) {
        lines.push(`饮食禁忌: ${dietaryRestrictions.join(', ')}`);
      }

      if (userPreferences.pace_preference) {
        lines.push(`偏好节奏: ${userPreferences.pace_preference}`);
      }
    } catch {
      // 忽略解析错误
    }

    return lines.length > 0 ? lines.join('\n') : '无特殊偏好';
  }

  private parseOptimizeResponse(content: string): Omit<OptimizeResult, 'success' | 'error'> {
    try {
      // 移除可能的 markdown 代码块标记
      const jsonStr = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const parsed = JSON.parse(jsonStr);

      // 构建行程计划
      const plan: ItineraryPlan = {
        version: parsed.version || '1.0',
        summary: parsed.optimization_summary || parsed.summary || '优化后的行程',
        destination: parsed.destination || (parsed.days?.[0] as { theme?: string })?.theme || '未知目的地',
        total_budget: parsed.total_budget || 0,
        days: (parsed.days || []).map((day: unknown) => ({
          day: (day as { day: number }).day || 1,
          date: (day as { date: string }).date || '',
          theme: (day as { theme: string }).theme || '',
          nodes: ((day as { nodes: unknown[] }).nodes || []).map((node: unknown) => ({
            type: (node as { type: string }).type || 'activity',
            name: (node as { name: string }).name || '',
            start_time: (node as { start_time: string }).start_time || '',
            end_time: (node as { end_time: string }).end_time || '',
            duration: (node as { duration: number }).duration || 0,
            budget: (node as { budget: number }).budget || 0,
            location: (node as { location: { lat: number; lng: number } | undefined }).location,
            notes: (node as { notes: string | undefined }).notes,
            booking_url: (node as { booking_url: string | undefined }).booking_url,
          })),
          daily_budget: (day as { daily_budget: number }).daily_budget || 0,
        })),
      };

      return {
        plan,
        changes: parsed.changes || [],
        reasoning: parsed.reasoning || '',
      };
    } catch (error) {
      console.error('解析优化结果失败:', error);
      console.error('原始内容:', content);
      return {};
    }
  }
}

export function createItineraryOptimizer(llmService: LLMService): ItineraryOptimizer {
  return new ItineraryOptimizer(llmService);
}
