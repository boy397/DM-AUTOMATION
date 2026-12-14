const rawBase = String(import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

export const API_BASE_URL = rawBase;

/**
 * Resolves a backend API path against `VITE_API_BASE_URL` when frontend (Vercel)
 * and backend (AWS) are hosted on separate origins; falls back to relative paths
 * when both are served from the same origin.
 */
export function apiUrl(path: string): string {
  if (!path) return API_BASE_URL || '/';
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return API_BASE_URL ? `${API_BASE_URL}${normalized}` : normalized;
}

