<script setup lang="ts">
import { useAuth } from '@/features/auth/useAuth';

const auth = useAuth();
</script>

<template>
  <button
    v-if="auth.enabled.value"
    @click="auth.logout()"
    class="w-[30px] h-[30px] flex items-center justify-center bg-surface-input hover:bg-surface-hover border border-line text-content-secondary hover:text-content rounded-lg transition-colors"
    title="Sign out"
    aria-label="Sign out"
  >
    <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  </button>
</template>
