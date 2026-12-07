<script setup lang="ts">
import { loginSchema } from '@shared/schemas';
import { nextTick, onMounted, reactive, ref, useTemplateRef } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api, ApiError, ensureCsrfCookie } from '@/api/client';
import { safeRedirect } from '@/router';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const router = useRouter();
const route = useRoute();

const form = reactive({ email: '', password: '', remember: false });
const errors = reactive({ email: '', password: '' });
const notice = ref<{ text: string; kind: 'info' | 'error' } | null>(null);
const submitting = ref(false);
const showPassword = ref(false);
const demo = ref<{ email: string; password: string } | null>(null);
const emailInput = useTemplateRef('emailInput');
const passwordInput = useTemplateRef('passwordInput');

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 text-sm placeholder:text-slate-400 aria-[invalid=true]:border-rose-600 focus:border-brand-500 focus:outline-hidden focus:ring-2 focus:ring-brand-100';

/** Same rules as the API's login schema, with friendlier messages. Returns the first invalid input. */
function validate() {
  const email = form.email.trim();
  errors.email = !email
    ? 'Enter your email address.'
    : loginSchema.shape.email.safeParse(email).success
      ? ''
      : 'Enter a valid email address, like name@example.com.';
  errors.password = form.password ? '' : 'Enter your password.';
  return errors.email ? emailInput.value : errors.password ? passwordInput.value : null;
}

async function signIn() {
  const firstInvalid = validate();
  if (firstInvalid) {
    notice.value = { text: 'Please fix the highlighted fields.', kind: 'error' };
    firstInvalid.focus();
    return;
  }
  submitting.value = true;
  notice.value = { text: 'Signing in…', kind: 'info' };
  try {
    await ensureCsrfCookie();
    await session.login({ email: form.email.trim(), password: form.password, remember: form.remember });
    notice.value = { text: 'Signed in. Redirecting to your dashboard…', kind: 'info' };
    await router.replace(safeRedirect(route.query.redirect));
  } catch (err) {
    notice.value = {
      text: err instanceof ApiError ? err.message || 'Sign-in failed. Please try again.' : 'Could not reach the server. Please try again.',
      kind: 'error',
    };
    await nextTick();
    passwordInput.value?.focus();
  } finally {
    submitting.value = false;
  }
}

function clearError(field: 'email' | 'password') {
  if (errors[field]) errors[field] = '';
}

function signInWithDemo() {
  if (!demo.value) return;
  form.email = demo.value.email;
  form.password = demo.value.password;
  void signIn();
}

// The server offers the demo login only where it is enabled (local dev and Preview, never Production).
onMounted(async () => {
  try {
    const res = await api<{ email?: unknown; password?: unknown }>('/api/auth/demo', { refresh: false });
    if (typeof res.email === 'string' && typeof res.password === 'string') demo.value = { email: res.email, password: res.password };
  } catch {
    // No demo on this deployment.
  }
});
</script>

