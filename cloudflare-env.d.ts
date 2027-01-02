interface DailyWorkKvNamespace {
  get<T>(key: string, options: { type: "json"; cacheTtl?: number }): Promise<T | null>;
  get(key: string, options: { type: "text"; cacheTtl?: number }): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

interface DailyWorkD1Result<T> {
  success: boolean;
  results: T[];
}

interface DailyWorkD1PreparedStatement {
  bind(...values: unknown[]): DailyWorkD1PreparedStatement;
  all<T>(): Promise<DailyWorkD1Result<T>>;
  first<T>(columnName?: string): Promise<T | null>;
  run(): Promise<DailyWorkD1Result<never>>;
}

interface DailyWorkD1Database {
  prepare(query: string): DailyWorkD1PreparedStatement;
  batch<TFirst, TSecond>(
    statements: [DailyWorkD1PreparedStatement, DailyWorkD1PreparedStatement],
  ): Promise<[DailyWorkD1Result<TFirst>, DailyWorkD1Result<TSecond>]>;
}

interface DailyWorkR2Object {
  body: ReadableStream<Uint8Array>;
  httpMetadata?: { contentType?: string };
}

interface DailyWorkR2Bucket {
  get(key: string): Promise<DailyWorkR2Object | null>;
  put(
    key: string,
    value: Uint8Array,
    options?: { httpMetadata?: { contentType?: string } },
  ): Promise<unknown>;
  delete(key: string): Promise<void>;
}

interface CloudflareEnv {
  DATABASE_URL: string;
  DAILY_WORK_CACHE: DailyWorkKvNamespace;
  CUSTOM_SCHEDULES_DB?: DailyWorkD1Database;
  SPENDING_RECEIPTS?: DailyWorkR2Bucket;
  CF_VERSION_METADATA: {
    id: string;
    tag: string;
    timestamp: string;
  };
}
