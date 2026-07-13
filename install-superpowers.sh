#!/bin/bash
# Superpowers 安装脚本 — 将工作流规则注入任意项目
# 用法: ./install-superpowers.sh [目标项目路径]
#       不传参数则安装到当前目录

set -e

# --- 颜色输出 ---
GREEN='\033[0;32m'
CYAN='\033[0;36m'
YELLOW='\033[1;33m'
NC='\033[0m'

TARGET="${1:-$(pwd)}"

if [ ! -d "$TARGET" ]; then
    echo -e "${YELLOW}❌ 目录不存在: $TARGET${NC}"
    exit 1
fi

TARGET=$(cd "$TARGET" && pwd)

echo -e "${CYAN}🦸 正在为以下项目安装 Superpowers:${NC}"
echo -e "   $TARGET"
echo ""

# --- 创建 .cursor/rules/ 目录 ---
mkdir -p "$TARGET/.cursor/rules"

# --- 写入 superpowers.mdc 规则文件 ---
cat > "$TARGET/.cursor/rules/superpowers.mdc" << 'SUPERPOWERS_EOF'
---
description: Superpowers — 结构化工程工作流。开箱即用，自动检测项目类型和技术栈。
alwaysApply: true
---

# Superpowers — AI 编程工程化工作流

本项目已启用 Superpowers 方法论，核心理念：**Process over Prompt（流程大于提示词）**。

## 第零阶段：项目感知与自适配（每次会话启动时执行）

**在响应用户任何请求之前，你必须先完成对当前项目的感知：**

1. **项目类型检测** — 检查 `package.json`、`Cargo.toml`、`go.mod`、`requirements.txt`、`pyproject.toml`、`pom.xml`、`build.gradle*`、`CMakeLists.txt` 等
2. **技术栈识别** — 确定语言、框架、构建工具、包管理器
3. **工程工具验证** — 确认测试框架、lint 工具、格式化工具是否可用，验证项目能否正常构建
4. **目录结构理解** — 熟悉 src/、tests/、docs/ 等关键目录布局
5. **现有规则感知** — 读取项目中已有的 `.cursor/rules/` 其他规则文件，与 Superpowers 互补不冲突

完成后用一句话告知用户："Superpowers 已激活，已识别本项目为 [项目类型/技术栈]，[N] 项工程工具可用。"

## 指令优先级

1. **用户明确指令** 最高优先级
2. **Superpowers 工作流** 覆盖默认行为
3. **默认系统提示** 最低优先级

---

## 项目初始化工作流（仅在新项目或项目初始化请求时触发）

当检测到项目缺少关键工程化配置（无测试框架、无 lint、无构建脚本等）时，主动提供初始化方案：

### 按项目类型自动生成工程化配置

| 项目类型 | 包管理器 | 测试框架 | Lint | 构建工具 | CI/CD |
|---------|---------|---------|------|---------|-------|
| Node/TypeScript | npm/yarn/pnpm | Vitest / Jest | ESLint + Prettier | Vite / tsc | GitHub Actions |
| React | npm/yarn/pnpm | Vitest + Testing Library | ESLint + Prettier | Vite | GitHub Actions |
| Next.js | npm/yarn/pnpm | Vitest / Jest | ESLint + Prettier | next build | Vercel / GitHub Actions |
| Vue | npm/yarn/pnpm | Vitest | ESLint + Prettier | Vite | GitHub Actions |
| Python | pip/poetry/uv | pytest | ruff / flake8 | setuptools / poetry | GitHub Actions |
| Go | go mod | go test | golangci-lint | go build | GitHub Actions |
| Rust | cargo | cargo test | clippy + rustfmt | cargo build | GitHub Actions |
| Java/Gradle | gradle | JUnit 5 | checkstyle / spotless | gradle build | GitHub Actions |
| Tauri | npm + cargo | Vitest + cargo test | ESLint + clippy | tauri build | GitHub Actions |

**初始化清单（根据检测结果缺啥补啥）：**

- [ ] 包管理器与依赖锁定文件
- [ ] 测试框架及测试目录结构
- [ ] Lint 与格式化工具配置
- [ ] 构建脚本（dev/build/test/lint/deploy）
- [ ] 环境变量配置（.env.example）
- [ ] CI/CD 工作流（GitHub Actions / GitLab CI）
- [ ] Dockerfile / docker-compose（如适用）
- [ ] .gitignore 完整性检查

---

## 阶段 1: 头脑风暴（Brainstorming）— 先思考再动手

**触发条件：** 创建功能、构建组件、添加功能或修改行为的请求，在写代码之前。

**流程：**
1. 探索当前项目上下文（文件、文档、最近变更）
2. 评估范围：多子系统项目先拆解
3. 逐一询问澄清问题，每次一个问题，多选优先
4. 提出 2-3 种方案及优劣对比和推荐
5. 分部分展示设计方案，每部分需用户确认
6. 批准后写入 `docs/superpowers/specs/YYYY-MM-DD-<topic>-design.md`

**铁律：** 用户批准设计之前，绝对不要写任何代码。

---

## 阶段 2: 编写计划（Writing Plans）

**触发条件：** 设计批准后，编码之前。

