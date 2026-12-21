interface RuntimeConfig {
  apiUrl?: string;
  googleClientId?: string;
}

export function resolveProductionConfig(config: RuntimeConfig = {}): Required<RuntimeConfig> {
  const candidate = typeof config.apiUrl === 'string' ? config.apiUrl.trim().replace(/\/+$/, '') : '';
  let apiUrl = '/api';
  if (candidate.startsWith('/') && !candidate.startsWith('//') && /^\/[a-zA-Z0-9/_-]+$/.test(candidate)) {
    apiUrl = candidate;
  } else {
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === 'https:' && !parsed.username && !parsed.password && !parsed.search && !parsed.hash) {
        apiUrl = parsed.href.replace(/\/+$/, '');
      }
    } catch {
      // No deployment override: use the same-origin API.
    }
  }
  const googleClientId = typeof config.googleClientId === 'string' ? config.googleClientId.trim() : '';
  return { apiUrl, googleClientId };
}

export function productionConfig(): Required<RuntimeConfig> {
  const config = typeof window === 'undefined' ? undefined
    : (window as Window & { VELISSE_CONFIG?: RuntimeConfig }).VELISSE_CONFIG;
  return resolveProductionConfig(config);
}
