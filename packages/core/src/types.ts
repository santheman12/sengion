export type ComparisonOperator = 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte';

export type Expr =
  | { kind: 'ref'; key: string }
  | { kind: 'literal'; value: unknown }
  | { kind: 'computed'; key: string };

export type Predicate =
  | { op: ComparisonOperator; left: Expr; right: Expr }
  | { op: 'and' | 'or'; operands: Predicate[] }
  | { op: 'not'; operand: Predicate }
  | { op: 'contains'; left: Expr; right: Expr }
  | { op: 'answered'; key: string };

export interface Node<TPayload = unknown> {
  id: string;
  payload: TPayload;
  guard?: Predicate;
}

export interface Transition {
  from: string;
  to: string;
  condition: Predicate | null;
  priority: number;
}

export type TerminalId = '__END__' | '__SCREEN_OUT__' | '__QUOTA_FULL__' | string;

export interface Flow<TPayload = unknown> {
  id: string;
  version: number;
  nodes: Record<string, Node<TPayload>>;
  transitions: Transition[];
  entryId: string;
  terminals: Iterable<TerminalId>;
}

export type Context = Record<string, unknown>;

export interface SessionState {
  flowId: string;
  flowVersion: number;
  context: Context;
  path: string[];
  currentId: string;
  status: 'active' | 'terminal';
  terminalId?: TerminalId;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

export type ValidationError =
  | { type: 'CYCLE'; nodes: string[] }
  | { type: 'ORPHAN_NODE'; nodeId: string }
  | { type: 'DEAD_END'; nodeId: string }
  | { type: 'MISSING_NODE'; nodeId: string; referencedBy: string }
  | { type: 'MISSING_DEFAULT'; nodeId: string }
  | { type: 'MISSING_ENTRY'; nodeId: string }
  | { type: 'DUPLICATE_PRIORITY'; nodeId: string; priority: number }
  | { type: 'UNKNOWN_PREDICATE_REF'; key: string; referencedBy: string };

export interface ValidationOptions {
  contextKeys?: Iterable<string>;
}

export interface PublishedFlowBundle<TPayload = unknown> {
  flow: Flow<TPayload>;
  topologicalOrder: string[];
  staticBranches: Record<string, Record<string, string>>;
  expressionDeps: Record<string, string[]>;
}
