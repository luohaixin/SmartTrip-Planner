export type ServiceErrorKind =
  | "missing_key"
  | "invalid_key"
  | "platform_mismatch"
  | "quota_exceeded"
  | "network"
  | "no_results"
  | "unknown";

export interface ServiceErrorInfo {
  kind: ServiceErrorKind;
  message: string;
  raw: string;
}

function stringifyError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === "string") {
    return error;
  }

  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

export function classifyServiceError(error: unknown): ServiceErrorInfo {
  const raw = stringifyError(error);
  const normalized = raw.toLowerCase();

  if (
    normalized.includes("not configured") ||
    normalized.includes("not found") ||
    normalized.includes("未配置") ||
    normalized.includes("缺少") ||
    normalized.includes("api key required")
  ) {
    return { kind: "missing_key", message: "未配置 API Key，请先在偏好设置中填写。", raw };
  }

  if (
    raw.includes("USERKEY_PLAT_NOMATCH") ||
    raw.includes("infocode=10009") ||
    raw.includes("infocode:10009")
  ) {
    return {
      kind: "platform_mismatch",
      message: "高德地图 Key 平台类型不匹配，请使用“Web服务”类型的 Key。",
      raw,
    };
  }

  if (
    raw.includes("INVALID_USER_KEY") ||
    raw.includes("INVALID_USER_SCODE") ||
    raw.includes("Invalid Authentication") ||
    raw.includes("invalid_authentication") ||
    raw.includes("infocode=10001") ||
    raw.includes("infocode:10001") ||
    normalized.includes("unauthorized") ||
    normalized.includes("401")
  ) {
    return { kind: "invalid_key", message: "API Key 无效或未授权，请检查是否复制完整。", raw };
  }

  if (
    raw.includes("DAILY_QUERY_OVER_LIMIT") ||
    raw.includes("CUQPS_HAS_EXCEEDED_THE_LIMIT") ||
    raw.includes("infocode=10003") ||
    raw.includes("infocode:10003") ||
    normalized.includes("quota") ||
    normalized.includes("rate limit") ||
    normalized.includes("insufficient") ||
    normalized.includes("余额不足") ||
    normalized.includes("额度")
  ) {
    return { kind: "quota_exceeded", message: "接口额度不足或访问过于频繁，请稍后再试。", raw };
  }

  if (
    normalized.includes("network") ||
    normalized.includes("failed to fetch") ||
    normalized.includes("timeout") ||
    normalized.includes("aborterror") ||
    normalized.includes("connection")
  ) {
    return { kind: "network", message: "网络连接失败，请检查网络后重试。", raw };
  }

  if (
    raw.includes("NO_DATA") ||
    raw.includes("ZERO_RESULTS") ||
    normalized.includes("no result") ||
    normalized.includes("empty") ||
    normalized.includes("没有结果") ||
    normalized.includes("暂无结果")
  ) {
    return { kind: "no_results", message: "没有找到匹配结果，可以换个关键词再试。", raw };
  }

  return { kind: "unknown", message: "服务请求失败，请稍后重试。", raw };
}

export function formatServiceError(serviceName: string, error: unknown): string {
  const info = classifyServiceError(error);
  return `${serviceName}：${info.message}`;
}
