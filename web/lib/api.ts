export type ApiError = {
  status: number;
  code: string;
  message: string;
};

type Options = {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
};

const base = "/api/v1";

export async function api<T = unknown>(path: string, opts: Options = {}): Promise<T> {
  const init: RequestInit = {
    method: opts.method ?? "GET",
    credentials: "include",
    signal: opts.signal,
    headers: {
      "X-Requested-With": "fetch",
      ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  };

  const res = await fetch(`${base}${path}`, init);

  if (res.status === 204) {
    return undefined as unknown as T;
  }

  const text = await res.text();
  const data = text ? safeParse(text) : undefined;

  if (!res.ok) {
    const err: ApiError = {
      status: res.status,
      code: data?.error?.code ?? "http_error",
      message: data?.error?.message ?? `request failed (${res.status})`,
    };
    throw err;
  }

  return data as T;
}

function safeParse(text: string): any {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
