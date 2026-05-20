#!/bin/bash

# 使用 Android Studio 构建 Android 应用的脚本

set -e

echo "========================================"
echo "  SmartTrip Android Studio 构建脚本"
echo "========================================"
echo ""

# 设置 Android NDK 环境变量
export ANDROID_HOME=$HOME/Library/Android/sdk
export NDK_HOME=$ANDROID_HOME/ndk/29.0.13846066

# 设置 Rust 链接器
export CARGO_TARGET_X86_64_LINUX_ANDROID_LINKER=$NDK_HOME/toolchains/llvm/prebuilt/darwin-x86_64/bin/x86_64-linux-android24-clang
export CC_x86_64_linux_android=$NDK_HOME/toolchains/llvm/prebuilt/darwin-x86_64/bin/x86_64-linux-android24-clang

cd "/Users/xingxingbei/Documents/Intelligent tourism/SmartTrip-Planner"

# 1. 先构建 Rust 库
echo "[1/3] 构建 Rust 库..."
echo "这通常需要 30-60 秒..."

# 只编译 Rust 代码，不运行 Gradle
cd src-tauri

# 检查是否已经编译过
if [ -f "target/x86_64-linux-android/debug/libtauri_appy_lib.so" ]; then
    echo "检测到已编译的 Rust 库，跳过编译..."
else
    cargo build --target x86_64-linux-android --lib 2>&1 | tee /tmp/rust-build.log
    
    if grep -q "Finished" /tmp/rust-build.log; then
        echo ""
        echo "✓ Rust 库构建完成"
    else
        echo "✗ Rust 构建失败，请检查错误"
        exit 1
    fi
fi

cd ..

# 2. 将 Rust 库复制到 jniLibs
echo ""
echo "[2/3] 准备 Android 项目..."

JNI_DIR="src-tauri/gen/android/app/src/main/jniLibs/x86_64"
mkdir -p "$JNI_DIR"

if [ -f "src-tauri/target/x86_64-linux-android/debug/libtauri_appy_lib.so" ]; then
    cp "src-tauri/target/x86_64-linux-android/debug/libtauri_appy_lib.so" "$JNI_DIR/"
    echo "✓ Rust 库已复制到 jniLibs"
else
    echo "✗ 找不到 Rust 库文件"
    exit 1
fi

# 3. 打开 Android Studio
echo ""
echo "[3/3] 打开 Android Studio..."
echo ""

echo "========================================"
echo "  正在打开 Android Studio..."
echo "========================================"
echo ""
echo "后续步骤："
echo "1. 等待 Android Studio 完成 Gradle 同步"
echo "2. 连接你的 Android 设备或启动模拟器"
echo "3. 点击 Run 按钮（绿色三角形 或按 Shift+F10）运行应用"
echo ""
echo "注意：首次在 Android Studio 中构建可能需要下载 Gradle 依赖，"
echo "      但由于 Android Studio 已缓存大部分组件，会比命令行快很多。"
echo ""

open -a "Android Studio" "src-tauri/gen/android"
