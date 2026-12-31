import type {
  AdmissionWorkflowStage,
  AdmissionWorkflowTransition,
  AdmissionWorkflowValidationIssue,
} from 'src/redux/student/admissions/admission-workflows-api';

import { duplicateStage } from '../workflow-builder-utils';
import { isApplicationStageType } from './workflow-stage-configuration';
import {
  isLastWorkflowStage,
  FINAL_DECISION_HAS_ROUTES,
  FINAL_DECISION_REPLACEMENT,
} from './workflow-final-stage';

export type WorkflowGraph = {
  stages: AdmissionWorkflowStage[];
  transitions: AdmissionWorkflowTransition[];
};
export type WorkflowGraphChange = WorkflowGraph & { error?: string };
export const WORKFLOW_START_POSITION = 'journey-start';

const orderedStages = (stages: AdmissionWorkflowStage[]) =>
  [...stages].sort((left, right) => left.displayOrder - right.displayOrder);
const normalizeOrder = (stages: AdmissionWorkflowStage[]) =>
  stages.map((stage, displayOrder) => ({ ...stage, displayOrder }));
const isPlainDefault = (route: AdmissionWorkflowTransition) =>
  route.isDefault && !route.conditionRuleJson;
const reject = (graph: WorkflowGraph, error: string): WorkflowGraphChange => ({ ...graph, error });
const routeTo = (
  fromStageId: string,
  toStageId: string,
  priority = 0
): AdmissionWorkflowTransition => ({
  id: crypto.randomUUID(),
  fromStageId,
  toStageId,
  priority,
  isDefault: true,
});

export function getSequentialWorkflowRepair(graph: WorkflowGraph) {
  const stages = orderedStages(graph.stages);
  if (
    !stages.length ||
    !stages[0].isEntryStage ||
    stages.filter((stage) => stage.isEntryStage).length !== 1 ||
    new Set(stages.map((stage) => stage.displayOrder)).size !== stages.length ||
    stages.slice(0, -1).some((stage) => stage.isTerminalStage) ||
    stages.some((stage) => !isApplicationStageType(stage.stageType)) ||
    graph.transitions.some((route) => !isPlainDefault(route))
  ) {
    return undefined;
  }
  const connections = stages.slice(0, -1).map((source, index) => {
    const destination = stages[index + 1];
    const outgoing = graph.transitions.filter((route) => route.fromStageId === source.id);
    const existing = outgoing.find((route) => route.toStageId === destination.id) ?? outgoing[0];
    return { source, destination, existing };
  });
  const missing = connections.filter(({ existing, destination }) => existing?.toStageId !== destination.id);
  if (!missing.length && graph.transitions.length === connections.length) return undefined;
  return { connections, missing };
}

export function repairSequentialWorkflow(graph: WorkflowGraph): WorkflowGraphChange {
  const repair = getSequentialWorkflowRepair(graph);
  if (!repair) return graph;
  return {
    stages: graph.stages,
    transitions: repair.connections.map(({ source, destination, existing }) =>
      existing ? { ...existing, toStageId: destination.id } : routeTo(source.id, destination.id)
    ),
  };
}

export function getWorkflowEntryForInsertion({ stages, transitions }: WorkflowGraph) {
  const entries = stages.filter((stage) => stage.isEntryStage);
  const entry = orderedStages(stages)[0];
  return entries.length === 1 &&
    entry?.isEntryStage &&
    !entry.isTerminalStage &&
    isApplicationStageType(entry.stageType) &&
    !transitions.some((route) => route.toStageId === entry.id)
    ? entry
    : undefined;
}

function canReach(transitions: AdmissionWorkflowTransition[], from: string, to: string) {
  const pending = [from];
  const visited = new Set<string>();
  while (pending.length) {
    const current = pending.pop()!;
    if (current === to) return true;
    if (!visited.has(current)) {
      visited.add(current);
      transitions
        .filter((route) => route.fromStageId === current)
        .forEach((route) => pending.push(route.toStageId));
    }
  }
  return false;
}

