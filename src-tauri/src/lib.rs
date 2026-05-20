use serde::{Deserialize, Serialize};
use tauri::Manager;
use tauri_plugin_sql::Builder as SqlBuilder;

#[derive(Debug, Serialize, Deserialize)]
struct ChatMessage {
    role: String,
    content: String,
}

#[derive(Debug, Serialize, Deserialize)]
struct LLMRequest {
    model: String,
    messages: Vec<ChatMessage>,
    temperature: f32,
    #[serde(default = "default_max_tokens")]
    max_tokens: u32,
}

fn default_max_tokens() -> u32 {
    8192
}

#[derive(Debug, Serialize)]
struct LLMResponse {
    content: String,
}

#[tauri::command]
async fn llm_chat(
    base_url: String,
    api_key: String,
    request: LLMRequest,
) -> Result<LLMResponse, String> {
    let client = reqwest::Client::new();
    
    let response = client
        .post(format!("{}/v1/chat/completions", base_url))
        .header("Content-Type", "application/json")
        .header("Authorization", format!("Bearer {}", api_key))
        .json(&request)
        .send()
        .await
        .map_err(|e| format!("请求失败: {}", e))?;

    if !response.status().is_success() {
        let status = response.status();
        let error_text = response.text().await.unwrap_or_default();
        return Err(format!("API 错误 {}: {}", status, error_text));
    }

    let json: serde_json::Value = response
        .json()
        .await
        .map_err(|e| format!("解析响应失败: {}", e))?;

    let content = json["choices"][0]["message"]["content"]
        .as_str()
        .unwrap_or("")
        .to_string();

    Ok(LLMResponse { content })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_http::init())
        .plugin(SqlBuilder::default().build())
        .plugin(tauri_plugin_store::Builder::new().build())
        .invoke_handler(tauri::generate_handler![llm_chat])
        .setup(|app| {
            // 在移动端创建 WebView
            #[cfg(mobile)]
            {
                use tauri::WebviewUrl;
                
                // 获取主窗口
                if let Some(window) = app.get_webview_window("main") {
                    // 窗口已存在，不需要创建
                } else {
                    // 创建主窗口和 WebView
                    let _webview = tauri::WebviewWindowBuilder::new(
                        app,
                        "main",
                        WebviewUrl::App("index.html".into())
                    )
                    .title("SmartTrip")
                    .build()?;
                }
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
