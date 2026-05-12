import type { Flow, TerminalId, ValidationError, ValidationResult } from './types';

export function validateFlow<TPayload>(flow: Flow<TPayload>): ValidationResult {
  const errors: ValidationError[] = [];
  const nodeIds = Object.keys(flow.nodes);
  const terminals = new Set<TerminalId>(flow.terminals);

  const inDegree: Record<string, number> = {};
  const adj: Record<string, string[]> = {};

  for (const id of nodeIds) {
    inDegree[id] = 0;
    adj[id] = [];
  }

  for (const transition of flow.transitions) {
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
