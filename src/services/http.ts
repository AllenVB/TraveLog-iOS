const TIMEOUT_MS = 12_000;

export class HttpError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

/** fetch + JSON with a timeout; throws HttpError on network failure or non-2xx. */
export async function fetchJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'TraveLog/1.0', ...init.headers },
    });
    if (!res.ok) throw new HttpError(`HTTP ${res.status}`, res.status);
    return (await res.json()) as T;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(controller.signal.aborted ? 'Zaman aşımı' : 'Bağlantı hatası');
  } finally {
    clearTimeout(timer);
  }
}
