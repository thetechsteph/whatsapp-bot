/**
 * Tiny wrapper around fetch for external APIs.
 * It adds a timeout and NEVER puts the URL in its error messages, because
 * some URLs contain API keys.
 */
export async function fetchJson<T>(url: string, init: RequestInit = {}, timeoutMs = 8000): Promise<{ status: number; data: T | undefined }> {
    let response: Response;
    try {
        response = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
    } catch {
        throw new Error('The service could not be reached. Please try again later.');
    }

    let data: T | undefined;
    try {
        data = (await response.json()) as T;
    } catch {
        data = undefined;
    }
    return { status: response.status, data };
}
