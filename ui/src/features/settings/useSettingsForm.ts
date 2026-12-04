import { computed, ref, watch } from 'vue';
import { useSeedrStore } from '@/stores/seedr';
import { useTimedMessage } from '@/composables/useTimedMessage';
import { DEFAULT_COLOR_STYLE, DEFAULT_THEME } from '@/theme/themes';
import type { AppConfig } from '@/types';
import { hasWarnings, settingsWarnings } from './settings-validation';
import { useAppearancePreview } from './useAppearancePreview';

export const DEFAULT_PORT = 49152;

const DEFAULT_FORM: AppConfig = {
  client: '',
  port: DEFAULT_PORT,
  minUploadRate: 100,
  maxUploadRate: 500,
  simultaneousSeed: -1,
  seedRotationInterval: 15,
  keepTorrentWithZeroLeechers: true,
  skipIfNoPeers: true,
  minLeechers: 1,
  minSeeders: 1,
  minRatioTarget: -1,
  maxRatioTarget: -1,
  minSeedTime: -1,
  maxSeedTime: -1,
  deleteCompletedAfterDays: -1,
  privateTrackers: [],
  publicTrackers: [],
  seedPrivateTorrents: true,
  seedPublicTorrents: false,
  showFileName: true,
  theme: DEFAULT_THEME,
  colorStyle: DEFAULT_COLOR_STYLE,
};

export function useSettingsForm(onSaved: () => void) {
  const store = useSeedrStore();
  const form = ref<AppConfig>({ ...DEFAULT_FORM });
  const saving = ref(false);
  const { message: saveMessage, show, clear } = useTimedMessage();

  watch(
    () => store.config,
    (cfg) => {
      if (cfg) form.value = { ...cfg };
    },
    { immediate: true }
  );

  useAppearancePreview(form);

  const warnings = computed(() => settingsWarnings(form.value));

  const formReady = computed(
    () => store.configLoaded && form.value.client !== '' && !hasWarnings(warnings.value)
  );

  async function save() {
    saving.value = true;
    clear();
    if (!form.value.port) form.value.port = DEFAULT_PORT;
    try {
      await store.updateConfig(form.value);
      show('Settings saved', { duration: 800, onExpire: onSaved });
    } catch {
      show('Failed to save settings', { error: true });
    } finally {
      saving.value = false;
    }
  }

  return { form, warnings, formReady, saving, saveMessage, save };
}
