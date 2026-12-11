interface DailyWorkKvNamespace {
  get<T>(key: string, options: { type: "json"; cacheTtl?: number }): Promise<T | null>;
  get(key: string, options: { type: "text"; cacheTtl?: number }): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

interface CloudflareEnv {
  DAILY_WORK_CACHE: DailyWorkKvNamespace;
  CF_VERSION_METADATA: {
    id: string;
    tag: string;
    timestamp: string;
  };
}
