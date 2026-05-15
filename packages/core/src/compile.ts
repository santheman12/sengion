import type { Expr, Flow, Predicate, PublishedFlowBundle, TerminalId } from './types';

export function compileFlow<TPayload>(flow: Flow<TPayload>): PublishedFlowBundle<TPayload> {
  return {
    flow,
    topologicalOrder: topologicalOrder(flow),
    staticBranches: staticBranches(flow),
    expressionDeps: expressionDeps(flow)
  };
}

function topologicalOrder<TPayload>(flow: Flow<TPayload>): string[] {
  const terminals = new Set<TerminalId>(flow.terminals);
  const nodeIds = Object.keys(flow.nodes);
  const inDegree = Object.fromEntries(nodeIds.map(id => [id, 0]));
  const adj = Object.fromEntries(nodeIds.map(id => [id, [] as string[]]));

  for (const transition of flow.transitions) {
    if (terminals.has(transition.to) || !flow.nodes[transition.from] || !flow.nodes[transition.to]) {
      continue;
    }

    adj[transition.from]?.push(transition.to);
    inDegree[transition.to] = (inDegree[transition.to] ?? 0) + 1;
  }

  const queue = nodeIds.filter(id => inDegree[id] === 0);
  const order: string[] = [];

  while (queue.length > 0) {
    const id = queue.shift();
    if (!id) {
      continue;
    }

    order.push(id);

    for (const next of adj[id] ?? []) {
      inDegree[next] = (inDegree[next] ?? 0) - 1;
      if (inDegree[next] === 0) {
        queue.push(next);
      }
    }
  }

  return order;
}

function staticBranches<TPayload>(flow: Flow<TPayload>): Record<string, Record<string, string>> {
  const terminals = new Set<TerminalId>(flow.terminals);
  const branches: Record<string, Record<string, string>> = {};

  for (const transition of flow.transitions) {
    const branch = simpleLiteralBranch(transition.condition);
    if (!branch || terminals.has(transition.to)) {
      continue;
    }

    const nodeBranches = (branches[transition.from] ??= {});
    nodeBranches[String(branch.value)] = transition.to;
  }

  return branches;
}

function simpleLiteralBranch(predicate: Predicate | null): { nodeId: string; value: unknown } | null {
  if (predicate?.op !== 'eq') {
    return null;
  }

  const leftRef = refLiteralPair(predicate.left, predicate.right);
  if (leftRef) {
    return leftRef;
  }

  return refLiteralPair(predicate.right, predicate.left);
}

function refLiteralPair(maybeRef: Expr, maybeLiteral: Expr): { nodeId: string; value: unknown } | null {
  if (maybeRef.kind === 'ref' && maybeLiteral.kind === 'literal') {
    return { nodeId: maybeRef.nodeId, value: maybeLiteral.value };
  }

  return null;
}

function expressionDeps<TPayload>(flow: Flow<TPayload>): Record<string, string[]> {
  const deps: Record<string, string[]> = {};

  for (const [nodeId, node] of Object.entries(flow.nodes)) {
    if (!node.guard) {
      continue;
    }

    deps[nodeId] = [...collectPredicateDeps(node.guard)];
  }

  return deps;
}

function collectPredicateDeps(predicate: Predicate): Set<string> {
  const deps = new Set<string>();

  switch (predicate.op) {
    case 'eq':
    case 'neq':
    case 'gt':
    case 'gte':
    case 'lt':
    case 'lte':
    case 'contains':
      collectExprDeps(predicate.left, deps);
      collectExprDeps(predicate.right, deps);
      break;
    case 'answered':
      deps.add(predicate.nodeId);
      break;
    case 'and':
    case 'or':
      for (const operand of predicate.operands) {
        for (const dep of collectPredicateDeps(operand)) {
          deps.add(dep);
        }
      }
      break;
    case 'not':
      for (const dep of collectPredicateDeps(predicate.operand)) {
        deps.add(dep);
      }
      break;
  }

  return deps;
}

function collectExprDeps(expr: Expr, deps: Set<string>): void {
  switch (expr.kind) {
    case 'ref':
      deps.add(expr.nodeId);
      break;
    case 'computed':
      deps.add(expr.key);
      break;
    case 'literal':
      break;
  }
}
