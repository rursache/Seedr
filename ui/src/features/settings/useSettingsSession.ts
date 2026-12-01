import { effectScope, onScopeDispose, reactive, shallowRef, watch, type EffectScope } from 'vue';
import { useSettingsForm } from './useSettingsForm';

export type SettingsSession = ReturnType<typeof createSession>;

function createSession(onSaved: () => void) {
  return reactive(useSettingsForm(onSaved));
}

export function useSettingsSession(isOpen: () => boolean, onSaved: () => void) {
  const session = shallowRef<SettingsSession | null>(null);
  let scope: EffectScope | null = null;

  function end() {
    scope?.stop();
    scope = null;
    session.value = null;
  }

  watch(
    isOpen,
    (open) => {
      end();
      if (!open) return;
      scope = effectScope(true);
      session.value = scope.run(() => createSession(onSaved)) ?? null;
    },
    { immediate: true }
  );

  onScopeDispose(end);

  return session;
}
