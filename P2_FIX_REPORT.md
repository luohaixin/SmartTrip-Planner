# SmartTrip-Planner P2 修复报告

**修复日期：** 2026-05-26
**修复范围：** P2（大组件拆分 + 共享常量 + PDF 导出 + 输入限制 + 超时控制）

---

## 一、修复概览

| 编号 | 问题描述 | 严重度 | 状态 |
|------|---------|--------|------|
| P2.1 | ItineraryDetailPage.tsx 组件过大（1355行） | 中 | ✅ 已修复 |
| P2.2 | nodeTypeIcons/nodeTypeLabels 在多文件中重复定义 | 低 | ✅ 已修复 |
| P2.3 | 详情页缺少 PDF 导出选项 | 中 | ✅ 已修复 |
| P2.4 | 聊天输入无长度限制 | 低 | ✅ 已修复 |
| P2.5 | LLM 非流式请求无超时控制 | 低 | ✅ 已修复 |

**回归测试结果：**
- TypeScript 类型检查 (tsc --noEmit)：✅ 通过，0 错误
- ESLint (npm run lint)：✅ 通过，0 错误

---

## 二、P2.1：拆分 ItineraryDetailPage.tsx 大组件

### 2.1 根因分析

`ItineraryDetailPage.tsx` 原始为 1355 行单一文件，包含多个逻辑上可独立的 UI 区块：
- 行内日程编辑表单 (~100 行)
- POI 详情对话框 (~160 行)
- 天气卡片、POI 卡片、概览/每日日程选项卡

单一组件导致代码可读性差、难以维护和测试。

### 2.2 修复方案

提取两个自包含子组件：

#### 2.2.1 NodeEditForm 组件

| 属性 | 说明 |
|------|------|
| 文件 | `src/components/NodeEditForm.tsx` |
| Props | `node`, `dayId`, `nodeIndex`, `onSave`, `onCancel`, `onOpenLocationPicker` |
| 内部状态 | 使用 `useState` 管理编辑中的节点数据，仅点击"保存"时提交 |
| 减少行数 | ~100 行 |

#### 2.2.2 POIDetailDialog 组件

| 属性 | 说明 |
|------|------|
| 文件 | `src/components/POIDetailDialog.tsx` |
| Props | `poi`, `loading`, `onClose`, `onViewGallery` |
| 功能 | POI 详情展示、图片画廊入口、地图跳转、联系信息 |
| 减少行数 | ~160 行 |

### 2.3 修改清单

| 文件 | 操作 | 说明 |
|------|------|------|
| `src/components/NodeEditForm.tsx` | 🆕 新增 | 日程编辑表单组件 |
| `src/components/POIDetailDialog.tsx` | 🆕 新增 | POI 详情对话框组件 |
| `src/pages/ItineraryDetailPage.tsx` | ✏️ 修改 | 引入子组件，减少 ~260 行 |

---

## 三、P2.2：提取共享类型映射常量

### 3.1 根因分析

`nodeTypeIcons`、`nodeTypeLabels`、`nodeTypeOptions`、`getNodeEmoji` 等映射在以下 6 个文件中重复定义：
- `ItineraryDetailPage.tsx`
- `TripExecutionPage.tsx`
- `agent.ts`
- `exportService.ts`
- `pdfExportService.ts`
- `itineraryOptimizer.ts`

各文件维护独立副本，存在不一致风险（如 `itineraryOptimizer.ts` 中 `free_time` 的标签是 `"自由时间"`，而其他文件是 `"自由活动"`）。

### 3.2 修复方案

创建 `src/lib/nodeTypeMaps.ts` 作为单一事实来源：

```typescript
export const NODE_TYPE_ICONS    // LucideIcon 映射
export const NODE_TYPE_LABELS   // 中文标签
export const NODE_TYPE_OPTIONS  // 下拉选项
export const NODE_EMOJI_MAP     // Emoji 图标（♿ 跨平台兼容）
export function getNodeEmoji()
export function getNodeTypeLabel()
export function getNodeIcon()
```

所有消费文件改为从 `@/lib/nodeTypeMaps` 导入。

### 3.3 修改清单

