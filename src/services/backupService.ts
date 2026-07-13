import {
  ItineraryService,
  ItineraryDayService,
  UserPreferencesService,
  AppConfigService,
  ChatSessionService,
} from '@/lib/db-services';
import { getLLMConfig, setLLMConfig } from '@/lib/tauriStore';
import type { Itinerary, ItineraryDay, UserPreferences, ChatSession } from '@/types/database';

export interface BackupData {
  version: string;
  backupDate: string;
  appName: string;
  data: {
    userPreferences: UserPreferences | null;
    itineraries: Itinerary[];
    itineraryDays: ItineraryDay[];
    appConfig: { key: string; value: string }[];
    chatSessions: ChatSession[];
  };
  metadata: {
    totalItineraries: number;
    totalDays: number;
    totalChatSessions: number;
  };
}

export interface BackupResult {
  success: boolean;
  filename: string;
  size: number;
  timestamp: Date;
}

export interface RestoreResult {
  success: boolean;
  message: string;
  restored: {
    itineraries: number;
    days: number;
    preferences: boolean;
    chatSessions: number;
  };
}

export interface BackupOptions {
  includePreferences?: boolean;
  includeItineraries?: boolean;
  includeChatHistory?: boolean;
  includeAppConfig?: boolean;
}

class BackupService {
  async createBackup(options: BackupOptions = {}): Promise<BackupData> {
    const {
      includePreferences = true,
      includeItineraries = true,
      includeChatHistory = false,
      includeAppConfig = true,
    } = options;

    const backupData: BackupData = {
      version: '1.0',
      backupDate: new Date().toISOString(),
      appName: 'SmartTrip Planner',
      data: {
        userPreferences: null,
        itineraries: [],
        itineraryDays: [],
        appConfig: [],
        chatSessions: [],
      },
      metadata: {
        totalItineraries: 0,
        totalDays: 0,
        totalChatSessions: 0,
      },
    };

    if (includePreferences) {
      backupData.data.userPreferences = await UserPreferencesService.get();
    }

    if (includeItineraries) {
      backupData.data.itineraries = await ItineraryService.getAll();
      backupData.metadata.totalItineraries = backupData.data.itineraries.length;

      for (const itinerary of backupData.data.itineraries) {
        const days = await ItineraryDayService.getByItineraryId(itinerary.id);
        backupData.data.itineraryDays.push(...days);
      }
      backupData.metadata.totalDays = backupData.data.itineraryDays.length;
    }

    if (includeAppConfig) {
      const llmConfig = await getLLMConfig();
      backupData.data.appConfig.push(
        { key: 'llm_model', value: llmConfig.model },
        { key: 'llm_base_url', value: llmConfig.baseUrl }
      );

      const nonSensitiveKeys = ['llm_model', 'llm_base_url', 'weather_provider'];
      for (const key of nonSensitiveKeys) {
        if (backupData.data.appConfig.some((item) => item.key === key)) {
          continue;
        }
        const value = await AppConfigService.get(key);
        if (value !== null) {
          backupData.data.appConfig.push({ key, value });
        }
      }
    }

    if (includeChatHistory) {
      backupData.data.chatSessions = await ChatSessionService.getRecent(1000);
      backupData.metadata.totalChatSessions = backupData.data.chatSessions.length;
    }

    return backupData;
  }

