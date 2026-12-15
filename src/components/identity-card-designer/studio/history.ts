import type { IdentityCardLayout } from '../types';

export type StudioHistory<Layout = IdentityCardLayout> = {
  past: Layout[];
  present: Layout;
  future: Layout[];
};

export const sameLayout = <Layout>(a: Layout, b: Layout) =>
  a === b || JSON.stringify(a) === JSON.stringify(b);

export const createHistory = <Layout>(present: Layout): StudioHistory<Layout> => ({
  past: [],
  present,
  future: [],
});

export function commitHistory<Layout>(history: StudioHistory<Layout>, next: Layout): StudioHistory<Layout> {
  if (sameLayout(history.present, next)) return history;
  return { past: [...history.past, history.present].slice(-50), present: next, future: [] };
}

export function undoHistory<Layout>(history: StudioHistory<Layout>): StudioHistory<Layout> {
  if (!history.past.length) return history;
  return {
    past: history.past.slice(0, -1),
    present: history.past[history.past.length - 1],
    future: [history.present, ...history.future],
  };
}

export function redoHistory<Layout>(history: StudioHistory<Layout>): StudioHistory<Layout> {
  if (!history.future.length) return history;
  return {
    past: [...history.past, history.present].slice(-50),
    present: history.future[0],
    future: history.future.slice(1),
  };
}