export function wouldCreateWorkflowCycle(
  route: Pick<AdmissionWorkflowTransition, 'id' | 'fromStageId' | 'toStageId'>,
  transitions: AdmissionWorkflowTransition[]
) {
  if (!route.fromStageId || !route.toStageId) return false;
  return canReach(
    transitions.filter((item) => !route.id || item.id !== route.id),
    route.toStageId,
    route.fromStageId
  );
}

export function summarizeWorkflowRouteCycles(
  graph: WorkflowGraph,
  issuesByStage: Record<string, AdmissionWorkflowValidationIssue[]>
) {
  const { stages, transitions } = graph;
  const ordered = orderedStages(stages);
  // Each loop has at least one connection back to an earlier or the same stage.
  const routes = transitions.flatMap((route) => {
    const source = stages.find((stage) => stage.id === route.fromStageId);
    const destination = stages.find((stage) => stage.id === route.toStageId);
    return source && destination && source.displayOrder >= destination.displayOrder &&
      wouldCreateWorkflowCycle(route, transitions)
      ? [{ route, source, destination }]
      : [];
  });
  if (!routes.length) return undefined;

  const finals = stages.filter((stage) => stage.isTerminalStage);
  const entry = stages.find((stage) => stage.isEntryStage);
  const [loop] = routes;
  const next = ordered[ordered.findIndex((stage) => stage.id === loop.source.id) + 1];
  // Suggest a repair only where a single usual route can connect the next stage
  // safely and restore access to the end of the journey.
  const suggestion =
    routes.length === 1 &&
    isPlainDefault(loop.route) &&
    next &&
    isApplicationStageType(next.stageType) &&
    !next.isEntryStage &&
    !transitions.some((route) => route.toStageId === next.id) &&
    !wouldCreateWorkflowCycle({ ...loop.route, toStageId: next.id }, transitions) &&
    finals.some((stage) => canReach(transitions, next.id, stage.id))
      ? next
      : undefined;
  const repaired = suggestion
    ? transitions.map((route) =>
        route.id === loop.route.id ? { ...route, toStageId: suggestion.id } : route
      )
    : null;

  const visibleIssues = Object.fromEntries(
    Object.entries(issuesByStage).map(([stageId, issues]) => [
      stageId,
      issues.filter((issue) => {
        if (issue.severity !== 0) return true;
        if (issue.code === 'Admissions.WorkflowTerminalUnreachable') {
          if (repaired) return !finals.some((stage) => canReach(repaired, stageId, stage.id));
          return !routes.some(({ source }) => canReach(transitions, stageId, source.id));
        }
        if (repaired && issue.code === 'Admissions.WorkflowUnreachableStage' && entry) {
          return !canReach(repaired, entry.id, stageId);
        }
        if (issue.code === 'Admissions.WorkflowOrphanStage' && stageId === suggestion?.id) {
          return false;
        }
        return true;
      }),
    ])
  );
  return { routes, suggestion, issuesByStage: visibleIssues };
}

export function suggestIncomingWorkflowRoute(
  graph: WorkflowGraph,
  destination: AdmissionWorkflowStage
): AdmissionWorkflowTransition | undefined {
  const { stages, transitions } = graph;
  const entry = stages.find((stage) => stage.isEntryStage);
  if (!entry || destination.isEntryStage || !isApplicationStageType(destination.stageType))
    return undefined;
  const source = orderedStages(stages)
    .reverse()
    .find(
      (stage) =>
        stage.id !== destination.id &&
        !stage.isTerminalStage &&
        isApplicationStageType(stage.stageType) &&
        canReach(transitions, entry.id, stage.id) &&
        !canReach(transitions, destination.id, stage.id) &&
        !transitions.some(
          (route) =>
            route.fromStageId === stage.id &&
            (route.isDefault || route.toStageId === destination.id)
        )
    );
  if (!source) return undefined;
  const priority =
    Math.max(
      -1,
      ...transitions
        .filter((route) => route.fromStageId === source.id)
        .map((route) => route.priority)
    ) + 1;
  // An empty ID opens the existing route editor as a new route. Saving remains explicit.
  return { id: '', fromStageId: source.id, toStageId: destination.id, priority, isDefault: true };
}

