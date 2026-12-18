const API_BASE = import.meta.env.VITE_API_BASE || '/api/v1';
const TOKEN_KEY = 'infoodsys_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

function extractErrorMessage(data, fallback) {
  if (!data) return fallback;
  if (typeof data === 'string') return data;
  if (data.detail) return data.detail;
  if (Array.isArray(data)) return data[0] || fallback;
  if (typeof data === 'object') {
    const firstKey = Object.keys(data)[0];
    if (firstKey) {
      const value = data[firstKey];
      if (Array.isArray(value)) return value[0];
      if (typeof value === 'string') return value;
    }
  }
  return fallback;
}

export async function api(path, options = {}) {
  const { method = 'GET', body, auth = true, headers = {} } = options;
  const finalHeaders = { ...headers };
  const token = getToken();

  if (auth && token) {
    finalHeaders.Authorization = `Token ${token}`;
  }

  let finalBody = body;
  if (body !== undefined && body !== null && !(body instanceof FormData)) {
    finalHeaders['Content-Type'] = 'application/json';
    finalBody = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: finalHeaders,
      body: finalBody,
    });
  } catch (error) {
    throw new ApiError('Network error. Please check your connection and try again.', 0, null);
  }

  if (response.status === 204) {
    return null;
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json().catch(() => null);
  } else {
    data = await response.text().catch(() => '');
  }

  if (!response.ok) {
    const message = extractErrorMessage(data, `Request failed (${response.status})`);
    throw new ApiError(message, response.status, data);
  }

  return data;
}

export const apiGet = (path, options = {}) => api(path, { ...options, method: 'GET' });
export const apiPost = (path, body, options = {}) =>
  api(path, { ...options, method: 'POST', body });
export const apiPatch = (path, body, options = {}) =>
  api(path, { ...options, method: 'PATCH', body });
export const apiDelete = (path, options = {}) =>
  api(path, { ...options, method: 'DELETE' });
