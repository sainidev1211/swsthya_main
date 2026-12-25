// Only explicit HTTPS API destinations may receive production credentials or health data.
export function resolveEndpoint(value, development = false, fallback = '') {
    if (!value && development) value = fallback;
    if (!value) return '';
    try {
        const url = new URL(value);
        const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
        if (url.username || url.password || url.search || url.hash ||
            (url.protocol !== 'https:' && !(development && local && url.protocol === 'http:')) ||
            (!development && local)) return '';
        return url.href.replace(/\/+$/, '');
    } catch {
        return '';
    }
}

const env = import.meta.env || {};
export const API_BASE_URL = resolveEndpoint(env.VITE_API_URL, env.DEV, 'http://localhost:5005/api');
export const SOCKET_URL = resolveEndpoint(env.VITE_SOCKET_URL, env.DEV, 'http://localhost:5005');
export const API_CONFIGURED = Boolean(API_BASE_URL);
export const API_UNAVAILABLE = 'The medical server is not configured. Please try again later.';

const publicEndpoints = new Set(['/auth/login', '/auth/signup', '/auth/guest', '/doctors', '/admin/config']);

// Fail closed before sending credentials, and never forward an auth header on redirects.
export function apiRequestOptions(base, url, options = {}, token = '') {
    if (!base) throw new Error(API_UNAVAILABLE);
    const target = new URL(url);
    if (!target.href.startsWith(base + '/') || target.origin !== new URL(base).origin) {
        throw new Error('Invalid medical server destination.');
    }
    const path = target.pathname.slice(new URL(base).pathname.replace(/\/$/, '').length);
    // Patient-facing clinical AI requires independent clinical and privacy review.
    if (path.startsWith('/ai/') || path === '/medical-records/analysis/latest') {
        throw new Error('Automated clinical advice is unavailable. Please consult a clinician.');
    }
    const publicRequest = publicEndpoints.has(path);
    const headers = new Headers(options.headers);
    if (publicRequest) {
        headers.delete('Authorization');
    } else {
        if (!token) throw new Error('Please sign in to use this service.');
        headers.set('Authorization', 'Bearer ' + token);
    }
    return { ...options, headers, redirect: 'error', credentials: 'omit' };
}

export async function apiFetch(url, options = {}) {
    const token = localStorage.getItem('swasthya_auth_token') || '';
    const requestOptions = apiRequestOptions(API_BASE_URL, url, options, token);
    const response = await fetch(url, requestOptions);
    if (!response.ok) throw new Error(response.status === 401 || response.status === 403
        ? 'Please sign in again or check your access.'
        : 'The medical server could not complete this request.');
    if (!response.headers.get('content-type')?.includes('application/json')) {
        throw new Error('The medical server returned an unexpected response.');
    }
    return response;
}
