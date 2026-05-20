import type { Itinerary, ItineraryDay, ItineraryNode } from '@/types/database';
import { formatDate } from '@/lib/utils';

export type ExportFormat = 'json' | 'csv' | 'markdown' | 'ical';

export interface ExportOptions {
  format: ExportFormat;
  includeNodes?: boolean;
  includeBudget?: boolean;
  includeNotes?: boolean;
}

export interface ExportedData {
  filename: string;
  content: string;
  mimeType: string;
}

class ExportService {
  exportItineraryToJSON(
    itinerary: Itinerary,
    days: ItineraryDay[],
    options: ExportOptions = { format: 'json' }
  ): ExportedData {
    const exportData = {
      version: '1.0',
      exportDate: new Date().toISOString(),
      itinerary: {
        id: itinerary.id,
        title: itinerary.title,
        destination: itinerary.destination,
        startDate: itinerary.start_date,
        endDate: itinerary.end_date,
        totalBudget: itinerary.total_budget,
        actualCost: itinerary.actual_cost,
        status: itinerary.status,
        createdAt: itinerary.created_at,
      },
      days: days.map((day) => ({
        dayNumber: day.day_number,
        date: day.date,
        dailyBudget: day.daily_budget,
        nodes: options.includeNodes !== false ? this.parseNodes(day.nodes) : undefined,
      })),
    };

    return {
      filename: `${this.sanitizeFilename(itinerary.title)}_${formatDate(itinerary.start_date)}.json`,
      content: JSON.stringify(exportData, null, 2),
      mimeType: 'application/json',
    };
  }

  exportItineraryToCSV(
    itinerary: Itinerary,
    days: ItineraryDay[],
    options: ExportOptions = { format: 'csv' }
  ): ExportedData {
    const rows: string[] = [];

    rows.push('Day,Date,Time,Type,Name,Duration,Budget,Notes');

    days.forEach((day) => {
      const nodes = this.parseNodes(day.nodes);
      if (nodes.length === 0) {
        rows.push(`${day.day_number},${day.date},,,"无安排",,,`);
      } else {
        nodes.forEach((node) => {
          const time = `${node.start_time}-${node.end_time}`;
          const notes = options.includeNotes !== false && node.notes
            ? `"${this.escapeCSV(node.notes)}"`
            : '';
          const budget = options.includeBudget !== false ? node.budget || 0 : '';

          rows.push(
            `${day.day_number},${day.date},${time},${node.type},"${this.escapeCSV(node.name)}",${node.duration},${budget},${notes}`
          );
        });
      }
    });

    return {
      filename: `${this.sanitizeFilename(itinerary.title)}_${formatDate(itinerary.start_date)}.csv`,
      content: rows.join('\n'),
      mimeType: 'text/csv;charset=utf-8',
    };
  }

  exportItineraryToMarkdown(
    itinerary: Itinerary,
    days: ItineraryDay[],
    options: ExportOptions = { format: 'markdown' }
  ): ExportedData {
    const lines: string[] = [];

    lines.push(`# ${itinerary.title}`);
    lines.push('');
    lines.push(`**目的地**: ${itinerary.destination}`);
    lines.push(`**日期**: ${formatDate(itinerary.start_date)} - ${formatDate(itinerary.end_date)}`);

    if (options.includeBudget !== false) {
      lines.push(`**预算**: ¥${itinerary.total_budget.toLocaleString()}`);
    }

    lines.push(`**状态**: ${this.getStatusLabel(itinerary.status)}`);
    lines.push('');
    lines.push('---');
    lines.push('');

    days.forEach((day) => {
      lines.push(`## 第 ${day.day_number} 天 (${formatDate(day.date)})`);
      lines.push('');

      const nodes = this.parseNodes(day.nodes);
      if (nodes.length === 0) {
        lines.push('*暂无安排*');
      } else {
        nodes.forEach((node) => {
          const icon = this.getNodeIcon(node.type);
          lines.push(`### ${icon} ${node.name}`);
          lines.push('');
          lines.push(`- **时间**: ${node.start_time} - ${node.end_time}`);
          lines.push(`- **类型**: ${this.getNodeTypeLabel(node.type)}`);

          if (options.includeBudget !== false && node.budget > 0) {
            lines.push(`- **预算**: ¥${node.budget.toLocaleString()}`);
          }

          if (options.includeNotes !== false && node.notes) {
            lines.push(`- **备注**: ${node.notes}`);
          }

          if (node.location) {
            lines.push(`- **位置**: ${node.location.lat}, ${node.location.lng}`);
          }

          lines.push('');
        });
      }

      lines.push('---');
      lines.push('');
    });

    lines.push('*由 SmartTrip Planner 导出*');

    return {
      filename: `${this.sanitizeFilename(itinerary.title)}_${formatDate(itinerary.start_date)}.md`,
      content: lines.join('\n'),
      mimeType: 'text/markdown',
    };
  }

