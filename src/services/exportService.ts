import type { Itinerary, ItineraryDay, ItineraryNode, PackingItem } from '@/types/database';
import { formatDate, formatCurrency, getDaysDiff } from '@/lib/utils';
import { getNodeTypeLabel, NODE_EMOJI_MAP } from '@/lib/nodeTypeMaps';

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

export interface OfflinePackageOptions {
  packingItems?: PackingItem[];
  aiCheckResult?: string | null;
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

    rows.push('Day,Date,Time,Type,Name,Duration,Budget,Latitude,Longitude,Notes');

    days.forEach((day) => {
      const nodes = this.parseNodes(day.nodes);
      if (nodes.length === 0) {
        rows.push(`${day.day_number},${day.date},,,"无安排",,,,,`);
      } else {
        nodes.forEach((node) => {
          const time = `${node.start_time}-${node.end_time}`;
          const notes = options.includeNotes !== false && node.notes
            ? `"${this.escapeCSV(node.notes)}"`
            : '';
          const budget = options.includeBudget !== false ? node.budget || 0 : '';
          const latitude = node.location?.lat ?? '';
          const longitude = node.location?.lng ?? '';

          rows.push(
            `${day.day_number},${day.date},${time},${node.type},"${this.escapeCSV(node.name)}",${node.duration},${budget},${latitude},${longitude},${notes}`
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
        const locationText = node.location
          ? `${node.name} (${node.location.lat}, ${node.location.lng})`
          : `${node.name}, ${itinerary.destination}`;
        lines.push(`LOCATION:${this.escapeICal(locationText)}`);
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

  exportShareText(itinerary: Itinerary, days: ItineraryDay[]): ExportedData {
    const tripDays = getDaysDiff(itinerary.start_date, itinerary.end_date);
    const totalNodes = days.reduce((sum, day) => sum + this.parseNodes(day.nodes).length, 0);
    const plannedCost = days.reduce(
      (sum, day) => sum + this.parseNodes(day.nodes).reduce((nodeSum, node) => nodeSum + (node.budget || 0), 0),
      0
    );
    const lines = [
      `${itinerary.title}`,
      `目的地：${itinerary.destination}`,
      `日期：${formatDate(itinerary.start_date)} - ${formatDate(itinerary.end_date)}（${tripDays} 天）`,
      `安排：${totalNodes} 个节点`,
    ];

    if (itinerary.total_budget > 0 || plannedCost > 0) {
      lines.push(`预算：${formatCurrency(itinerary.total_budget || 0)}，预计：${formatCurrency(plannedCost)}`);
    }

    days.forEach((day) => {
      const nodes = this.parseNodes(day.nodes);
      const names = nodes.map((node) => node.name).filter(Boolean).slice(0, 5);
      if (names.length > 0) {
        lines.push(`第 ${day.day_number} 天：${names.join(' → ')}${nodes.length > names.length ? ' …' : ''}`);
      }
    });

    lines.push('由 SmartTrip Planner 生成');

    return {
      filename: `${this.sanitizeFilename(itinerary.title)}_分享摘要.txt`,
      content: lines.join('\n'),
      mimeType: 'text/plain;charset=utf-8',
    };
  }

  exportOfflinePackage(
    itinerary: Itinerary,
    days: ItineraryDay[],
    options: OfflinePackageOptions = {}
  ): ExportedData {
    const plannedCost = days.reduce(
      (sum, day) => sum + this.parseNodes(day.nodes).reduce((nodeSum, node) => nodeSum + (node.budget || 0), 0),
      0
    );
    const payload = {
      version: '1.0',
      type: 'smarttrip_offline_package',
      generatedAt: new Date().toISOString(),
      itinerary,
      days: days.map((day) => ({
        ...day,
        nodes: this.parseNodes(day.nodes),
      })),
      packingItems: options.packingItems || [],
      aiCheckResult: options.aiCheckResult || null,
    };

    const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${this.escapeHtml(itinerary.title)} 离线行程包</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; background: #f8fafc; }
    .page { max-width: 980px; margin: 0 auto; padding: 28px 16px 48px; }
    .hero { border-radius: 20px; padding: 28px; color: white; background: linear-gradient(135deg, #2563eb, #06b6d4); }
    h1 { margin: 0 0 10px; font-size: 30px; }
    h2 { margin: 0 0 14px; font-size: 20px; }
    .meta { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; margin-top: 20px; }
    .meta div, .card { border: 1px solid #dbeafe; border-radius: 14px; background: white; padding: 16px; box-shadow: 0 10px 30px rgba(15, 23, 42, .06); }
    .hero .meta div { border: 1px solid rgba(255,255,255,.28); background: rgba(255,255,255,.14); box-shadow: none; }
    .label { display: block; color: #64748b; font-size: 12px; margin-bottom: 4px; }
    .hero .label { color: rgba(255,255,255,.78); }
    .value { font-weight: 700; }
    .section { margin-top: 22px; }
    .day { margin-top: 12px; }
    .node { display: grid; grid-template-columns: 86px 1fr; gap: 14px; padding: 14px 0; border-top: 1px solid #e2e8f0; }
    .node:first-child { border-top: 0; }
    .time { color: #2563eb; font-weight: 700; }
    .node-title { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-weight: 700; }
    .badge { display: inline-flex; border-radius: 999px; padding: 3px 9px; background: #e0f2fe; color: #0369a1; font-size: 12px; }
    .muted { color: #64748b; font-size: 14px; line-height: 1.7; }
    .route { margin-top: 10px; border-radius: 12px; background: #f1f5f9; padding: 12px; color: #475569; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
    .check { display: flex; gap: 8px; align-items: center; padding: 9px 0; border-top: 1px solid #e2e8f0; }
    .check:first-child { border-top: 0; }
    .box { width: 16px; height: 16px; border: 1px solid #94a3b8; border-radius: 4px; display: inline-flex; align-items: center; justify-content: center; }
    .done .box { background: #2563eb; border-color: #2563eb; color: white; }
    pre { white-space: pre-wrap; word-break: break-word; margin: 0; font-family: inherit; line-height: 1.7; }
    .footer { margin-top: 28px; text-align: center; color: #94a3b8; font-size: 12px; }
    @media (max-width: 640px) { .node { grid-template-columns: 1fr; } h1 { font-size: 24px; } }
  </style>
</head>
<body>
  <main class="page">
    <section class="hero">
      <h1>${this.escapeHtml(itinerary.title)}</h1>
      <p>${this.escapeHtml(itinerary.destination)} · ${formatDate(itinerary.start_date)} - ${formatDate(itinerary.end_date)}</p>
      <div class="meta">
        <div><span class="label">天数</span><span class="value">${getDaysDiff(itinerary.start_date, itinerary.end_date)} 天</span></div>
        <div><span class="label">总预算</span><span class="value">${formatCurrency(itinerary.total_budget || 0)}</span></div>
        <div><span class="label">预计花费</span><span class="value">${formatCurrency(plannedCost)}</span></div>
      </div>
    </section>

    <section class="section card">
      <h2>每日行程</h2>
      ${days.map((day) => this.generateOfflineDay(day)).join('')}
    </section>

    <section class="section card">
      <h2>行前清单</h2>
      ${(options.packingItems || []).length > 0
        ? (options.packingItems || []).map((item) => `
          <div class="check ${item.checked ? 'done' : ''}">
            <span class="box">${item.checked ? '✓' : ''}</span>
            <span>${this.escapeHtml(item.text)}</span>
            <span class="badge">${this.escapeHtml(item.category || '其他')}</span>
          </div>
        `).join('')
        : '<p class="muted">暂无行前清单。</p>'}
    </section>

    ${options.aiCheckResult ? `
    <section class="section card">
      <h2>AI 行程体检</h2>
      <pre>${this.escapeHtml(options.aiCheckResult)}</pre>
    </section>
    ` : ''}

    <script type="application/json" id="smarttrip-offline-data">${this.escapeHtml(JSON.stringify(payload))}</script>
    <div class="footer">SmartTrip Planner 离线行程包 · ${new Date().toLocaleDateString('zh-CN')}</div>
  </main>
</body>
</html>`;

    return {
      filename: `${this.sanitizeFilename(itinerary.title)}_${formatDate(itinerary.start_date)}_离线行程包.html`,
      content: html,
      mimeType: 'text/html;charset=utf-8',
    };
  }

  async shareOrCopy(data: ExportedData): Promise<'shared' | 'copied'> {
    const navigatorWithShare = navigator as Navigator & {
      share?: (data: { title?: string; text?: string }) => Promise<void>;
    };

    if (navigatorWithShare.share) {
      await navigatorWithShare.share({
        title: data.filename,
        text: data.content,
      });
      return 'shared';
    }

    await navigator.clipboard.writeText(data.content);
    return 'copied';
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

  private escapeHtml(str: string): string {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  private generateOfflineDay(day: ItineraryDay): string {
    const nodes = this.parseNodes(day.nodes);
    const locatedNodes = nodes.filter((node) => node.location);

    return `
<div class="day">
  <h3>第 ${day.day_number} 天 · ${formatDate(day.date)}</h3>
  ${locatedNodes.length >= 2 ? `<div class="route">今日路线：${locatedNodes.map((node) => this.escapeHtml(node.name)).join(' → ')}</div>` : ''}
  ${nodes.length === 0 ? '<p class="muted">暂无安排</p>' : nodes.map((node) => `
    <div class="node">
      <div class="time">${this.escapeHtml(node.start_time)}<br><span class="muted">${this.escapeHtml(node.end_time)}</span></div>
      <div>
        <div class="node-title">
          <span>${this.escapeHtml(node.name)}</span>
          <span class="badge">${this.escapeHtml(this.getNodeTypeLabel(node.type))}</span>
          ${node.budget > 0 ? `<span class="badge">${formatCurrency(node.budget)}</span>` : ''}
        </div>
        ${node.notes ? `<div class="muted">${this.escapeHtml(node.notes)}</div>` : ''}
        ${node.location ? `<div class="muted">坐标：${node.location.lat.toFixed(6)}, ${node.location.lng.toFixed(6)}</div>` : ''}
      </div>
    </div>
  `).join('')}
</div>`;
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
    return getNodeTypeLabel(type);
  }

  private getNodeIcon(type: string): string {
    return NODE_EMOJI_MAP[type] || '📌';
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
