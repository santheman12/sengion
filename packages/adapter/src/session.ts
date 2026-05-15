import { FlowEngine, NodeNotInPathError, type Context } from 'sengion';
import type { CompiledCompositeFlow, CompositeSessionState } from './types';

export function createCompositeSession(compiled: CompiledCompositeFlow): CompositeSessionState {
  return new FlowEngine(compiled.flow).createSession();
}

export function advanceStep(
  compiled: CompiledCompositeFlow,
  session: CompositeSessionState,
  values: Context
): CompositeSessionState {
  return new FlowEngine(compiled.flow).commitAndAdvance(session, values);
}

export function reviseStep(
  compiled: CompiledCompositeFlow,
  session: CompositeSessionState,
  stepId: string,
  values: Context
): CompositeSessionState {
  const idx = session.path.indexOf(stepId);
  if (idx === -1) {
    throw new NodeNotInPathError(stepId);
  }

  const retainedPath = session.path.slice(0, idx + 1);
  const currentStepItemIds = new Set(compiled.definition.steps[stepId]?.items.map(item => item.id) ?? []);
  const retainedStepIds = new Set(retainedPath);
  const retainedItemIds = new Set(
    [...retainedStepIds].flatMap(id => compiled.definition.steps[id]?.items.map(item => item.id) ?? [])
  );

  const retainedContext = Object.fromEntries(
    Object.entries(session.context).filter(
      ([key]) => retainedItemIds.has(key) && !currentStepItemIds.has(key)
    )
  );

  return new FlowEngine(compiled.flow).commitAndAdvance(
    {
      flowId: session.flowId,
      flowVersion: session.flowVersion,
      path: retainedPath,
      currentId: stepId,
      context: retainedContext,
      status: 'active'
    },
    values
  );
}

export function reviseItem(
  compiled: CompiledCompositeFlow,
  session: CompositeSessionState,
  stepId: string,
  itemId: string,
  value: unknown
): CompositeSessionState {
  const step = compiled.definition.steps[stepId];
  const stepValues = Object.fromEntries(
    (step?.items ?? []).map(item => [item.id, session.context[item.id] ?? null])
  );

  return reviseStep(compiled, session, stepId, { ...stepValues, [itemId]: value });
}