**原则：**
- 假设执行者对该代码库零背景
- 每个步骤 2-5 分钟可完成，bite-sized
- 精确文件路径 + 完整代码 + 具体命令 + 预期输出
- 禁止 `TBD`、`TODO`、`稍后实现` 等占位符
- 遵循项目已有的代码风格和目录约定

**保存到：** `docs/superpowers/plans/YYYY-MM-DD-<feature-name>.md`

---

## 阶段 3: TDD 红-绿-重构

**触发条件：** 所有功能实现或 Bug 修复，写实现代码之前。

**铁律：**
```
没有先写一个失败的测试，就不能写生产代码。
先写了代码再补测试的 → 删除代码 → 重新开始。
```

**循环：**
1. **RED** — 写失败的测试，验证失败原因正确（功能缺失，非语法错误）
2. **GREEN** — 写最小代码让测试通过，不添加额外功能
3. **REFACTOR** — 清理代码，消除重复，保持测试绿色

| 借口 | 真相 |
|------|------|
| "太简单了不用测" | 简单代码也会出错，测试只要 30 秒 |
| "先写实现再补测试" | 后补的测试直接通过，什么都证明不了 |
| "删除 X 小时的工作太浪费" | 沉没成本谬误，不可信代码就是技术债 |

---

## 阶段 4: 子代理驱动开发（Subagent-Driven Development）

**触发条件：** 有实施计划且任务相对独立时。

**流程：**
1. 读取计划，提取全部任务到 TodoWrite
2. 每个任务用 Task 工具（`general_purpose_task`）调度独立子代理
3. 每任务两阶段审查：规格合规审查 → 代码质量审查
4. 持续执行，任务间不暂停询问用户
5. 全部完成后进行汇总审查
6. 使用 finishing 流程决定合并方式

**不要：** 在 main 上开发 · 跳过审查 · 并行调度实现子代理 · 忽略子代理提问

---

## 阶段 5: 系统化调试（Systematic Debugging）

**触发条件：** Bug / 测试失败 / 意外行为，修复之前。

**四阶段：**
1. **根因调查** — 复现问题、检查变更、多组件系统为每个边界添加诊断
2. **修复方案** — 先回答"哪里出错了"，再回答"怎么修"
3. **实施修复** — 先写测试复现 Bug，再做最小修复
4. **验证修复** — 确认修复有效且无回归

**铁律：** 没完成根因调查就提出修复方案 = 失败。修复症状 = 失败。

---

## 阶段 6: 代码审查（Code Review）

**触发：** 每任务完成、主要功能完成、合并前。

通过独立子代理审查，审查者不继承会话历史。

**等级：** Critical 立即修复 · Important 继续前修复 · Minor 记录后续处理

---

## 阶段 7: 完成分支（Finishing）

提供四个选项：合并回主分支 · 推送并创建 PR · 保持不动 · 丢弃（需输入 "discard" 确认）

---

## 常见借口速查

| 念头 | 真相 |
|------|------|
| "这只是一个简单的问题" | 问题就是任务，检查是否有相关流程 |
| "让我先探索一下代码库" | 流程会告诉你怎么探索，先检查 |
| "这不需要正规流程" | 如果流程存在，就用它 |
| "这个流程太重量级了" | 简单的事会变复杂，用它 |
| "我就先做这一件事" | 做任何事之前先检查 |
| "这感觉是高效的" | 无纪律的行动是浪费时间 |

---

## 适配说明（Trae IDE）

- 子代理 → 使用 Task 工具（`general_purpose_task`）
- 计划跟踪 → 使用 TodoWrite
- 项目分析 → 使用代码库探索工具（Glob、Grep、Read、LS）
- 代码审查 → 优先使用已有审查技能（TRAE-code-review）
- Git 工作树 → 如不可用，在当前分支工作（确保非 main）
- 测试执行 → 使用 RunCommand 调用项目测试工具
SUPERPOWERS_EOF

# --- 创建 docs/superpowers 目录结构 ---
mkdir -p "$TARGET/docs/superpowers/specs"
mkdir -p "$TARGET/docs/superpowers/plans"

# --- 添加到 .gitignore（如果存在） ---
if [ -f "$TARGET/.gitignore" ]; then
    if ! grep -q "docs/superpowers" "$TARGET/.gitignore" 2>/dev/null; then
        echo "" >> "$TARGET/.gitignore"
        echo "# Superpowers workflow artifacts (optional — remove if you want to track specs/plans)" >> "$TARGET/.gitignore"
        echo "# docs/superpowers/" >> "$TARGET/.gitignore"
    fi
fi

# --- 结果 ---
echo -e "${GREEN}✅ Superpowers 安装完成！${NC}"
echo ""
echo -e "   📄 规则文件: ${CYAN}$TARGET/.cursor/rules/superpowers.mdc${NC}"
echo -e "   📁 设计文档: ${CYAN}$TARGET/docs/superpowers/specs/${NC}"
echo -e "   📁 实施计划: ${CYAN}$TARGET/docs/superpowers/plans/${NC}"
echo ""
echo -e "${YELLOW}💡 下次打开此项目的 Trae IDE 时，Superpowers 将自动激活。${NC}"
echo -e "   Agent 会先感知项目类型和技术栈，然后遵循完整的工程工作流。"
