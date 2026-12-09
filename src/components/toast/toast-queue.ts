type ToastId = string | number;

type Entry = {
  id: ToastId;
  scope?: string;
  stackKey?: string;
  dedupeKey?: string;
  actionPath?: string;
  show: () => void;
};

type Stack = { visible: Entry[]; waiting: Entry[] };

export function createToastQueue(initialLimit: number, maxWaiting = 20) {
  const stacks = new Map<string | undefined, Stack>();
  let limit = initialLimit;

  function advance(stack: Stack) {
    const count = Math.max(0, limit - stack.visible.length);
    const next = stack.waiting.splice(0, count);
    stack.visible.push(...next);
    next.forEach((entry) => entry.show());
  }

  function remove(matches: (entry: Entry) => boolean, hide?: (id: ToastId) => void) {
    stacks.forEach((stack, scope) => {
      const removed = stack.visible.filter(matches);
      stack.visible = stack.visible.filter((entry) => !matches(entry));
      stack.waiting = stack.waiting.filter((entry) => !matches(entry));
      removed.forEach((entry) => hide?.(entry.id));
      advance(stack);
      if (!stack.visible.length && !stack.waiting.length) stacks.delete(scope);
    });
  }

  return {
    add(entry: Entry) {
      const key = entry.stackKey ?? entry.scope;
      const stack = stacks.get(key) ?? { visible: [], waiting: [] };
      const duplicate = [...stack.visible, ...stack.waiting].find(
        (item) => item.id === entry.id ||
          (item.scope === entry.scope && entry.dedupeKey && item.dedupeKey === entry.dedupeKey)
      );
      if (duplicate) return duplicate.id;
      if (stack.waiting.length >= maxWaiting) {
        const discard = stack.waiting.findIndex((item) => item.actionPath === undefined);
        if (discard === -1) return entry.id;
        stack.waiting.splice(discard, 1);
      }
      stacks.set(key, stack);
      stack.waiting.push(entry);
      advance(stack);
      return entry.id;
    },
    release: (id: ToastId) => remove((entry) => entry.id === id),
    clear: () => stacks.clear(),
    clearScope: (scope: string, hide: (id: ToastId) => void) =>
      remove((entry) => entry.scope === scope, hide),
    removeActionsFromPreviousRoutes: (path: string, hide: (id: ToastId) => void) =>
      remove((entry) => entry.actionPath !== undefined && entry.actionPath !== path, hide),
    setVisibleLimit(visibleLimit: number) {
      limit = visibleLimit;
      stacks.forEach(advance);
    },
  };
}
