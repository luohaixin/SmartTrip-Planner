# SmartTrip Planner - 智游规划

<p align="center">
  <img src="public/tauri.svg" alt="SmartTrip Logo" width="120" />
</p>

<p align="center">
  <strong>AI 驱动的智能旅游规划系统</strong>
</p>

<p align="center">
  <a href="#功能特性">功能特性</a> •
  <a href="#技术架构">技术架构</a> •
  <a href="#快速开始">快速开始</a> •
  <a href="#项目结构">项目结构</a> •
  <a href="#开发指南">开发指南</a>
</p>

***

## 简介

SmartTrip Planner（智游规划）是一款基于 AI 大语言模型的智能旅游规划桌面应用。用户通过自然语言对话，即可快速生成个性化的旅行行程规划。应用支持行程管理、实时执行跟踪、地图导航等功能，覆盖从规划到出行的完整旅行场景。

### 核心亮点

- 🤖 **AI 智能规划** — 基于大语言模型，理解自然语言需求，自动生成详细行程
- 💬 **对话式交互** — 像与朋友聊天一样规划旅行，支持多轮对话优化
- 📱 **跨平台支持** — 基于 Tauri 2 构建，支持 Windows、macOS、Linux 及移动端（Android/iOS）
- 🗺️ **地图集成** — 集成高德地图，支持景点位置展示与导航
- 📊 **行程执行** — 旅行中实时跟踪任务完成进度，确保行程顺利执行
- 💾 **本地数据** — 使用 SQLite 本地存储，数据隐私有保障

***

## 功能特性

### 1. AI 对话规划

- 自然语言输入旅行需求（目的地、天数、预算、偏好等）
- AI 自动解析意图并生成结构化行程
- 支持多轮对话调整行程细节

### 2. 行程管理

- 查看所有历史行程列表
- 编辑行程基本信息（标题、日期、预算等）
- 查看行程详情（每日安排、景点、预算分配）
- 删除不需要的行程

### 3. 行程执行

- 启动行程进入执行模式
- 按天查看任务清单
- 勾选完成任务，自动计算完成进度
- 支持暂停、继续、重置行程

### 4. 用户偏好

- 设置旅行类型（休闲度假、文化探索、美食之旅等）
- 配置预算范围
- 选择交通方式偏好
- 设置同行人员类型
- 配置饮食禁忌
- 选择住宿偏好
- 设置行程节奏（轻松/适中/紧凑）

### 5. 系统设置

- 配置 LLM API（支持 OpenAI 兼容接口，如 Kimi、DeepSeek 等）
- 设置 API Key、Base URL、模型名称
- 地图服务配置

***

## 技术架构

### 技术栈

| 层级        | 技术                        | 说明                    |
| --------- | ------------------------- | --------------------- |
| **前端框架**  | React 19 + TypeScript     | UI 渲染与组件化开发           |
| **构建工具**  | Vite 7                    | 快速开发与生产构建             |
| **样式方案**  | Tailwind CSS 4            | 原子化 CSS，响应式设计         |
| **桌面框架**  | Tauri 2                   | 跨平台原生应用框架             |
| **后端语言**  | Rust                      | 原生能力提供（HTTP、数据库、文件系统） |
| **状态管理**  | Zustand                   | 轻量级全局状态管理             |
| **路由**    | React Router 7            | 单页应用路由                |
| **数据库**   | SQLite (Tauri SQL Plugin) | 本地数据持久化               |
| **UI 组件** | Radix UI + 自定义组件          | 无障碍基础组件               |
| **图标**    | Lucide React              | 现代化图标库                |

### 架构图

