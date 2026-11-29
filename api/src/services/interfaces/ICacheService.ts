export interface ICacheService {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSeconds?: number): Promise<void>;
  delete(key: string): Promise<void>;
  /** Deletes every key matching a glob pattern such as `networth:*`. */
  clear(pattern: string): Promise<void>;
  healthCheck(): Promise<boolean>;
}
