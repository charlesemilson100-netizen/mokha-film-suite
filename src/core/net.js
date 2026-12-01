// HTTP for AI video APIs. Inside the desktop app the call goes through the main
// process (these APIs reject browser CORS requests); in a plain browser it falls
// back to fetch().

const bridge = () => (typeof window !== 'undefined' && window.electronAPI && window.electronAPI.cinema && window.electronAPI.cinema.request) || null;

export function describeApiError(status, json, text) {
    const candidates = [];
    const walk = (value, depth = 0) => {
        if (!value || depth > 3) return;
        if (typeof value === 'string') { candidates.push(value); return; }
        if (typeof value === 'object') {
            ['message', 'msg', 'detail', 'error_description', 'error', 'reason', 'description'].forEach((key) => {
                if (value[key] !== undefined) walk(value[key], depth + 1);
            });
        }
    };
    walk(json);
    const message = candidates.find((c) => c && c.trim());
    if (message) return message.trim().slice(0, 400);
    const plain = String(text || '').replace(/\s+/g, ' ').trim();
    if (plain && !plain.startsWith('<')) return plain.slice(0, 300);
    return `HTTP ${status}`;
}

export class ApiError extends Error {
    constructor(message, status, body) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.body = body;
    }
}

export async function rawRequest({ url, method = 'GET', headers = {}, body, timeoutMs }) {
    const viaMain = bridge();
    if (viaMain) {
        return viaMain({ url, method, headers, body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)), timeoutMs });
    }
    const hasBody = body !== undefined && body !== null;
    const response = await fetch(url, {
        method,
        headers: hasBody ? { 'Content-Type': 'application/json', ...headers } : headers,
        body: hasBody ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined
    });
    const text = await response.text();
    return { status: response.status, ok: response.ok, contentType: response.headers.get('content-type') || '', text };
}

export async function requestJson(spec) {
    const response = await rawRequest(spec);
    let json = null;
    if (response.text) {
        try { json = JSON.parse(response.text); } catch (_) { json = null; }
    }
    if (!response.ok) {
        throw new ApiError(describeApiError(response.status, json, response.text), response.status, json);
    }
    return { status: response.status, json, text: response.text };
}
