import type { CompiledCompositeFlow, CompositeFlow } from './types';

export function compileCompositeFlow<TStepPayload = unknown, TItemPayload = unknown>(
  definition: CompositeFlow<TStepPayload, TItemPayload>
): CompiledCompositeFlow<TStepPayload, TItemPayload> {
  return {
    definition,
    flow: {
      id: definition.id,
      version: definition.version,
      entryId: definition.entryStepId,
      terminals: definition.terminals,
      transitions: definition.transitions,
      nodes: Object.fromEntries(
        Object.entries(definition.steps).map(([id, step]) => {
          const node = {
            id,
            payload: step
          };

          return [id, step.guard ? { ...node, guard: step.guard } : node];
        })
      )
    }
  };
}
