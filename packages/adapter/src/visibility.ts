import { evaluate, type Context } from 'sengion';
import type { CompiledCompositeFlow, CompositeSessionState, StepItem } from './types';

export function getVisibleItems<TItemPayload = unknown>(
  compiled: CompiledCompositeFlow<unknown, TItemPayload>,
  session: CompositeSessionState,
  stepId: string = session.currentId,
  draftValues: Context = {}
): StepItem<TItemPayload>[] {
  const step = compiled.definition.steps[stepId];
  if (!step) {
    return [];
  }

  const context = { ...session.context, ...draftValues };
  return step.items.filter(item => !item.guard || evaluate(item.guard, context));
}