export function summarizeWorkflowRouteGap(
  graph: WorkflowGraph,
  issuesByStage: Record<string, AdmissionWorkflowValidationIssue[]>
) {
  const { stages, transitions } = graph;
  const entry = stages.filter((stage) => stage.isEntryStage);
  const orphan = stages.filter((stage) =>
    issuesByStage[stage.id]?.some((issue) => issue.code === 'Admissions.WorkflowOrphanStage')
  );
  const deadEnd = stages.filter((stage) =>
    issuesByStage[stage.id]?.some((issue) => issue.code === 'Admissions.WorkflowDeadEndStage')
  );
  if (entry.length !== 1 || orphan.length !== 1 || deadEnd.length !== 1) return undefined;
  const route = suggestIncomingWorkflowRoute(graph, orphan[0]);
  if (!route || route.fromStageId !== deadEnd[0].id) return undefined;

  // Group only errors that this particular connection would resolve. The server
  // result remains authoritative and independent configuration errors stay visible.
  const repaired = [...transitions, route];
  const finals = stages.filter((stage) => stage.isTerminalStage);
  const visibleIssues = Object.fromEntries(
    Object.entries(issuesByStage).map(([stageId, issues]) => [
      stageId,
      issues.filter((issue) => {
        if (issue.severity !== 0) return true;
        if (issue.code === 'Admissions.WorkflowDeadEndStage') return stageId !== route.fromStageId;
        if (issue.code === 'Admissions.WorkflowUnreachableStage')
          return !canReach(repaired, entry[0].id, stageId);
        if (issue.code === 'Admissions.WorkflowTerminalUnreachable')
          return !finals.some((stage) => canReach(repaired, stageId, stage.id));
        return true;
      }),
    ])
  );
  return { route, issuesByStage: visibleIssues };
}

export function insertWorkflowStage(
  graph: WorkflowGraph,
  stage: AdmissionWorkflowStage,
  afterStageId?: string
): WorkflowGraphChange {
  const { stages, transitions } = graph;
  if (stages.some((item) => item.id === stage.id))
    return reject(graph, 'This stage already belongs to the journey.');
  if (!isApplicationStageType(stage.stageType))
    return reject(graph, 'Choose a supported admission stage type.');
  const isTerminalStage =
    stage.stageType === 7 && isLastWorkflowStage(stages, stage.id, afterStageId);
  if (!stages.length)
    return {
      stages: [{ ...stage, displayOrder: 0, isEntryStage: true, isTerminalStage }],
      transitions,
    };
  const ordered = orderedStages(stages);
  if (afterStageId === WORKFLOW_START_POSITION) {
    const entry = getWorkflowEntryForInsertion(graph);
    if (!entry) return reject(graph, 'The journey needs one first stage with no incoming paths.');
    return {
      stages: normalizeOrder([
        { ...stage, isEntryStage: true, isTerminalStage: false },
        ...ordered.map((item) => (item.id === entry.id ? { ...item, isEntryStage: false } : item)),
      ]),
      transitions: [...transitions, routeTo(stage.id, entry.id)],
    };
  }
  const source = ordered.find((item) => item.id === afterStageId);
  if (!source) return reject(graph, 'Choose where to insert this stage.');
  if (!isApplicationStageType(source.stageType))
    return reject(graph, 'Replace the retired stage before inserting a stage beside it.');
  if (source.isTerminalStage) return insertBeforeTerminal(graph, stage, source, ordered);
  const defaults = transitions.filter(
    (route) => route.fromStageId === source.id && route.isDefault
  );
  if (defaults.length > 1 || defaults.some((route) => !isPlainDefault(route))) {
    return reject(
      graph,
      'The selected stage has an ambiguous or historical usual path. Review its routes before inserting.'
    );
  }
  const existing = defaults[0];
  const following = ordered[ordered.findIndex((item) => item.id === source.id) + 1];
  const destination = existing
    ? stages.find((item) => item.id === existing.toStageId)
    : following &&
        !following.isEntryStage &&
        !transitions.some((route) => route.toStageId === following.id)
      ? following
      : undefined;
  if (
    existing &&
    (!destination ||
      !isApplicationStageType(destination.stageType) ||
      destination.isEntryStage ||
      destination.id === source.id ||
      canReach(transitions, destination.id, source.id))
  ) {
    return reject(
      graph,
      'The selected usual path cannot be safely split. Review its destination before inserting.'
    );
  }
  const nextDestination =
    destination &&
    isApplicationStageType(destination.stageType) &&
    !canReach(transitions, destination.id, source.id)
      ? destination
      : undefined;
  if (isTerminalStage && nextDestination)
    return reject(
      graph,
      'Choose an insertion position with no following path for the final stage.'
    );
  const newStage = { ...stage, isEntryStage: false, isTerminalStage };
  const result = [...ordered];
  result.splice(ordered.findIndex((item) => item.id === source.id) + 1, 0, newStage);
  const first = existing
    ? { ...existing, toStageId: stage.id }
    : routeTo(
        source.id,
        stage.id,
        Math.max(
          -1,
          ...transitions
            .filter((route) => route.fromStageId === source.id)
            .map((route) => route.priority)
        ) + 1
      );
  return {
    stages: normalizeOrder(result),
    transitions: [
      ...(existing
        ? transitions.map((route) => (route.id === existing.id ? first : route))
        : [...transitions, first]),
      ...(nextDestination ? [routeTo(stage.id, nextDestination.id)] : []),
    ],
  };
}

