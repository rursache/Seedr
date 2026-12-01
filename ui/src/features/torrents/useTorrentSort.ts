import { ref } from 'vue';
import type { SortDir, SortField } from './torrent-view';

const FIELD_KEY = 'sortField';
const DIR_KEY = 'sortDir';

export function useTorrentSort() {
  const savedField = localStorage.getItem(FIELD_KEY);
  const savedDir = localStorage.getItem(DIR_KEY);
  const sortField = ref<SortField>(savedField === 'name' || savedField === 'added' ? savedField : 'name');
  const sortDir = ref<SortDir>(savedDir === 'asc' || savedDir === 'desc' ? savedDir : 'asc');
  if (!savedField) localStorage.setItem(FIELD_KEY, sortField.value);
  if (!savedDir) localStorage.setItem(DIR_KEY, sortDir.value);

  function toggleSort(field: SortField) {
    if (sortField.value === field) {
      sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc';
    } else {
      sortField.value = field;
      sortDir.value = 'asc';
    }
    localStorage.setItem(FIELD_KEY, sortField.value);
    localStorage.setItem(DIR_KEY, sortDir.value);
  }

  return { sortField, sortDir, toggleSort };
}
