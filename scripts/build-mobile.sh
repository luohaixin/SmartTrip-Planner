#!/bin/bash

# SmartTrip 移动端构建脚本
# 用于构建 Android 和 iOS 应用

set -e

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}  SmartTrip 移动端构建脚本${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# 检查参数
if [ $# -eq 0 ]; then
    echo -e "${YELLOW}用法: $0 [android|ios|all]${NC}"
    echo ""
    echo "选项:"
    echo "  android   构建 Android APK"
    echo "  ios       构建 iOS 应用（需要 macOS 和 Xcode）"
    echo "  all       构建所有平台"
    echo ""
    exit 1
fi

PLATFORM=$1

# 前置检查
echo -e "${BLUE}[1/5] 检查前置条件...${NC}"

# 检查 Node.js
if ! command -v node &> /dev/null; then
    echo -e "${RED}错误: Node.js 未安装${NC}"
    exit 1
fi

# 检查 Rust
if ! command -v rustc &> /dev/null; then
    echo -e "${RED}错误: Rust 未安装${NC}"
    exit 1
fi

# 检查 Tauri CLI
if ! command -v tauri &> /dev/null; then
    echo -e "${YELLOW}警告: Tauri CLI 未安装，尝试安装...${NC}"
    cargo install tauri-cli
fi

echo -e "${GREEN}✓ 前置检查通过${NC}"
echo ""

# 安装依赖
echo -e "${BLUE}[2/5] 安装依赖...${NC}"
npm install
echo -e "${GREEN}✓ 依赖安装完成${NC}"
echo ""

# 构建前端
echo -e "${BLUE}[3/5] 构建前端...${NC}"
npm run build
echo -e "${GREEN}✓ 前端构建完成${NC}"
echo ""

# Android 构建
build_android() {
    echo -e "${BLUE}[4/5] 构建 Android APK...${NC}"
    
    # 检查 Android SDK
    if [ -z "$ANDROID_HOME" ] && [ -z "$ANDROID_SDK_ROOT" ]; then
        echo -e "${YELLOW}警告: Android SDK 环境变量未设置${NC}"
        echo "请确保已安装 Android Studio 并配置 ANDROID_HOME 环境变量"
    fi
    
    # 添加 Android 目标（仅真机架构）
    rustup target add aarch64-linux-android armv7-linux-androideabi
    
    # 构建 APK
    echo -e "${YELLOW}正在构建 Android APK...${NC}"
    cargo tauri android build --apk
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✓ Android APK 构建成功${NC}"
        echo -e "${BLUE}APK 位置: src-tauri/gen/android/app/build/outputs/apk/${NC}"
    else
        echo -e "${RED}✗ Android 构建失败${NC}"
        return 1
    fi
}

# iOS 构建
build_ios() {
    echo -e "${BLUE}[4/5] 构建 iOS 应用...${NC}"
    
    # 检查是否在 macOS 上运行
    if [[ "$OSTYPE" != "darwin"* ]]; then
        echo -e "${RED}错误: iOS 构建只能在 macOS 上进行${NC}"
        return 1
    fi
    
    # 检查 Xcode
    if ! command -v xcodebuild &> /dev/null; then
        echo -e "${RED}错误: Xcode 未安装${NC}"
        return 1
    fi
    
    # 添加 iOS 目标（仅真机）
    rustup target add aarch64-apple-ios
    
    # 构建 iOS
    echo -e "${YELLOW}正在构建 iOS 应用...${NC}"
    cargo tauri ios build
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✓ iOS 构建成功${NC}"
    else
        echo -e "${RED}✗ iOS 构建失败${NC}"
        return 1
    fi
}

# 根据参数构建
if [ "$PLATFORM" == "android" ]; then
    build_android
elif [ "$PLATFORM" == "ios" ]; then
    build_ios
elif [ "$PLATFORM" == "all" ]; then
    build_android
    echo ""
    build_ios
else
    echo -e "${RED}错误: 未知的平台 '$PLATFORM'${NC}"
    echo "请使用: android, ios, 或 all"
    exit 1
fi

echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}  构建完成！${NC}"
echo -e "${GREEN}========================================${NC}"
