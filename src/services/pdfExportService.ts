import type { Itinerary, ItineraryDay, ItineraryNode } from '@/types/database';
import { formatDate, formatCurrency, getDaysDiff } from '@/lib/utils';

export interface PDFExportOptions {
  includeHeader?: boolean;
  includeFooter?: boolean;
  includeBudget?: boolean;
  includeNotes?: boolean;
  theme?: 'default' | 'minimal' | 'colorful';
}

class PDFExportService {
  generatePDFContent(
    itinerary: Itinerary,
    days: ItineraryDay[],
    options: PDFExportOptions = {}
  ): string {
    const {
      includeHeader = true,
      includeFooter = true,
      includeBudget = true,
      includeNotes = true,
      theme = 'default',
    } = options;

    const tripDays = getDaysDiff(itinerary.start_date, itinerary.end_date);
    const totalCost = days.reduce((sum, day) => {
      const nodes = this.parseNodes(day.nodes);
      return sum + nodes.reduce((nodeSum, node) => nodeSum + (node.budget || 0), 0);
    }, 0);

    const themeStyles = this.getThemeStyles(theme);

    let html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${itinerary.title}</title>
  <style>
    ${themeStyles}
  </style>
</head>
<body>
`;

    if (includeHeader) {
      html += this.generateHeader(itinerary, tripDays, totalCost, includeBudget);
    }

    html += '<div class="content">';

    days.forEach((day) => {
      html += this.generateDaySection(day, includeBudget, includeNotes);
    });

    html += '</div>';

    if (includeFooter) {
      html += this.generateFooter();
    }

    html += `
</body>
</html>
`;

    return html;
  }

  private generateHeader(
    itinerary: Itinerary,
    tripDays: number,
    totalCost: number,
    includeBudget: boolean
  ): string {
    return `
<div class="header">
  <h1 class="title">${itinerary.title}</h1>
  <div class="meta">
    <div class="meta-item">
      <span class="meta-label">目的地</span>
      <span class="meta-value">${itinerary.destination}</span>
    </div>
    <div class="meta-item">
      <span class="meta-label">日期</span>
      <span class="meta-value">${formatDate(itinerary.start_date)} - ${formatDate(itinerary.end_date)}</span>
    </div>
    <div class="meta-item">
      <span class="meta-label">天数</span>
      <span class="meta-value">${tripDays} 天</span>
    </div>
    ${includeBudget ? `
    <div class="meta-item">
      <span class="meta-label">预算</span>
      <span class="meta-value">${formatCurrency(itinerary.total_budget)}</span>
    </div>
    <div class="meta-item">
      <span class="meta-label">预计花费</span>
      <span class="meta-value">${formatCurrency(totalCost)}</span>
    </div>
    ` : ''}
  </div>
</div>
`;
  }

  private generateDaySection(
    day: ItineraryDay,
    includeBudget: boolean,
    includeNotes: boolean
  ): string {
    const nodes = this.parseNodes(day.nodes);
    const dayTotal = nodes.reduce((sum, node) => sum + (node.budget || 0), 0);

    let html = `
<div class="day-section">
  <div class="day-header">
    <div class="day-number">Day ${day.day_number}</div>
    <div class="day-date">${formatDate(day.date)}</div>
    ${includeBudget && dayTotal > 0 ? `<div class="day-budget">${formatCurrency(dayTotal)}</div>` : ''}
  </div>
`;

    if (nodes.length === 0) {
      html += '<div class="no-events">暂无安排</div>';
    } else {
      html += '<div class="events">';
      nodes.forEach((node, index) => {
        html += this.generateEventItem(node, index, includeBudget, includeNotes);
      });
      html += '</div>';
    }

    html += '</div>';
    return html;
  }

  private generateEventItem(
    node: ItineraryNode,
    _index: number,
    includeBudget: boolean,
    includeNotes: boolean
  ): string {
    const icon = this.getNodeIcon(node.type);
    const typeLabel = this.getNodeTypeLabel(node.type);

    return `
<div class="event-item">
  <div class="event-time">
    <div class="time-start">${node.start_time}</div>
    <div class="time-end">${node.end_time}</div>
  </div>
  <div class="event-content">
    <div class="event-header">
      <span class="event-icon">${icon}</span>
      <span class="event-name">${node.name}</span>
      <span class="event-type">${typeLabel}</span>
    </div>
    <div class="event-details">
      <span class="duration">⏱ ${node.duration} 分钟</span>
      ${includeBudget && node.budget > 0 ? `<span class="budget">💰 ${formatCurrency(node.budget)}</span>` : ''}
    </div>
    ${includeNotes && node.notes ? `<div class="event-notes">${node.notes}</div>` : ''}
  </div>
</div>
`;
  }

  private generateFooter(): string {
    const now = new Date();
    return `
<div class="footer">
  <p>由 SmartTrip Planner 生成 · ${now.toLocaleDateString('zh-CN')}</p>
</div>
`;
  }

  private getThemeStyles(theme: string): string {
    const baseStyles = `
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  font-size: 14px;
  line-height: 1.6;
  color: #333;
  background: #fff;
  padding: 40px;
}

.header {
  margin-bottom: 30px;
  padding-bottom: 20px;
  border-bottom: 3px solid #007AFF;
}

.title {
  font-size: 28px;
  font-weight: 700;
  color: #1a1a1a;
  margin-bottom: 15px;
}

.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
}

