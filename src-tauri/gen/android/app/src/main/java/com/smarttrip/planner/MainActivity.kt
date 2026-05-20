package com.smarttrip.planner

import android.os.Bundle
import android.webkit.WebView
import android.util.Log

class MainActivity : TauriActivity() {

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    Log.d("SmartTrip", "MainActivity onCreate - Using Tauri WebView")
  }

  override fun onWebViewCreate(webView: WebView) {
    Log.d("SmartTrip", "onWebViewCreate called - Tauri WebView created")
    
    // 启用 WebView 调试（仅用于开发）
    WebView.setWebContentsDebuggingEnabled(true)
    
    super.onWebViewCreate(webView)
  }
}
