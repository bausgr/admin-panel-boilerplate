// Shared session helpers for signed-in pages. Load with <script src="js/auth.js"></script>.
// Tokens live in httpOnly cookies; this script never sees them.

let refreshing = null;

/** CSRF double-submit: the server sets a readable csrf_token cookie; echo it in a header on every API call. */
function csrfHeaders() {
  const match = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]+)/);
  return match ? { 'X-CSRF-Token': decodeURIComponent(match[1]) } : {};
}

/** Adds the CSRF header to fetch options (used for every request, including GETs, for simplicity). */
function withCsrf(options = {}) {
  return { ...options, headers: { ...csrfHeaders(), ...options.headers } };
}

/** POST /api/auth/refresh once, even if several requests hit 401 at the same time. */
function refreshSession() {
  if (!refreshing) {
    refreshing = fetch('/api/auth/refresh', withCsrf({ method: 'POST' }))
      .then((res) => res.ok)
      .finally(() => (refreshing = null));
  }
  return refreshing;
}

/** fetch() for the API: on 401 it renews the session once and retries; if that fails it goes to sign-in. */
async function apiFetch(url, options = {}) {
  let res = await fetch(url, withCsrf(options));
  if (res.status === 401 && (await refreshSession())) {
    res = await fetch(url, withCsrf(options));
  }
  if (res.status === 401) {
    window.location.replace('index.html');
    throw new Error('Not signed in');
  }
  return res;
}

const ROLE_LABELS = { ADMIN: 'Administrator', STAFF: 'Staff', CUSTOMER: 'Customer' };

function fillUser(user) {
  const initials = user.name
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  document.querySelectorAll('[data-user-name]').forEach((el) => (el.textContent = user.name));
  document.querySelectorAll('[data-user-first-name]').forEach((el) => (el.textContent = user.name.split(' ')[0]));
  document.querySelectorAll('[data-user-initials]').forEach((el) => (el.textContent = initials));
  document.querySelectorAll('[data-user-role]').forEach((el) => (el.textContent = ROLE_LABELS[user.role] || user.role));
}

/** Updates the "pending orders" badge in the sidebar (rendered by layout.js). */
async function refreshBadge() {
  const badge = document.querySelector('[data-pending-orders]');
  if (!badge) return;
  const res = await apiFetch('/api/stats/badges');
  if (!res.ok) return;
  const { pendingOrders } = await res.json();
  badge.innerHTML = `${pendingOrders}<span class="sr-only"> pending</span>`;
  badge.classList.toggle('hidden', pendingOrders === 0);
}

/** Call on page load: shows the page once the session is confirmed, else redirects to sign-in. */
async function requireSession() {
  const res = await apiFetch('/api/auth/me');
  const { user } = await res.json();
  fillUser(user);
  document.body.classList.remove('invisible');
  refreshBadge();

  const logoutForm = document.getElementById('logoutForm');
  if (logoutForm) {
    logoutForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      await fetch('/api/auth/logout', withCsrf({ method: 'POST' })).catch(() => {});
      window.location.replace('index.html');
    });
  }
  return user;
}
