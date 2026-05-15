import { FlowEngine, type Context } from 'sengion';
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
