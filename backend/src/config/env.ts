export interface AuthUser {
  id: string;
  username: string;
}

export interface Bindings {
  NODE_ENV?: string;
  DATABASE_URL?: string;
  DIRECT_URL?: string;
  JWT_SECRET?: string;
  ADMIN_TOKEN?: string;
  CORS_ORIGIN?: string;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_KEY?: string;
  SUPABASE_BUCKET?: string;
}

export interface AppConfig {
  NODE_ENV: string;
  DATABASE_URL: string;
  JWT_SECRET: string;
  ADMIN_TOKEN: string;
  CORS_ORIGINS: string[];
  SUPABASE_URL: string;
  SUPABASE_SERVICE_KEY: string;
  SUPABASE_BUCKET: string;
}

let cached: AppConfig | undefined;

/** Wajib dipanggil sekali per request sebelum service apa pun berjalan. */
export function initEnv(bindings: Bindings): AppConfig {
  cached = {
    NODE_ENV: bindings.NODE_ENV ?? 'development',
    DATABASE_URL: bindings.DATABASE_URL ?? '',
    JWT_SECRET: bindings.JWT_SECRET ?? 'dev-insecure-secret',
    ADMIN_TOKEN: bindings.ADMIN_TOKEN ?? '',
    CORS_ORIGINS: (bindings.CORS_ORIGIN ?? 'http://localhost:3000')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean),
    SUPABASE_URL: bindings.SUPABASE_URL ?? '',
    SUPABASE_SERVICE_KEY: bindings.SUPABASE_SERVICE_KEY ?? '',
    SUPABASE_BUCKET: bindings.SUPABASE_BUCKET ?? 'parkir-liar-photos',
  };
  return cached;
}

export function getEnv(): AppConfig {
  if (!cached) throw new Error('ENV_NOT_INITIALIZED: initEnv() must run per request');
  return cached;
}

export type AppEnv = {
  Bindings: Bindings;
  Variables: { user: AuthUser };
};