export function updateWorkflowStage(
  graph: WorkflowGraph,
  current: AdmissionWorkflowStage,
  stage: AdmissionWorkflowStage
): WorkflowGraphChange {
  const isLastStage = isLastWorkflowStage(graph.stages, current.id);
  if (isLastStage && current.stageType === 7 && current.isTerminalStage && stage.stageType !== 7)
    return reject(graph, FINAL_DECISION_REPLACEMENT);
  const isTerminalStage = isLastStage && stage.stageType === 7;
  if (isTerminalStage && graph.transitions.some((route) => route.fromStageId === current.id))
    return reject(graph, FINAL_DECISION_HAS_ROUTES);

  return {
    stages: graph.stages.map((item) => {
      if (item.id === current.id)
        return { ...stage, displayOrder: current.displayOrder, isTerminalStage };
      return stage.isEntryStage && item.isEntryStage ? { ...item, isEntryStage: false } : item;
    }),
    transitions: graph.transitions,
  };
}

function insertBeforeTerminal(
  graph: WorkflowGraph,
  stage: AdmissionWorkflowStage,
  terminal: AdmissionWorkflowStage,
  ordered: AdmissionWorkflowStage[]
): WorkflowGraphChange {
  const incoming = graph.transitions.filter((route) => route.toStageId === terminal.id);
  if (
    graph.transitions.some((route) => route.fromStageId === terminal.id) ||
    incoming.length > 1 ||
    incoming.some((route) => !isPlainDefault(route))
  ) {
    return reject(
      graph,
      'This ending stage cannot be safely expanded. Review its connected paths first.'
    );
  }
  const previous = incoming[0] && graph.stages.find((item) => item.id === incoming[0].fromStageId);
  if (
    (!incoming.length && !terminal.isEntryStage) ||
    (incoming.length &&
      (!previous ||
        !isApplicationStageType(previous.stageType) ||
        previous.isTerminalStage ||
        terminal.isEntryStage ||
        canReach(graph.transitions, terminal.id, previous.id)))
  ) {
    return reject(
      graph,
      'The ending stage needs one usual incoming path before inserting a stage.'
    );
  }
  const inserted = { ...stage, isEntryStage: terminal.isEntryStage, isTerminalStage: false };
  const result = ordered.map((item) =>
    item.id === terminal.id ? { ...item, isEntryStage: false } : item
  );
  result.splice(
    ordered.findIndex((item) => item.id === terminal.id),
    0,
    inserted
  );
  return {
    stages: normalizeOrder(result),
    transitions: [
      ...graph.transitions.map((route) =>
        route.id === incoming[0]?.id ? { ...route, toStageId: stage.id } : route
      ),
      routeTo(stage.id, terminal.id),
    ],
  };
}

