const API_BASE = import.meta.env.VITE_API_URL || '';

function getCookie(name) {
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[2]) : '';
}

export async function apiRequest(path, options = {}) {
  const token = localStorage.getItem('ws_token');
  const impersonateId = localStorage.getItem('ws_impersonate_id');
  const headers = new Headers(options.headers || {});

  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (impersonateId) {
    headers.set('X-Impersonate-User-Id', impersonateId);
  }
  const csrf = getCookie('websmith_csrf');
  if (csrf) {
    headers.set('X-CSRF-Token', csrf);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  const isJson = res.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await res.json() : await res.text();

  if (!res.ok) {
    let message = (isJson && data?.error) || `Request failed (${res.status})`;
    if (isJson && Array.isArray(data?.details) && data.details.length > 0) {
      const detailText = data.details
        .map((d) => (d.path ? `${d.path}: ${d.message}` : d.message))
        .join('; ');
      message = `${message} — ${detailText}`;
    }
    const err = new Error(message);
    err.status = res.status;
    err.code = data?.code;
    err.details = data?.details;
    throw err;
  }

  return data;
}

export async function uploadFile(file) {
  const formData = new FormData();
  formData.append('file', file);
  return apiRequest('/api/uploads', {
    method: 'POST',
    body: formData,
  });
}
