<script setup lang="ts">
import { ref } from 'vue';
import { useAuth } from './useAuth';
import { LOGIN_MESSAGES, LOGIN_UNREACHABLE } from './login-message';

const auth = useAuth();
const username = ref('');
const password = ref('');
const pending = ref(false);
const error = ref('');

async function submit() {
  if (pending.value) return;
  pending.value = true;
  error.value = '';
  try {
    const outcome = await auth.login(username.value, password.value);
    if (outcome !== 'ok') {
      error.value = LOGIN_MESSAGES[outcome];
      password.value = '';
    }
  } catch {
    error.value = LOGIN_UNREACHABLE;
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <div class="min-h-screen bg-surface flex items-center justify-center px-4">
    <form
      class="w-full max-w-sm bg-surface-raised rounded-xl border border-line-subtle p-6 space-y-4"
      @submit.prevent="submit"
    >
      <div class="flex items-center gap-2 mb-2">
        <img src="/favicon.svg" alt="Seedr" class="h-6 w-6" />
        <span class="text-lg font-bold text-content tracking-tight">Seedr</span>
      </div>

      <div>
        <label for="login-username" class="block text-sm font-medium text-content-strong mb-1">Username</label>
        <input
          id="login-username"
          v-model="username"
          type="text"
          autocomplete="username"
          autocapitalize="none"
          spellcheck="false"
          required
          autofocus
          class="w-full bg-surface-input border border-line rounded-lg px-3 py-2 text-sm text-content focus:outline-none focus:border-primary-strong transition-colors"
        />
      </div>

      <div>
        <label for="login-password" class="block text-sm font-medium text-content-strong mb-1">Password</label>
        <input
          id="login-password"
          v-model="password"
          type="password"
          autocomplete="current-password"
          required
          class="w-full bg-surface-input border border-line rounded-lg px-3 py-2 text-sm text-content focus:outline-none focus:border-primary-strong transition-colors"
        />
      </div>

      <p v-if="error" role="alert" class="text-sm text-danger-accent">{{ error }}</p>

      <button
        type="submit"
        :disabled="pending"
        class="w-full px-3 py-2 bg-primary/90 hover:bg-primary-strong disabled:opacity-50 text-on-accent rounded-lg text-sm font-medium transition-colors"
      >
        {{ pending ? 'Signing in...' : 'Sign in' }}
      </button>
    </form>
  </div>
</template>
