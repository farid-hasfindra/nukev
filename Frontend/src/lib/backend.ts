import { auth } from "@clerk/nextjs/server";

export function getBackendBaseUrl(): string {
  const raw =
    process.env.BACKEND_API_URL ||
    process.env.NEXT_PUBLIC_BACKEND_API_URL ||
    "http://localhost:8080";
  return raw.replace(/\/+$/, "");
}

interface BackendFetchOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  requireAuth?: boolean;
}

export async function backendFetch<T = any>(
  path: string,
  options: BackendFetchOptions = {}
): Promise<T> {
  const { body, requireAuth = false, headers: customHeaders, ...rest } = options;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(customHeaders as Record<string, string>),
  };

  try {
    const authObj = auth();
    if (authObj?.userId) {
      const token = await authObj.getToken();
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
    } else if (requireAuth) {
      throw new Error("Unauthorized");
    }
  } catch (err) {
    if (requireAuth) {
      throw err instanceof Error ? err : new Error("Unauthorized");
    }
  }

  const url = `${getBackendBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;

  const response = await fetch(url, {
    ...rest,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });

  if (!response.ok) {
    let message = `Backend request failed (${response.status})`;
    try {
      const errData = await response.json();
      if (errData?.error) message = errData.error;
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
