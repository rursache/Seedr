import { onScopeDispose, watch, type Ref } from 'vue';
import type { AppConfig } from '@/types';
import { clearAppearancePreview, previewAppearance } from '@/theme/useTheme';

export function useAppearancePreview(form: Ref<AppConfig>) {
  watch(
    () => [form.value.theme, form.value.colorStyle] as const,
    ([theme, colorStyle]) => previewAppearance(theme, colorStyle)
  );

  onScopeDispose(clearAppearancePreview);
}