```
┌─────────────────────────────────────────┐
│              用户界面层 (React)            │
│  ┌─────────┐ ┌─────────┐ ┌───────────┐ │
│  │  Chat   │ │Itinerary│ │ Execution │ │
│  │  Page   │ │  Pages  │ │   Page    │ │
│  └────┬────┘ └────┬────┘ └─────┬─────┘ │
│       └─────────────┴────────────┘      │
│              Zustand Store              │
├─────────────────────────────────────────┤
│            业务服务层 (Services)          │
│  ┌─────────┐ ┌─────────┐ ┌───────────┐ │
│  │ AIAgent │ │ Intent  │ │ Itinerary │ │
│  │(ReAct)  │ │ Parser  │ │ Generator │ │
│  └────┬────┘ └────┬────┘ └─────┬─────┘ │
│       └─────────────┴────────────┘      │
│              LLM Service                │
├─────────────────────────────────────────┤
│            数据访问层 (Data)              │
│  ┌─────────┐ ┌─────────┐ ┌───────────┐ │
│  │ SQLite  │ │ Tauri   │ │   POI/    │ │
│  │ (Local) │ │  Store  │ │  Weather  │ │
│  └─────────┘ └─────────┘ └───────────┘ │
├─────────────────────────────────────────┤
│           原生能力层 (Tauri/Rust)         │
│  ┌─────────┐ ┌─────────┐ ┌───────────┐ │
│  │  HTTP   │ │   FS    │ │  Window   │ │
│  │ Request │ │ Access  │ │  Manage   │ │
│  └─────────┘ └─────────┘ └───────────┘ │
└─────────────────────────────────────────┘
```

***

## 快速开始

### 环境要求

- **Node.js** >= 18
- **Rust** >= 1.70
- **npm** 或 **pnpm**

### 安装依赖

```bash
# 克隆项目
git clone <repository-url>
cd SmartTrip-Planner

# 安装前端依赖
npm install

# 安装 Tauri CLI
npm install -g @tauri-apps/cli

# 安装 Rust 依赖（自动）
cd src-tauri
cargo build
cd ..
```

### 开发模式

```bash
# 启动桌面端开发服务器
npm run tauri dev

# 启动 Android 开发（需配置 Android SDK）
npm run tauri:android:dev

# 启动 iOS 开发（仅 macOS）
npm run tauri:ios:dev
```

### 构建发布

```bash
# 构建桌面端
npm run tauri build

# 构建 Android APK
npm run tauri:android:build

# 构建 iOS（仅 macOS）
npm run tauri:ios:build
```

***

## 移动端安装

### 环境要求

#### Android 开发环境

