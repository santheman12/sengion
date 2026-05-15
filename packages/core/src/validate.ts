import type {
  Expr,
  Flow,
  Predicate,
  TerminalId,
  ValidationError,
  ValidationOptions,
  ValidationResult
} from './types';

export function validateFlow<TPayload>(
  flow: Flow<TPayload>,
  options: ValidationOptions = {}
): ValidationResult {
  const errors: ValidationError[] = [];
  const nodeIds = Object.keys(flow.nodes);
  const nodeIdSet = new Set(nodeIds);
  const knownContextKeys = new Set([...nodeIds, ...(options.contextKeys ?? [])]);
  const terminals = new Set<TerminalId>(flow.terminals);

  if (!nodeIdSet.has(flow.entryId)) {
    errors.push({ type: 'MISSING_ENTRY', nodeId: flow.entryId });
  }

  const inDegree: Record<string, number> = {};
  const adj: Record<string, string[]> = {};

  for (const id of nodeIds) {
    inDegree[id] = 0;
    adj[id] = [];
  }

  for (const transition of flow.transitions) {
    collectPredicateRefErrors(transition.condition, transition.from, knownContextKeys, errors);

    if (!flow.nodes[transition.from]) {
      errors.push({ type: 'MISSING_NODE', nodeId: transition.from, referencedBy: transition.from });
      continue;
    }

    if (terminals.has(transition.to)) {
      continue;
    }

    if (!flow.nodes[transition.to]) {
      errors.push({ type: 'MISSING_NODE', nodeId: transition.to, referencedBy: transition.from });
      continue;
    }

    adj[transition.from]?.push(transition.to);
    inDegree[transition.to] = (inDegree[transition.to] ?? 0) + 1;
  }

  const queue = nodeIds.filter(id => inDegree[id] === 0);
  const processed: string[] = [];

  while (queue.length > 0) {
    const node = queue.shift();
    if (!node) {
      continue;
    }

    processed.push(node);

    for (const next of adj[node] ?? []) {
      inDegree[next] = (inDegree[next] ?? 0) - 1;
      if (inDegree[next] === 0) {
        queue.push(next);
      }
    }
  }

  const processedSet = new Set(processed);
  const cycleNodes = nodeIds.filter(id => !processedSet.has(id));
  if (cycleNodes.length > 0) {
    errors.push({ type: 'CYCLE', nodes: cycleNodes });
  }

  const visited = new Set<string>();
  const bfsQueue = flow.nodes[flow.entryId] ? [flow.entryId] : [];

  while (bfsQueue.length > 0) {
    const id = bfsQueue.shift();
    if (!id || visited.has(id)) {
      continue;
    }

    visited.add(id);

    for (const transition of flow.transitions) {
      if (transition.from === id && !terminals.has(transition.to) && flow.nodes[transition.to]) {
        bfsQueue.push(transition.to);
      }
    }
  }

  for (const id of nodeIds) {
    if (!visited.has(id)) {
      errors.push({ type: 'ORPHAN_NODE', nodeId: id });
    }
  }

  for (const id of nodeIds) {
    const outgoing = flow.transitions.filter(transition => transition.from === id);
    const seenPriorities = new Set<number>();

    for (const transition of outgoing) {
      if (seenPriorities.has(transition.priority)) {
        errors.push({ type: 'DUPLICATE_PRIORITY', nodeId: id, priority: transition.priority });
      }
      seenPriorities.add(transition.priority);
    }

    if (outgoing.length === 0) {
      errors.push({ type: 'DEAD_END', nodeId: id });
    }

    const defaultCount = outgoing.filter(transition => transition.condition === null).length;
    if (outgoing.length > 1 && defaultCount !== 1) {
      errors.push({ type: 'MISSING_DEFAULT', nodeId: id });
    }
  }

  return { valid: errors.length === 0, errors };
}

function collectPredicateRefErrors(
  predicate: Predicate | null,
  referencedBy: string,
  contextKeys: ReadonlySet<string>,
  errors: ValidationError[]
): void {
  if (!predicate) {
    return;
  }

  switch (predicate.op) {
    case 'eq':
    case 'neq':
    case 'gt':
    case 'gte':
    case 'lt':
    case 'lte':
    case 'contains':
      collectExprRefError(predicate.left, referencedBy, contextKeys, errors);
      collectExprRefError(predicate.right, referencedBy, contextKeys, errors);
      break;
    case 'answered':
      if (!contextKeys.has(predicate.key)) {
        errors.push({ type: 'UNKNOWN_PREDICATE_REF', key: predicate.key, referencedBy });
      }
      break;
    case 'and':
    case 'or':
      for (const operand of predicate.operands) {
        collectPredicateRefErrors(operand, referencedBy, contextKeys, errors);
      }
      break;
    case 'not':
      collectPredicateRefErrors(predicate.operand, referencedBy, contextKeys, errors);
      break;
  }
}

function collectExprRefError(
  expr: Expr,
  referencedBy: string,
  contextKeys: ReadonlySet<string>,
  errors: ValidationError[]
): void {
  if (expr.kind === 'ref' && !contextKeys.has(expr.key)) {
    errors.push({ type: 'UNKNOWN_PREDICATE_REF', key: expr.key, referencedBy });
  }
}
