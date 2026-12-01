// Small shared UI helpers for the list/CRUD pages. Load after auth.js.

/** Escape text before putting it into innerHTML. Use for every value that comes from the API. */
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

const BADGE_STYLES = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  amber: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  slate: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  rose: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  brand: 'bg-brand-50 text-brand-700 ring-brand-600/20',
};

/** Status/role pill. `color` is one of the BADGE_STYLES keys. */
function badge(label, color) {
  return `<span class="inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${BADGE_STYLES[color] || BADGE_STYLES.slate}">${esc(label)}</span>`;
}

/** "ACTIVE" → "Active" */
function titleCase(value) {
  return String(value).charAt(0) + String(value).slice(1).toLowerCase();
}

const dateFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const moneyFmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
function formatDate(iso) {
  return dateFmt.format(new Date(iso));
}
function formatMoney(value) {
  return moneyFmt.format(Number(value));
}

/** Short message in the page's #toast live region. */
function toast(message, kind = 'success') {
  const el = document.getElementById('toast');
  el.className = `fixed bottom-4 right-4 z-[70] rounded-lg px-4 py-3 text-sm shadow-lg ${
    kind === 'error' ? 'bg-rose-600 text-white' : 'bg-slate-900 text-white'
  }`;
  el.textContent = message;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.add('hidden'), 3500);
}

/** Read an API error body as { error, fields }. */
async function readError(res) {
  const body = await res.json().catch(() => ({}));
  return { error: body.error || `Request failed (${res.status}).`, fields: body.fields || {} };
}

/** Show per-field errors in a form: inputs named X get the message in #X-error. */
function showFieldErrors(form, fields) {
  form.querySelectorAll('[data-field-error]').forEach((el) => {
    el.textContent = '';
    el.classList.add('hidden');
  });
  form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
  let first = null;
  for (const [name, messages] of Object.entries(fields || {})) {
    const input = form.elements[name];
    const error = form.querySelector(`[data-field-error="${name}"]`);
    if (!input || !error || !messages?.length) continue;
    input.setAttribute('aria-invalid', 'true');
    error.textContent = messages[0];
    error.classList.remove('hidden');
    first = first || input;
  }
  first?.focus();
}

/** Renders "Showing 1–10 of 42" plus Previous/Next into `container`; calls onPage(n). */
function renderPagination(container, { total, page, pageSize, pages }, onPage) {
  const from = total ? (page - 1) * pageSize + 1 : 0;
  const to = Math.min(page * pageSize, total);
  container.innerHTML = `
    <p class="text-sm text-slate-500">Showing <span class="font-medium text-slate-700">${from}–${to}</span> of <span class="font-medium text-slate-700">${total}</span></p>
    <div class="flex gap-2">
      <button type="button" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''} class="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">Previous</button>
      <button type="button" data-page="${page + 1}" ${page >= pages ? 'disabled' : ''} class="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50">Next</button>
    </div>`;
  container.querySelectorAll('button[data-page]').forEach((btn) =>
    btn.addEventListener('click', () => onPage(Number(btn.dataset.page))),
  );
}

/** Accessible confirm dialog. Resolves true if the user confirms. */
function confirmDialog({ title, message, confirmLabel = 'Delete' }) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'w-full max-w-sm rounded-xl p-0 shadow-xl backdrop:bg-slate-900/50';
    dialog.setAttribute('aria-labelledby', 'confirmTitle');
    dialog.innerHTML = `
      <form method="dialog" class="p-6">
        <h2 id="confirmTitle" class="text-base font-semibold text-slate-900">${esc(title)}</h2>
        <p class="mt-2 text-sm text-slate-600">${esc(message)}</p>
        <div class="mt-6 flex justify-end gap-2">
          <button value="cancel" class="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Cancel</button>
          <button value="confirm" class="rounded-lg bg-rose-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-rose-700">${esc(confirmLabel)}</button>
        </div>
      </form>`;
    document.body.append(dialog);
    dialog.addEventListener('close', () => {
      resolve(dialog.returnValue === 'confirm');
      dialog.remove();
    });
    dialog.showModal();
  });
}

/** Debounce for search-as-you-type. */
function debounce(fn, ms = 300) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

// The list pages' search form filters live; pressing Enter must not reload the page.
// (Done here, not as an inline onsubmit attribute, because the CSP blocks inline event handlers.)
document.getElementById('filters')?.addEventListener('submit', (e) => e.preventDefault());