.meta-item {
  display: flex;
  flex-direction: column;
}

.meta-label {
  font-size: 11px;
  color: #666;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.meta-value {
  font-size: 14px;
  font-weight: 600;
  color: #333;
}

.day-section {
  margin-bottom: 30px;
  page-break-inside: avoid;
}

.day-header {
  display: flex;
  align-items: center;
  gap: 15px;
  padding: 12px 15px;
  background: #f8f9fa;
  border-radius: 8px;
  margin-bottom: 15px;
}

.day-number {
  font-size: 18px;
  font-weight: 700;
  color: #007AFF;
}

.day-date {
  font-size: 14px;
  color: #666;
  flex: 1;
}

.day-budget {
  font-size: 14px;
  font-weight: 600;
  color: #28a745;
}

.events {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.event-item {
  display: flex;
  gap: 15px;
  padding: 15px;
  border: 1px solid #e9ecef;
  border-radius: 8px;
  page-break-inside: avoid;
}

.event-time {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 60px;
}

.time-start {
  font-size: 14px;
  font-weight: 600;
  color: #007AFF;
}

.time-end {
  font-size: 12px;
  color: #999;
}

.event-content {
  flex: 1;
}

.event-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.event-icon {
  font-size: 16px;
}

.event-name {
  font-size: 15px;
  font-weight: 600;
  color: #1a1a1a;
}

.event-type {
  font-size: 11px;
  padding: 2px 8px;
  background: #e9ecef;
  border-radius: 4px;
  color: #666;
}

.event-details {
  display: flex;
  gap: 15px;
  font-size: 12px;
  color: #666;
}

.event-notes {
  margin-top: 8px;
  padding: 8px 12px;
  background: #f8f9fa;
  border-radius: 4px;
  font-size: 12px;
  color: #666;
}

.no-events {
  padding: 20px;
  text-align: center;
  color: #999;
  font-style: italic;
}

.footer {
  margin-top: 40px;
  padding-top: 20px;
  border-top: 1px solid #e9ecef;
  text-align: center;
  font-size: 12px;
  color: #999;
}

@media print {
  body {
    padding: 20px;
  }
  
  .day-section {
    page-break-inside: avoid;
  }
  
  .event-item {
    page-break-inside: avoid;
  }
}
`;

    if (theme === 'minimal') {
      return baseStyles + `
.header {
  border-bottom: 1px solid #ddd;
}

.day-header {
  background: transparent;
  border-bottom: 1px solid #eee;
  border-radius: 0;
  padding: 8px 0;
}

.event-item {
  border: none;
  border-bottom: 1px solid #f0f0f0;
  border-radius: 0;
  padding: 12px 0;
}
`;
    }

    if (theme === 'colorful') {
      return baseStyles + `
.header {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  padding: 30px;
  border-radius: 12px;
  border: none;
}

.title {
  color: white;
}

.meta-label {
  color: rgba(255,255,255,0.7);
}

.meta-value {
  color: white;
}

.day-header {
  background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
  color: white;
}

.day-number {
  color: white;
}

.day-date {
  color: rgba(255,255,255,0.9);
}

.day-budget {
  color: white;
}
`;
    }

    return baseStyles;
  }

  async printPDF(
    itinerary: Itinerary,
    days: ItineraryDay[],
    options?: PDFExportOptions
  ): Promise<void> {
    const html = this.generatePDFContent(itinerary, days, options);
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(html);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
      }, 500);
    }
  }

  async downloadPDF(
    itinerary: Itinerary,
    days: ItineraryDay[],
    options?: PDFExportOptions
  ): Promise<void> {
    const html = this.generatePDFContent(itinerary, days, options);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${this.sanitizeFilename(itinerary.title)}_${formatDate(itinerary.start_date)}.html`;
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

  private sanitizeFilename(name: string): string {
    return name.replace(/[^a-zA-Z0-9\u4e00-\u9fa5_-]/g, '_').substring(0, 50);
  }
}

export const pdfExportService = new PDFExportService();
