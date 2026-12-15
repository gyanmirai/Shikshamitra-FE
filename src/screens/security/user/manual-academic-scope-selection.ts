import type { Board } from 'src/types/school';
import type { ManualAcademicScope } from 'src/redux/userScope/userScopeApi';
import type { AccessSelection } from 'src/utils/academicHierarchyUtils';

import { emptyAccessSelection } from 'src/utils/academicHierarchyUtils';

import { buildAcademicSelectionTree } from '../accessControl/academic-selection-model';

const scopeFields = [
  'educationBoardId',
  'educationMediumId',
  'educationMediumStageId',
  'standardId',
  'divisionId',
] as const;

export function isManualAcademicScope(scope: unknown): scope is ManualAcademicScope {
  return Boolean(
    scope &&
    typeof scope === 'object' &&
    !Array.isArray(scope) &&
    Object.entries(scope).every(
      ([key, value]) =>
        scopeFields.some((field) => field === key) &&
        (value === null || (typeof value === 'string' && Boolean(value.trim())))
    )
  );
}

type ManualScopeNode = {
  id: string;
  type: keyof AccessSelection;
  lineage: string[];
  children: ManualScopeNode[];
};

const scopeIds = (scope: ManualAcademicScope) => scopeFields.map((field) => scope[field] ?? '');
const scopeKey = (scope: ManualAcademicScope) => scopeIds(scope).join('|');
const scopeNodeId = (scope: ManualAcademicScope) => scopeIds(scope).findLast(Boolean);
export const isFullYearScope = (scope: ManualAcademicScope) => !scopeNodeId(scope);
const toScope = (node: ManualScopeNode): ManualAcademicScope =>
  Object.fromEntries(node.lineage.map((id, depth) => [scopeFields[depth], id]));

export function sameManualScopes(left: ManualAcademicScope[], right: ManualAcademicScope[]) {
  const rightKeys = right.map(scopeKey).sort();
  return (
    left.length === right.length &&
    left
      .map(scopeKey)
      .sort()
      .every((scope, index) => scope === rightKeys[index])
  );
}

export function buildManualScopeTree(boards: Board[]) {
  const index = new Map<string, ManualScopeNode>();
  type SelectionNode = ReturnType<typeof buildAcademicSelectionTree>[number];
  const build = (node: SelectionNode, parents: string[]): ManualScopeNode => {
    const lineage = [...parents, node.id];
    const result = {
      id: node.id,
      type: node.type,
      lineage,
      children: (node.children ?? []).map((child) => build(child, lineage)),
    };
    index.set(node.id, result);
    return result;
  };
  const roots = buildAcademicSelectionTree(boards).map((board) => build(board, []));
  return { roots, index };
}

export function expandManualScopes(
  tree: ReturnType<typeof buildManualScopeTree>,
  scopes: ManualAcademicScope[]
): AccessSelection {
  const granted = new Set(scopes.map(scopeNodeId));
  const selected = emptyAccessSelection();
  const visit = (node: ManualScopeNode, inherited: boolean) => {
    const covered = inherited || granted.has(node.id);
    if (covered) selected[node.type].push(node.id);
    node.children.forEach((child) => visit(child, covered));
  };
  tree.roots.forEach((node) => visit(node, granted.has(undefined)));
  return selected;
}

export function updateManualScopes({
  tree,
  nodeId,
  scopes,
  baseline,
  deselect,
}: {
  tree: ReturnType<typeof buildManualScopeTree>;
  nodeId: string;
  scopes: ManualAcademicScope[];
  baseline: ManualAcademicScope[];
  deselect: boolean;
}): ManualAcademicScope[] | null {
  const node = tree.index.get(nodeId);
  if (!node) return scopes;
  if (!deselect) return [...scopes, toScope(node)];

  const originalScopes = new Set(baseline.map(scopeKey));
  const covering = scopes.filter((scope) => {
    const id = scopeNodeId(scope);
    return !id || (id !== nodeId && node.lineage.includes(id));
  });
  if (covering.some((scope) => originalScopes.has(scopeKey(scope)))) {
    // A scoped hierarchy may omit branches covered by a stored wildcard.
    return null;
  }

  const retained = scopes.filter((scope) => {
    const id = scopeNodeId(scope);
    return id && !covering.includes(scope) && !tree.index.get(id)?.lineage.includes(nodeId);
  });
  const result = new Map(retained.map((scope) => [scopeKey(scope), scope]));
  const keepSiblings = (children: ManualScopeNode[]) => {
    children.forEach((child) => {
      if (child.id === nodeId) return;
      if (node.lineage.includes(child.id)) keepSiblings(child.children);
      else {
        const sibling = toScope(child);
        const key = scopeKey(sibling);
        if (!result.has(key)) result.set(key, sibling);
      }
    });
  };
  const broadest = covering
    .map(scopeNodeId)
    .sort((left, right) => node.lineage.indexOf(left ?? '') - node.lineage.indexOf(right ?? ''))[0];
  if (covering.length) {
    keepSiblings(broadest ? tree.index.get(broadest)!.children : tree.roots);
  }
  return Array.from(result.values());
}
