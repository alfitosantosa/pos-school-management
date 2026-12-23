"use client";

/**
 * Lightweight API client using native fetch.
 * Replaces axios for better performance and smaller bundle size.
 * Non-2xx responses throw an Error carrying the backend message.
 */

interface FetchOptions extends RequestInit {
  params?: Record<string, string | number | boolean>;
}

interface ApiResponse<T = unknown> {
  data: T;
  status: number;
  statusText: string;
}

function buildUrl(
  url: string,
  params?: Record<string, string | number | boolean>,
): string {
  if (!params) return url;

  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    searchParams.append(key, String(value));
  });

  const queryString = searchParams.toString();
  return queryString ? `${url}?${queryString}` : url;
}

async function parseBody(response: Response): Promise<unknown> {
  if (response.status === 204) return null;
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function errorMessage(data: unknown, status: number): string {
  if (data && typeof data === "object") {
    const record = data as { message?: unknown; error?: unknown };
    if (typeof record.message === "string" && record.message.trim())
      return record.message;
    if (typeof record.error === "string" && record.error.trim())
      return record.error;
  }
  if (typeof data === "string" && data.trim()) {
    const text = data.trim();
    // Next.js dev/prod HTML error pages (e.g. 404 route) must not leak as error text.
    if (/^<!doctype html|<html[\s>]/i.test(text)) {
      return status === 404
        ? "Endpoint tidak ditemukan (404)"
        : `Terjadi kesalahan server (${status})`;
    }
    return text;
  }
  return `Permintaan gagal (${status})`;
}

async function request<T>(
  url: string,
  options: FetchOptions = {},
): Promise<ApiResponse<T>> {
  const { params, ...init } = options;
  const fullUrl = buildUrl(url, params);
  const response = await fetch(fullUrl, init);
  const data = await parseBody(response);

  if (!response.ok) {
    const error = new Error(errorMessage(data, response.status));
    error.name = "ApiError";
    throw error;
  }

  return {
    data: data as T,
    status: response.status,
    statusText: response.statusText,
  };
}

/** Make a GET request */
export async function apiGet<T = unknown>(
  url: string,
  options?: FetchOptions,
): Promise<ApiResponse<T>> {
  return request<T>(url, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    ...options,
  });
}

/** Make a POST request */
export async function apiPost<T = unknown>(
  url: string,
  body?: unknown,
  options?: FetchOptions,
): Promise<ApiResponse<T>> {
  return request<T>(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    ...options,
  });
}

/** Make a PUT request */
export async function apiPut<T = unknown>(
  url: string,
  body?: unknown,
  options?: FetchOptions,
): Promise<ApiResponse<T>> {
  return request<T>(url, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    ...options,
  });
}

/** Make a DELETE request */
export async function apiDelete<T = unknown>(
  url: string,
  options?: FetchOptions,
): Promise<ApiResponse<T>> {
  return request<T>(url, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    ...options,
  });
}

/** Make a PATCH request */
export async function apiPatch<T = unknown>(
  url: string,
  body?: unknown,
  options?: FetchOptions,
): Promise<ApiResponse<T>> {
  return request<T>(url, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    ...options,
  });
}
