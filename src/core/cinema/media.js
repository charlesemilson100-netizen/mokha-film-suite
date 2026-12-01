// Media handed to video providers: { kind: 'image'|'video'|'audio', mime, base64?, url?, name?, role? }

export const stripDataUrl = (value) => String(value || '').replace(/^data:[^;,]+;base64,/, '');

export const mediaDataUrl = (media) => {
    if (!media) return '';
    if (media.base64) return `data:${media.mime || 'application/octet-stream'};base64,${stripDataUrl(media.base64)}`;
    return media.url || '';
};

export const mediaBase64 = (media) => (media && media.base64 ? stripDataUrl(media.base64) : '');

export function bytesToBase64(bytes) {
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
}

export const kindFromMime = (mime) => {
    const type = String(mime || '').toLowerCase();
    if (type.startsWith('video/')) return 'video';
    if (type.startsWith('audio/')) return 'audio';
    return 'image';
};

export const isHttpUrl = (value) => /^https?:\/\//i.test(String(value || ''));

export const base64UrlEncode = (input) => {
    const text = typeof input === 'string' ? input : new TextDecoder().decode(input);
    return btoa(unescape(encodeURIComponent(text))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

export const base64UrlDecode = (value) => {
    const padded = String(value).replace(/-/g, '+').replace(/_/g, '/');
    return decodeURIComponent(escape(atob(padded + '='.repeat((4 - (padded.length % 4)) % 4))));
};
