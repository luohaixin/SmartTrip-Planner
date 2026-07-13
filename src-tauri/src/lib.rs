use serde::{Deserialize, Serialize};
#[cfg(mobile)]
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

#[derive(Debug, Serialize)]
struct OutgoingLLMRequest {
    model: String,
    messages: Vec<ChatMessage>,
    temperature: f32,
    max_tokens: u32,
}

fn default_max_tokens() -> u32 {
    8192
}

#[derive(Debug, Serialize)]
struct LLMResponse {
    content: String,
}

fn normalize_base_url(base_url: &str) -> String {
    let trimmed = base_url.trim().trim_end_matches('/');
    trimmed.strip_suffix("/v1").unwrap_or(trimmed).to_string()
}

fn normalize_api_key(api_key: &str) -> String {
    let trimmed = api_key.trim();
    trimmed
        .strip_prefix("Bearer ")
        .or_else(|| trimmed.strip_prefix("bearer "))
        .unwrap_or(trimmed)
        .trim()
        .to_string()
}

fn normalize_model_name(model: &str) -> String {
    let trimmed = model.trim();
    if trimmed.to_ascii_lowercase().starts_with("deepseek-") {
        trimmed.to_ascii_lowercase()
    } else {
        trimmed.to_string()
    }
}

#[tauri::command]
async fn llm_chat(
    base_url: String,
    api_key: String,
    request: LLMRequest,
) -> Result<LLMResponse, String> {
    let client = reqwest::Client::new();
    let normalized_base_url = normalize_base_url(&base_url);
    let normalized_api_key = normalize_api_key(&api_key);
    let outgoing_request = OutgoingLLMRequest {
        model: normalize_model_name(&request.model),
        messages: request.messages,
        temperature: request.temperature,
        max_tokens: request.max_tokens,
    };
    
    let response = client
        .post(format!("{}/v1/chat/completions", normalized_base_url))
        .header("Content-Type", "application/json")
        .header("Authorization", format!("Bearer {}", normalized_api_key))
        .json(&outgoing_request)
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
        .setup(|_app| {
            // 在移动端创建 WebView
            #[cfg(mobile)]
            {
                use tauri::WebviewUrl;
                let app = _app;
                
                // 获取主窗口
                if app.get_webview_window("main").is_some() {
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