| 文件 | 操作 | 删除行数 |
|------|------|---------|
| `src/lib/nodeTypeMaps.ts` | 🆕 新增 | — |
| `src/pages/ItineraryDetailPage.tsx` | ✏️ 更新导入 | -28 |
| `src/pages/TripExecutionPage.tsx` | ✏️ 更新导入 | -21 |
| `src/services/agent.ts` | ✏️ 更新导入 | -11 |
| `src/services/exportService.ts` | ✏️ 更新导入 | -20 |
| `src/services/pdfExportService.ts` | ✏️ 更新导入 | -20 |
| `src/services/itineraryOptimizer.ts` | ✏️ 更新导入 | -10 |

**总计消除重复代码：** ~110 行

---

## 四、P2.3：集成 PDF 导出

### 4.1 根因分析

`pdfExportService.ts` 已完整实现（包含 HTML 生成、三种主题、打印功能），但 `ItineraryDetailPage` 没有任何导出入口。用户无法在详情页导出任何格式的行程文件。

### 4.2 修复方案

在行程详情页添加"导出行程"卡片，提供 5 种导出按钮：

| 格式 | 按钮样式 | 实现方式 |
|------|---------|---------|
| JSON | outline | `exportService.exportItinerary` → Blob 下载 |
| CSV | outline | 同上 |
| Markdown | outline | 同上 |
| iCal | outline | 同上 |
| **PDF** | secondary (突出) | `pdfExportService.downloadPDF` → HTML Blob 下载 |

每种导出完成后显示 Toast 提示。

### 4.3 修改清单

| 文件 | 操作 | 说明 |
|------|------|------|
| `src/pages/ItineraryDetailPage.tsx` | ✏️ | 添加 import、`handleExport` 函数、导出行程卡片 |

---

## 五、P2.4：聊天输入长度限制

### 5.1 根因分析

`ChatPage.tsx` 的 `Textarea` 无 `maxLength` 属性，用户可输入任意长度文本，可能导致：
- LLM API token 超限
- 前端渲染性能下降
- 恶意超长输入攻击

### 5.2 修复方案

- 定义 `MAX_INPUT_LENGTH = 2000`
- `Textarea` 添加 `maxLength={MAX_INPUT_LENGTH}` 属性
- `handleSubmit` 中添加输入长度校验，超限时显示 Toast 提示

### 5.3 修改清单

| 文件 | 操作 |
|------|------|
| `src/pages/ChatPage.tsx` | ✏️ 添加常量、maxLength 属性、提交前校验 |

---

## 六、P2.5：LLM 非流式请求超时控制

### 6.1 根因分析

`llm.ts` 的 `chat()` 方法（非流式）使用 `fetch()` 但无 `AbortController` 超时机制。在 P1.2 修复中已为 `chatStream` 添加超时，但 `chat()` 仍缺失。

### 6.2 修复方案

为 `chatWithFetch` 添加 120 秒超时：
- 使用 `AbortController` + `setTimeout`
- `fetch()` 传入 `signal: abortController.signal`
- 捕获 `AbortError` 并抛出友好错误信息
- `finally` 块中 `clearTimeout`

### 6.3 修改清单

| 文件 | 操作 |
|------|------|
| `src/services/llm.ts` | ✏️ 为 `chatWithFetch` 添加超时控制 |

---

## 七、回归测试结果

| 测试项 | 命令 | 结果 | 详情 |
|--------|------|------|------|
| TypeScript 类型检查 | `npx tsc --noEmit` | ✅ 通过 | 0 错误 |
| ESLint 检查 | `npm run lint` | ✅ 通过 | 0 错误 |

---

## 八、影响评估

| 影响 | 详情 |
|------|------|
| 代码可维护性 ⬆ | 大组件拆分为独立组件，单一职责更清晰 |
| 一致性 ⬆ | 类型映射统一管理，消除复制粘贴不一致 |
| 用户体验 ⬆ | 详情页一键导出多格式，含 PDF |
| 安全性 ⬆ | 聊天输入长度限制，防止 token 超限 |
| 稳定性 ⬆ | 非流式请求超时保护 |

---

*报告生成时间：2026-05-26*