export function duplicateWorkflowStage(graph: WorkflowGraph, stageId: string): WorkflowGraphChange {
  const source = graph.stages.find((stage) => stage.id === stageId);
  if (!source) return reject(graph, 'The stage is no longer available.');
  const copies = duplicateStage(orderedStages(graph.stages), stageId);
  const copy = copies.find((stage) => !graph.stages.some((item) => item.id === stage.id));
  return copy
    ? insertWorkflowStage(graph, copy, stageId)
    : reject(graph, 'The stage could not be duplicated.');
}

export function removeWorkflowStage(graph: WorkflowGraph, stageId: string): WorkflowGraphChange {
  const { stages, transitions } = graph;
  const stage = stages.find((item) => item.id === stageId);
  if (!stage) return reject(graph, 'The stage is no longer available.');
  const incoming = transitions.filter((route) => route.toStageId === stageId);
  const outgoing = transitions.filter((route) => route.fromStageId === stageId);
  if (
    !isApplicationStageType(stage.stageType) ||
    [...incoming, ...outgoing].some((route) => !isPlainDefault(route)) ||
    incoming.length > 1 ||
    outgoing.length > 1
  ) {
    return reject(
      graph,
      'This stage has historical or branching paths. Keep it until those paths can be reviewed safely.'
    );
  }
  const remaining = orderedStages(stages).filter((item) => item.id !== stageId);
  const lastRemaining = remaining.at(-1);
  const replacement =
    lastRemaining?.stageType === 7 && lastRemaining.id === incoming[0]?.fromStageId
      ? lastRemaining
      : undefined;
  if (!remaining.length)
    return {
      stages: [],
      transitions: transitions.filter(
        (route) => route.fromStageId !== stageId && route.toStageId !== stageId
      ),
    };
  const previous = incoming[0] && remaining.find((item) => item.id === incoming[0].fromStageId);
  const next = outgoing[0] && remaining.find((item) => item.id === outgoing[0].toStageId);
  if (
    (incoming.length &&
      (!previous || !isApplicationStageType(previous.stageType) || previous.isTerminalStage)) ||
    (outgoing.length && (!next || !isApplicationStageType(next.stageType)))
  ) {
    return reject(
      graph,
      'A connected path references an unavailable stage. Review the journey before removing this stage.'
    );
  }
  const kept = transitions.filter(
    (route) => route.fromStageId !== stageId && route.toStageId !== stageId
  );
  if (
    stage.isEntryStage &&
    (!next ||
      incoming.length ||
      remaining.some((item) => item.isEntryStage) ||
      kept.some((route) => route.toStageId === next.id))
  ) {
    return reject(graph, 'Choose a single supported next stage before removing the entry stage.');
  }
  if (
    stage.isTerminalStage &&
    (outgoing.length || (previous && kept.some((route) => route.fromStageId === previous.id)))
  ) {
    return reject(
      graph,
      'This ending stage cannot be removed while its predecessor has another path.'
    );
  }
  if (
    previous &&
    next &&
    (next.isEntryStage ||
      previous.id === next.id ||
      kept.some((route) => route.fromStageId === previous.id && route.toStageId === next.id) ||
      canReach(kept, next.id, previous.id))
  ) {
    return reject(
      graph,
      'Removing this stage would create a duplicate or circular path. Review its connected paths first.'
    );
  }
  return {
    stages: normalizeOrder(
      remaining.map((item) => ({
        ...item,
        ...(stage.isEntryStage && item.id === next?.id ? { isEntryStage: true } : {}),
        ...(stage.isTerminalStage && item.id === replacement?.id ? { isTerminalStage: true } : {}),
      }))
    ),
    transitions: previous && next ? [...kept, { ...incoming[0], toStageId: next.id }] : kept,
  };
}