| 工具 | 说明 | 安装指引 |
|------|------|---------|
| **Android Studio** | Android 开发 IDE，提供 SDK 和模拟器 | [developer.android.com/studio](https://developer.android.com/studio) |
| **JDK 17+** | Java 开发工具包 | 通过 Android Studio 内置或 [Adoptium](https://adoptium.net/) 安装 |
| **Android SDK** | Android 平台工具 | Android Studio 中通过 SDK Manager 安装（API 34+） |
| **Android NDK** | 原生开发工具包（Rust 编译需要） | Android Studio → SDK Manager → SDK Tools → NDK |
| **Rust 目标** | Android 交叉编译目标 | 详见下方命令 |
| **环境变量** | `ANDROID_HOME` 配置 | 详见下方说明 |

#### iOS 开发环境（仅 macOS）

| 工具 | 说明 | 安装指引 |
|------|------|---------|
| **Xcode** | iOS 开发 IDE | Mac App Store 搜索 Xcode 安装 |
| **Xcode Command Line Tools** | 命令行工具 | `xcode-select --install` |
| **CocoaPods** | iOS 依赖管理 | `sudo gem install cocoapods` |
| **Rust 目标** | iOS 交叉编译目标 | 详见下方命令 |

### 环境配置

#### 配置 Android 环境变量

在 `~/.zshrc` 或 `~/.bash_profile` 中添加：

```bash
# Android SDK 路径（根据实际安装路径调整）
export ANDROID_HOME=$HOME/Library/Android/sdk
export PATH=$PATH:$ANDROID_HOME/emulator
export PATH=$PATH:$ANDROID_HOME/platform-tools
export PATH=$PATH:$ANDROID_HOME/cmdline-tools/latest/bin

# Android NDK 路径（根据实际 NDK 版本调整）
export NDK_HOME=$ANDROID_HOME/ndk/29.0.13846066
```

配置后刷新环境变量：

```bash
source ~/.zshrc
```

验证配置是否生效：

```bash
echo $ANDROID_HOME
adb --version    # 应显示 adb 版本信息
```

#### 安装 Rust 交叉编译目标

```bash
# Android 目标（真机架构）
rustup target add aarch64-linux-android armv7-linux-androideabi

# Android 目标（模拟器架构，可选）
rustup target add x86_64-linux-android i686-linux-android

# iOS 目标（仅 macOS，真机架构）
rustup target add aarch64-apple-ios

# iOS 目标（模拟器架构，可选）
rustup target add aarch64-apple-ios-sim x86_64-apple-ios
```

安装 Tauri CLI（如未安装）：

```bash
# 方式一：通过 npm 安装（推荐）
npm install -g @tauri-apps/cli

# 方式二：通过 cargo 安装
cargo install tauri-cli
```

---

### 安装到 Android 手机

#### 方式一：一键构建脚本（推荐）

```bash
# 进入项目目录
cd SmartTrip-Planner

# 构建 Android APK
bash scripts/build-mobile.sh android
```

构建完成后，APK 文件位于：
```
src-tauri/gen/android/app/build/outputs/apk/universal/release/
```

找到 `app-universal-release.apk` 或类似命名的文件，通过以下方式安装到手机：

1. **通过 USB 安装**（需开启开发者选项和 USB 调试）：
   ```bash
   # 连接手机后确认设备已识别
   adb devices
   
   # 安装 APK
   adb install src-tauri/gen/android/app/build/outputs/apk/universal/release/app-universal-release.apk
   ```

2. **通过文件传输安装**：
   - 将 APK 文件复制到手机
   - 在手机上打开文件管理器，点击 APK 文件安装
   - 注意：需在手机设置中开启"允许安装未知来源应用"

#### 方式二：Tauri CLI 直接构建

```bash
# 构建 Android APK
cd SmartTrip-Planner
cargo tauri android build --apk
```

#### 方式三：Android Studio 开发运行

```bash
# 使用辅助脚本自动配置并打开 Android Studio
bash scripts/build-android-studio.sh
```

或者手动操作：

```bash
# 1. 构建前端
npm run build

# 2. 初始化 Android 项目（首次需要）
cargo tauri android init

# 3. 打开 Android Studio
open src-tauri/gen/android
```

在 Android Studio 中：

1. 等待 Gradle 同步完成（首次需下载依赖，耗时较长）
2. 连接手机（开启 USB 调试）或启动模拟器
3. 点击 Run 按钮（绿色三角形 ▶）或按 `Ctrl+R`（macOS: `^R`）运行

---

### 安装到 iOS 设备（仅 macOS）

#### 方式一：Tauri CLI 构建

```bash
# 构建 iOS 应用
cd SmartTrip-Planner
cargo tauri ios build
```

构建完成后，通过 Xcode 安装到真机：

```bash
# 打开 Xcode 项目
open src-tauri/gen/ios/App.xcodeproj
```

在 Xcode 中：

1. **配置开发者账号**：在 Xcode → Settings → Accounts 中添加 Apple ID
2. **选择目标设备**：在顶部工具栏选择连接的 iPhone 设备
3. **配置签名**（Signing & Capabilities）：
   - 确保 Team 已选择你的开发者账号
   - Bundle Identifier 使用默认的 `com.smarttrip.planner`
4. **点击 Run 按钮**（▶）或按 `Cmd+R` 安装并运行

> **注意**：首次运行到真机需在 iPhone 上信任开发者证书：设置 → 通用 → VPN 与设备管理 → 点击开发者应用 → 信任

#### 方式二：开发模式直接运行

```bash
# 启动 iOS 开发模式（自动在 Xcode 中打开）
npm run tauri:ios:dev
```

---

### 常见问题

#### Android 构建失败

**Q: `Android SDK not found` 错误**

```bash
# 检查环境变量
echo $ANDROID_HOME

# 如果为空，手动设置
export ANDROID_HOME=$HOME/Library/Android/sdk
# 然后将此行添加到 ~/.zshrc
```

**Q: `Android NDK not found` 错误**

1. 打开 Android Studio
2. 进入 SDK Manager → SDK Tools 选项卡
3. 勾选 NDK 并安装（推荐版本 29.0.x）
4. 确认 NDK 路径：`$ANDROID_HOME/ndk/` 目录下应有对应版本文件夹

**Q: `Rust target not found` 错误**

```bash
# 添加缺少的 Android 目标
rustup target add aarch64-linux-android armv7-linux-androideabi
```

**Q: Gradle 构建内存不足**

在 `src-tauri/gen/android/gradle.properties` 中调整 JVM 参数：
```properties
org.gradle.jvmargs=-Xmx4g -XX:MaxMetaspaceSize=512m
```

#### iOS 构建失败

**Q: `Xcode not found` 错误**

```bash
# 安装 Xcode Command Line Tools
xcode-select --install

# 确认 Xcode 路径
sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
```

**Q: 签名错误**

在 Xcode 中：
1. 打开 `src-tauri/gen/ios/App.xcodeproj`
2. 选择项目 → Signing & Capabilities
3. 勾选 Automatically manage signing
4. 选择有效的 Apple Developer Team

**Q: CocoaPods 依赖安装失败**

```bash
# 更新 CocoaPods
sudo gem update cocoapods

# 清理 Pod 缓存
cd src-tauri/gen/ios
pod deintegrate
pod install --repo-update
```

#### 手机连接问题

**Q: `adb: device unauthorized`**

1. 断开手机 USB 连接
2. 重新连接，在手机上确认"允许 USB 调试？"
3. 勾选"始终允许此计算机"
4. 点击"确定"

**Q: 手机无法识别**

```bash
# 检查设备是否连接
adb devices

# 如果列表为空，尝试：
# 1. 更换 USB 数据线（优先使用原装线）
# 2. 切换 USB 模式为"文件传输"
# 3. 重启 adb 服务
adb kill-server
adb start-server
```

***

## 项目结构

```
SmartTrip-Planner/
├── src/                          # 前端源代码
│   ├── main.tsx                  # 应用入口
│   ├── App.tsx                   # 根组件（路由配置）
│   ├── pages/                    # 页面组件
│   │   ├── HomePage.tsx          # 首页
│   │   ├── ChatPage.tsx          # AI 对话页
│   │   ├── ItinerariesPage.tsx   # 行程列表
│   │   ├── ItineraryDetailPage.tsx # 行程详情
│   │   ├── TripExecutionPage.tsx # 行程执行
│   │   ├── MapPage.tsx           # 地图页
│   │   ├── PreferencesPage.tsx   # 偏好设置
│   │   └── SettingsPage.tsx      # 系统设置
│   ├── components/               # 可复用组件
│   │   ├── layout/               # 布局组件
│   │   │   ├── MainLayout.tsx    # 主布局
│   │   │   ├── Sidebar.tsx       # 侧边栏
│   │   │   └── MobileNav.tsx     # 移动端导航
│   │   └── ui/                   # 基础 UI 组件
│   ├── services/                 # 业务服务层
│   │   ├── agent.ts              # AI Agent 控制器
│   │   ├── chatService.ts        # 聊天服务
│   │   ├── intentParser.ts       # 意图解析器
│   │   ├── itineraryGenerator.ts # 行程生成器
│   │   ├── llm.ts                # LLM 服务封装
│   │   ├── prompts.ts            # AI Prompt 模板
│   │   ├── mapService.ts         # 地图服务
│   │   ├── weatherService.ts     # 天气服务
│   │   ├── poiService.ts         # POI 服务
│   │   └── imageService.ts       # 图片服务
│   ├── hooks/                    # 自定义 React Hooks
│   ├── lib/                      # 工具库
│   │   ├── db.ts                 # 数据库初始化
│   │   ├── db-services.ts        # 数据库服务
│   │   ├── utils.ts              # 通用工具
│   │   └── mobile.ts             # 移动端优化
│   ├── stores/                   # 状态管理
│   │   └── appStore.ts           # Zustand 全局状态
│   ├── types/                    # TypeScript 类型
│   └── styles/                   # 样式文件
├── src-tauri/                    # Tauri 后端（Rust）
│   ├── src/
│   │   ├── main.rs               # 程序入口
│   │   └── lib.rs                # 核心库（LLM 命令）
│   ├── Cargo.toml                # Rust 依赖
│   └── tauri.conf.json           # Tauri 配置
├── index.html                    # HTML 入口
├── package.json                  # Node.js 依赖
├── vite.config.ts                # Vite 配置
└── README.md                     # 项目文档
```

***

## 开发指南

### AI Agent 工作流

应用核心采用 **ReAct（Reasoning + Acting）** 模式：

1. **意图解析（Reasoning）**
   - 用户输入 → IntentParser 解析意图类型和参数
   - 支持 `create_itinerary`、`optimize_itinerary`、`query_info`、`chat` 四种意图
2. **动作执行（Acting）**
   - `create_itinerary` → ItineraryGenerator 生成行程
   - `optimize_itinerary` → 优化现有行程
   - `query_info` / `chat` → ChatService 进行对话回复

### 数据模型

| 表名                 | 说明        |
| ------------------ | --------- |
| `preferences`      | 应用配置（键值对） |
| `user_preferences` | 用户旅行偏好    |
| `itineraries`      | 行程主表      |
| `itinerary_days`   | 行程天数      |
| `activities`       | 活动明细      |
| `chat_history`     | 对话历史      |
| `poi_cache`        | POI 缓存    |
| `trip_progress`    | 行程执行进度    |
| `node_completions` | 节点完成状态    |

### 错误处理与降级策略

项目实现了多层错误处理机制：

1. **数据库初始化失败** — 不阻塞应用，继续运行（降级为无持久化模式）
2. **LLM API 调用失败** — 自动降级到 fetch 直接调用
3. **地图服务不可用** — 使用内置 Mock 数据
4. **图片加载失败** — 使用 fallback 图片

***

## 配置说明

### LLM API 配置

应用支持任何 OpenAI 兼容的 API 接口：

| 服务商         | Base URL                   | 模型示例             |
| ----------- | -------------------------- | ---------------- |
| DeepSeek    | `https://api.deepseek.com` | `deepseek-v4-flash` |
| Moonshot AI | `https://api.moonshot.cn`  | `moonshot-v1-8k` |
| OpenAI      | `https://api.openai.com`   | `gpt-4`          |
| 自定义         | 你的 API 地址                  | 你的模型名称           |

配置路径：设置页 → LLM 配置

### 地图服务配置

应用使用高德地图 API，需在设置页配置高德 Key。

***

## 脚本说明

| 脚本                            | 说明                       |
| ----------------------------- | ------------------------ |
| `npm run dev`                 | 启动 Vite 开发服务器            |
| `npm run build`               | 构建前端生产包                  |
| `npm run tauri dev`           | 启动 Tauri 桌面开发模式          |
| `npm run tauri:android:dev`   | 启动 Android 开发模式          |
| `npm run tauri:android:build` | 构建 Android APK           |
| `npm run tauri:ios:dev`       | 启动 iOS 开发模式（macOS  only） |
| `npm run tauri:ios:build`     | 构建 iOS 应用（macOS only）    |
| `npm run lint`                | TypeScript 类型检查          |

***

## 技术细节

### 前端

- **React 19** — 最新版本，支持并发特性
- **TypeScript** — 全类型安全
- **Tailwind CSS 4** — 原子化样式，支持暗色模式
- **Zustand** — 轻量状态管理，支持持久化
- **React Router 7** — 声明式路由

### 后端（Rust）

- **Tauri 2** — 跨平台应用框架
- **reqwest** — HTTP 客户端（调用 LLM API）
- **tauri-plugin-sql** — SQLite 数据库支持
- **tauri-plugin-store** — 键值存储
- **tauri-plugin-http** — HTTP 请求权限

### 移动端适配

- 响应式布局（375px \~ 无限宽）
- 移动端底部 Tab 导航
- 触摸优化
- 安全区域适配（iOS 刘海屏）
- 字体大小固定 16px 防止 iOS 缩放

***

## 贡献指南

欢迎提交 Issue 和 Pull Request！

1. Fork 本仓库
2. 创建功能分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送分支 (`git push origin feature/AmazingFeature`)
5. 创建 Pull Request

***

## 许可证

[MIT](LICENSE)

***

## 致谢

- [Tauri](https://tauri.app/) — 跨平台应用框架
- [React](https://react.dev/) — 前端框架
- [Tailwind CSS](https://tailwindcss.com/) — 样式框架
- [Vite](https://vitejs.dev/) — 构建工具
- [Lucide](https://lucide.dev/) — 图标库
