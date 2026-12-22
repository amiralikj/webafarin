// Central API client.
// - Cookies are sent with every request (`credentials: 'include'`) because
//   the session token lives in an HttpOnly cookie (never in localStorage).
// - Every request sends `X-Requested-With: fetch`, which the server requires
//   on mutating calls as an extra CSRF defence layer.
async function request(path, options = {}) {
  const res = await fetch(path, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'fetch',
      ...(options.headers || {}),
    },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const err = new Error(data?.error || 'خطایی رخ داد. دوباره تلاش کنید.');
    err.status = res.status;
    err.field = data?.field;
    throw err;
  }
  return data;
}

export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: 'POST', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  put: (path, body) => request(path, { method: 'PUT', body }),
  del: (path) => request(path, { method: 'DELETE' }),
};
