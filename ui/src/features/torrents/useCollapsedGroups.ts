import { reactive } from 'vue';

export function useCollapsedGroups() {
  const collapsed = reactive(new Set<string>());

  function isCollapsed(key: string): boolean {
    return collapsed.has(key);
  }

  function toggle(key: string) {
    if (collapsed.has(key)) {
      collapsed.delete(key);
    } else {
      collapsed.add(key);
    }
  }

  return { isCollapsed, toggle };
}