  async downloadBackup(options?: BackupOptions): Promise<BackupResult> {
    const backupData = await this.createBackup(options);
    const json = JSON.stringify(backupData, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const filename = `smarttrip_backup_${new Date().toISOString().split('T')[0]}.json`;

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    return {
      success: true,
      filename,
      size: blob.size,
      timestamp: new Date(),
    };
  }

  async restoreFromFile(file: File): Promise<RestoreResult> {
    try {
      const content = await this.readFile(file);
      const backupData: BackupData = JSON.parse(content);

      return await this.restoreFromData(backupData);
    } catch (error) {
      return {
        success: false,
        message: `恢复失败: ${error instanceof Error ? error.message : '未知错误'}`,
        restored: {
          itineraries: 0,
          days: 0,
          preferences: false,
          chatSessions: 0,
        },
      };
    }
  }

  async restoreFromData(backupData: BackupData): Promise<RestoreResult> {
    const result: RestoreResult = {
      success: true,
      message: '恢复成功',
      restored: {
        itineraries: 0,
        days: 0,
        preferences: false,
        chatSessions: 0,
      },
    };

    if (backupData.version !== '1.0') {
      return {
        success: false,
        message: `不支持的备份版本: ${backupData.version}`,
        restored: result.restored,
      };
    }

    try {
      if (backupData.data.userPreferences) {
        const prefs = backupData.data.userPreferences;
        await UserPreferencesService.update({
          travel_types: prefs.travel_types,
          budget_min: prefs.budget_min,
          budget_max: prefs.budget_max,
          transport_types: prefs.transport_types,
          companions: prefs.companions,
          dietary_restrictions: prefs.dietary_restrictions,
          accommodation_types: prefs.accommodation_types,
          pace_preference: prefs.pace_preference,
        });
        result.restored.preferences = true;
      }

      if (backupData.data.appConfig && backupData.data.appConfig.length > 0) {
        const restoredLLMConfig: { model?: string; baseUrl?: string } = {};

        for (const config of backupData.data.appConfig) {
          if (config.key === 'llm_model') {
            restoredLLMConfig.model = config.value;
          }
          if (config.key === 'llm_base_url') {
            restoredLLMConfig.baseUrl = config.value;
          }
          await AppConfigService.set(config.key, config.value);
        }

        if (restoredLLMConfig.model || restoredLLMConfig.baseUrl) {
          await setLLMConfig(restoredLLMConfig);
        }
      }

      if (backupData.data.itineraries && backupData.data.itineraries.length > 0) {
        const idMapping: Map<number, number> = new Map();

        for (const itinerary of backupData.data.itineraries) {
          const newId = await ItineraryService.create({
            title: itinerary.title,
            destination: itinerary.destination,
            start_date: itinerary.start_date,
            end_date: itinerary.end_date,
            total_budget: itinerary.total_budget,
            actual_cost: itinerary.actual_cost,
            status: itinerary.status,
          });
          idMapping.set(itinerary.id, newId);
          result.restored.itineraries++;
        }

        if (backupData.data.itineraryDays && backupData.data.itineraryDays.length > 0) {
          for (const day of backupData.data.itineraryDays) {
            const newItineraryId = idMapping.get(day.itinerary_id);
            if (newItineraryId) {
              await ItineraryDayService.create({
                itinerary_id: newItineraryId,
                day_number: day.day_number,
                date: day.date,
                nodes: day.nodes,
                daily_budget: day.daily_budget,
              });
              result.restored.days++;
            }
          }
        }
      }

      if (backupData.data.chatSessions && backupData.data.chatSessions.length > 0) {
        for (const session of backupData.data.chatSessions) {
          await ChatSessionService.create({
            session_type: session.session_type,
            content: session.content,
            metadata: session.metadata,
          });
        }
        result.restored.chatSessions = backupData.data.chatSessions.length;
      }

      result.message = `恢复完成: ${result.restored.itineraries} 个行程, ${result.restored.days} 天日程${result.restored.preferences ? ', 用户偏好' : ''}`;

      return result;
    } catch (error) {
      return {
        success: false,
        message: `恢复过程中出错: ${error instanceof Error ? error.message : '未知错误'}`,
        restored: result.restored,
      };
    }
  }

  validateBackupFile(file: File): Promise<{ valid: boolean; message?: string }> {
    return new Promise((resolve) => {
      if (!file.name.endsWith('.json')) {
        resolve({ valid: false, message: '文件格式不正确，请选择 .json 文件' });
        return;
      }

      if (file.size > 50 * 1024 * 1024) {
        resolve({ valid: false, message: '文件过大，请选择小于 50MB 的文件' });
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const content = e.target?.result as string;
          const data = JSON.parse(content);

          if (!data.version || !data.appName || !data.data) {
            resolve({ valid: false, message: '无效的备份文件格式' });
            return;
          }

          if (data.appName !== 'SmartTrip Planner') {
            resolve({ valid: false, message: '不兼容的备份文件' });
            return;
          }

          resolve({ valid: true });
        } catch {
          resolve({ valid: false, message: '无法解析备份文件' });
        }
      };
      reader.onerror = () => {
        resolve({ valid: false, message: '读取文件失败' });
      };
      reader.readAsText(file);
    });
  }

  private readFile(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target?.result as string);
      reader.onerror = (e) => reject(e);
      reader.readAsText(file);
    });
  }

  async exportDataSummary(): Promise<{
    totalItineraries: number;
    totalDays: number;
    totalChatSessions: number;
    hasPreferences: boolean;
    dataSize: string;
  }> {
    const itineraries = await ItineraryService.getAll();
    let totalDays = 0;
    for (const itinerary of itineraries) {
      const days = await ItineraryDayService.getByItineraryId(itinerary.id);
      totalDays += days.length;
    }
    const chatSessions = await ChatSessionService.getRecent(1000);
    const preferences = await UserPreferencesService.get();

    const backup = await this.createBackup();
    const json = JSON.stringify(backup);
    const sizeInKB = (json.length / 1024).toFixed(2);

    return {
      totalItineraries: itineraries.length,
      totalDays,
      totalChatSessions: chatSessions.length,
      hasPreferences: !!preferences,
      dataSize: `${sizeInKB} KB`,
    };
  }
}

export const backupService = new BackupService();

export async function createBackup(options?: BackupOptions): Promise<BackupData> {
  return backupService.createBackup(options);
}

export async function downloadBackup(options?: BackupOptions): Promise<BackupResult> {
  return backupService.downloadBackup(options);
}

export async function restoreFromFile(file: File): Promise<RestoreResult> {
  return backupService.restoreFromFile(file);
}
