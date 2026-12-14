<script setup lang="ts">
import { onMounted } from 'vue';
import { useCachedTheme } from '@/theme/useTheme';
import { useAuth } from '@/features/auth/useAuth';
import AppShell from '@/app/AppShell.vue';
import LoginView from '@/features/auth/LoginView.vue';

const auth = useAuth();

useCachedTheme();

onMounted(() => auth.check());
</script>

<template>
  <LoginView v-if="auth.status.value === 'signed-out'" />
  <AppShell v-else-if="auth.status.value !== 'checking'" />
</template>