  exportItineraryToICal(
    itinerary: Itinerary,
    days: ItineraryDay[]
  ): ExportedData {
    const lines: string[] = [];

    lines.push('BEGIN:VCALENDAR');
    lines.push('VERSION:2.0');
    lines.push('PRODID:-//SmartTrip Planner//CN');
    lines.push(`X-WR-CALNAME:${itinerary.title}`);
    lines.push('X-WR-TIMEZONE:Asia/Shanghai');
    lines.push('CALSCALE:GREGORIAN');
    lines.push('METHOD:PUBLISH');

    days.forEach((day) => {
      const nodes = this.parseNodes(day.nodes);
      nodes.forEach((node) => {
        const uid = `${itinerary.id}-${day.day_number}-${node.name.replace(/\s+/g, '-')}-${Date.now()}`;
        const dateStr = day.date.replace(/-/g, '');
        const startTime = node.start_time.replace(':', '') + '00';
        const endTime = node.end_time.replace(':', '') + '00';

        lines.push('BEGIN:VEVENT');
        lines.push(`UID:${uid}@smarttrip`);
        lines.push(`DTSTART;TZID=Asia/Shanghai:${dateStr}T${startTime}`);
        lines.push(`DTEND;TZID=Asia/Shanghai:${dateStr}T${endTime}`);
        lines.push(`SUMMARY:${this.escapeICal(node.name)}`);
        lines.push(`DESCRIPTION:${this.escapeICal(this.getNodeTypeLabel(node.type))}${node.notes ? ' - ' + this.escapeICal(node.notes) : ''}`);
        lines.push(`LOCATION:${itinerary.destination}`);
        lines.push('END:VEVENT');
      });
    });

    lines.push('END:VCALENDAR');

    return {
      filename: `${this.sanitizeFilename(itinerary.title)}_${formatDate(itinerary.start_date)}.ics`,
      content: lines.join('\r\n'),
      mimeType: 'text/calendar',
    };
  }

  exportItinerary(
    itinerary: Itinerary,
    days: ItineraryDay[],
    options: ExportOptions
  ): ExportedData {
    switch (options.format) {
      case 'json':
        return this.exportItineraryToJSON(itinerary, days, options);
      case 'csv':
        return this.exportItineraryToCSV(itinerary, days, options);
      case 'markdown':
        return this.exportItineraryToMarkdown(itinerary, days, options);
      case 'ical':
        return this.exportItineraryToICal(itinerary, days);
      default:
        throw new Error(`Unsupported export format: ${options.format}`);
    }
  }

  exportAllItineraries(itineraries: Itinerary[]): ExportedData {
    const exportData = {
      version: '1.0',
      exportDate: new Date().toISOString(),
      type: 'itineraries_backup',
      count: itineraries.length,
      itineraries: itineraries.map((it) => ({
        id: it.id,
        title: it.title,
        destination: it.destination,
        startDate: it.start_date,
        endDate: it.end_date,
        totalBudget: it.total_budget,
        actualCost: it.actual_cost,
        status: it.status,
        createdAt: it.created_at,
        updatedAt: it.updated_at,
      })),
    };

    return {
      filename: `smarttrip_itineraries_${new Date().toISOString().split('T')[0]}.json`,
      content: JSON.stringify(exportData, null, 2),
      mimeType: 'application/json',
    };
  }

  async downloadFile(data: ExportedData): Promise<void> {
    const blob = new Blob([data.content], { type: data.mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = data.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  private parseNodes(nodesJson: string): ItineraryNode[] {
    try {
      return JSON.parse(nodesJson);
    } catch {
      return [];
    }
  }

  private sanitizeFilename(name: string): string {
    return name.replace(/[^a-zA-Z0-9\u4e00-\u9fa5_-]/g, '_').substring(0, 50);
  }

  private escapeCSV(str: string): string {
    return str.replace(/"/g, '""').replace(/\n/g, ' ');
  }

  private escapeICal(str: string): string {
    return str
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\n/g, '\\n');
  }

  private getStatusLabel(status: string): string {
    const statusMap: Record<string, string> = {
      draft: '草稿',
      confirmed: '已确认',
      completed: '已完成',
    };
    return statusMap[status] || status;
  }

  private getNodeTypeLabel(type: string): string {
    const typeMap: Record<string, string> = {
      transport: '交通',
      attraction: '景点',
      dining: '餐饮',
      hotel: '住宿',
      activity: '活动',
      free_time: '自由活动',
    };
    return typeMap[type] || type;
  }

  private getNodeIcon(type: string): string {
    const iconMap: Record<string, string> = {
      transport: '🚗',
      attraction: '📸',
      dining: '🍽️',
      hotel: '🏨',
      activity: '📍',
      free_time: '⏰',
    };
    return iconMap[type] || '📌';
  }
}

export const exportService = new ExportService();

export function exportItinerary(
  itinerary: Itinerary,
  days: ItineraryDay[],
  format: ExportFormat,
  options?: Partial<ExportOptions>
): ExportedData {
  return exportService.exportItinerary(itinerary, days, {
    format,
    includeNodes: true,
    includeBudget: true,
    includeNotes: true,
    ...options,
  });
}

export function downloadItinerary(data: ExportedData): Promise<void> {
  return exportService.downloadFile(data);
}
