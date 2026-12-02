// Token helpers for providers that do not take a plain API key.

import { base64UrlEncode } from './media';
import { requestJson } from '../net';

const encoder = () => new TextEncoder();

const toBase64Url = (bytes) => {
    let binary = '';
    new Uint8Array(bytes).forEach((b) => { binary += String.fromCharCode(b); });
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const defaultSubtle = () => (typeof crypto !== 'undefined' && crypto.subtle) || null;

// Kling legacy credentials: access key + secret key → short lived HS256 JWT.
export async function signKlingJwt(accessKey, secretKey, { subtle = defaultSubtle(), now = () => Math.floor(Date.now() / 1000) } = {}) {
    if (!subtle) throw new Error('This system cannot sign Kling tokens (no WebCrypto).');
    const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const t = now();
    const payload = base64UrlEncode(JSON.stringify({ iss: accessKey, exp: t + 1800, nbf: t - 5 }));
    const key = await subtle.importKey('raw', encoder().encode(secretKey), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const signature = await subtle.sign('HMAC', key, encoder().encode(`${header}.${payload}`));
    return `${header}.${payload}.${toBase64Url(signature)}`;
}

const pemToBytes = (pem) => {
    const body = String(pem).replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
    const binary = atob(body);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
};

const tokenCache = new Map();

export const clearTokenCache = () => tokenCache.clear();

// Google service account JSON → OAuth access token (cached until it nearly expires).
export async function googleAccessToken(credential, { subtle = defaultSubtle(), request = requestJson, now = () => Math.floor(Date.now() / 1000) } = {}) {
    const text = String(credential || '').trim();
    if (!text.startsWith('{')) return text;
    let account;
    try { account = JSON.parse(text); } catch (_) { throw new Error('The Google service account file is not valid JSON.'); }
    if (!account.client_email || !account.private_key) throw new Error('The Google service account file is missing client_email or private_key.');
    const cached = tokenCache.get(account.client_email);
    if (cached && cached.expires - 60 > now()) return cached.token;
    if (!subtle) throw new Error('This system cannot sign Google tokens (no WebCrypto).');

    const tokenUri = account.token_uri || 'https://oauth2.googleapis.com/token';
    const t = now();
    const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claims = base64UrlEncode(JSON.stringify({
        iss: account.client_email,
        scope: 'https://www.googleapis.com/auth/cloud-platform',
        aud: tokenUri,
        iat: t,
        exp: t + 3600
    }));
    const key = await subtle.importKey('pkcs8', pemToBytes(account.private_key), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
    const signature = await subtle.sign('RSASSA-PKCS1-v1_5', key, encoder().encode(`${header}.${claims}`));
    const assertion = `${header}.${claims}.${toBase64Url(signature)}`;

    const { json } = await request({
        url: tokenUri,
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${encodeURIComponent(assertion)}`
    });
    if (!json || !json.access_token) throw new Error('Google did not return an access token.');
    tokenCache.set(account.client_email, { token: json.access_token, expires: t + (json.expires_in || 3600) });
    return json.access_token;
}