<template>
  <div class="grid min-h-screen lg:grid-cols-2">
    <!-- Brand panel (desktop only) -->
    <aside class="relative hidden overflow-hidden bg-slate-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
      <div class="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-500/20 blur-3xl"></div>
      <div class="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-indigo-400/10 blur-3xl"></div>
      <p class="relative flex items-center gap-2.5">
        <span class="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500"><i aria-hidden="true" class="fas fa-shield-halved"></i></span>
        <span class="text-lg font-semibold">AdminPanel</span>
      </p>
      <div class="relative max-w-md">
        <p class="text-3xl font-semibold leading-tight tracking-tight">Everything about your platform, in one place.</p>
        <p class="mt-4 text-slate-400">Track users, orders and revenue, and act on them without switching tools.</p>
      </div>
      <p class="relative text-sm text-slate-500">© 2026 AdminPanel</p>
    </aside>

    <main class="flex items-center justify-center px-4 py-12 sm:px-6">
      <div class="w-full max-w-sm">
        <div class="mb-8 flex items-center gap-2.5 lg:hidden">
          <span class="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white"><i aria-hidden="true" class="fas fa-shield-halved"></i></span>
          <span class="text-lg font-semibold">AdminPanel</span>
        </div>

        <h1 class="text-2xl font-semibold tracking-tight text-slate-900">Welcome back</h1>
        <p class="mt-1.5 text-sm text-slate-500">Sign in to access your admin panel.</p>

        <div role="status" aria-live="polite">
          <p
            v-if="notice"
            :class="['mt-6 rounded-lg px-4 py-3 text-sm', notice.kind === 'error' ? 'bg-rose-50 text-rose-700' : 'bg-brand-50 text-brand-700']"
          >
            {{ notice.text }}
          </p>
        </div>

        <form class="mt-6 space-y-5" novalidate @submit.prevent="signIn">
          <div>
            <label for="email" class="block text-sm font-medium text-slate-700">Email address</label>
            <div class="relative mt-1.5">
              <i aria-hidden="true" class="fas fa-envelope pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400"></i>
              <input
                id="email"
                ref="emailInput"
                v-model="form.email"
                type="email"
                autocomplete="username"
                required
                placeholder="admin@example.com"
                :aria-invalid="errors.email ? 'true' : undefined"
                :aria-describedby="errors.email ? 'emailError' : undefined"
                :class="[inputClass, 'pr-3']"
                @input="clearError('email')"
              />
            </div>
            <p v-if="errors.email" id="emailError" class="mt-1.5 text-sm text-rose-700">{{ errors.email }}</p>
          </div>

          <div>
            <div class="flex items-center justify-between">
              <label for="password" class="block text-sm font-medium text-slate-700">Password</label>
              <!-- Placeholder: point this at your password-reset flow -->
              <a href="mailto:admin@example.com?subject=Password%20reset" class="text-sm font-medium text-brand-600 hover:text-brand-700">Forgot password?</a>
            </div>
            <div class="relative mt-1.5">
              <i aria-hidden="true" class="fas fa-lock pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400"></i>
              <input
                id="password"
                ref="passwordInput"
                v-model="form.password"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                required
                placeholder="••••••••"
                :aria-invalid="errors.password ? 'true' : undefined"
                :aria-describedby="errors.password ? 'passwordError' : undefined"
                :class="[inputClass, 'pr-10']"
                @input="clearError('password')"
              />
              <button
                type="button"
                class="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-1.5 text-slate-400 hover:text-slate-600"
                :aria-label="showPassword ? 'Hide password' : 'Show password'"
                :aria-pressed="showPassword"
                @click="showPassword = !showPassword"
              >
                <i aria-hidden="true" :class="['fas text-sm', showPassword ? 'fa-eye-slash' : 'fa-eye']"></i>
              </button>
            </div>
            <p v-if="errors.password" id="passwordError" class="mt-1.5 text-sm text-rose-700">{{ errors.password }}</p>
          </div>

          <label for="remember" class="flex cursor-pointer items-center gap-2">
            <input id="remember" v-model="form.remember" type="checkbox" class="h-4 w-4 rounded-sm border-slate-300 accent-brand-600" />
            <span class="text-sm text-slate-600">Remember me for 30 days</span>
          </label>

          <button
            type="submit"
            :disabled="submitting"
            class="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-700 focus:outline-hidden focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 disabled:opacity-70"
          >
            Sign in <i aria-hidden="true" class="fas fa-arrow-right text-xs"></i>
          </button>
        </form>

        <template v-if="demo">
          <div class="my-6 flex items-center gap-3 text-xs text-slate-500" aria-hidden="true">
            <div class="h-px flex-1 bg-slate-200"></div>
            or
            <div class="h-px flex-1 bg-slate-200"></div>
          </div>
          <button
            type="button"
            class="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            @click="signInWithDemo"
          >
            <i aria-hidden="true" class="fas fa-user-circle text-slate-400"></i> Try the demo account
          </button>
        </template>

        <p class="mt-8 text-center text-sm text-slate-500">
          Don't have an account?
          <!-- Placeholder: point this at your admin contact -->
          <a href="mailto:admin@example.com?subject=Account%20request" class="font-medium text-brand-600 hover:text-brand-700">Contact your administrator</a>
        </p>
      </div>
    </main>
  </div>
</template>
