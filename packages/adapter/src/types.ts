import type { Flow, Predicate, SessionState, TerminalId, Transition } from 'sengion';

export interface CompositeFlow<TStepPayload = unknown, TItemPayload = unknown> {
  id: string;
  version: number;
  entryStepId: string;
  steps: Record<string, Step<TStepPayload, TItemPayload>>;
  transitions: Transition[];
  terminals: Iterable<TerminalId>;
  computedKeys?: string[];
}

export interface Step<TStepPayload = unknown, TItemPayload = unknown> {
  id: string;
  payload: TStepPayload;
  items: StepItem<TItemPayload>[];
  guard?: Predicate;
}

export interface StepItem<TPayload = unknown> {
  id: string;
  payload: TPayload;
  guard?: Predicate;
}

export interface CompiledCompositeFlow<TStepPayload = unknown, TItemPayload = unknown> {
  definition: CompositeFlow<TStepPayload, TItemPayload>;
  flow: Flow<Step<TStepPayload, TItemPayload>>;
}

export type CompositeSessionState = SessionState;
