import type { Expr, Predicate, ValidationError } from 'sengion';
import { validateFlow } from 'sengion';
import { compileCompositeFlow } from './compile';
import type { CompositeFlow } from './types';

export interface CompositeValidationResult {
  valid: boolean;
  errors: CompositeValidationError[];
}

export type CompositeValidationError =
  | { type: 'MISSING_ENTRY_STEP'; stepId: string }
  | { type: 'DUPLICATE_ITEM_ID'; stepId: string; itemId: string }
  | { type: 'UNKNOWN_ITEM_REF'; key: string; referencedBy: string }
  | { type: 'CORE_VALIDATION_ERROR'; error: ValidationError };

export function validateCompositeFlow<TStepPayload, TItemPayload>(
  definition: CompositeFlow<TStepPayload, TItemPayload>
): CompositeValidationResult {
  const errors: CompositeValidationError[] = [];
  const stepIds = new Set(Object.keys(definition.steps));
  const itemIds = new Set<string>();
  const duplicateItemIds = new Set<string>();

  if (!stepIds.has(definition.entryStepId)) {
    errors.push({ type: 'MISSING_ENTRY_STEP', stepId: definition.entryStepId });
  }

  for (const step of Object.values(definition.steps)) {
    for (const item of step.items) {
      if (itemIds.has(item.id)) {
        duplicateItemIds.add(item.id);
        errors.push({ type: 'DUPLICATE_ITEM_ID', stepId: step.id, itemId: item.id });
      }

      itemIds.add(item.id);
    }
  }

  const computedKeys = new Set(definition.computedKeys ?? []);
  const knownKeys = new Set([...itemIds, ...computedKeys]);

  for (const step of Object.values(definition.steps)) {
    collectPredicateRefErrors(step.guard, step.id, knownKeys, errors);

    for (const item of step.items) {
      if (duplicateItemIds.has(item.id)) {
        continue;
      }

      collectPredicateRefErrors(item.guard, `${step.id}.${item.id}`, knownKeys, errors);
    }
  }

  const compiled = compileCompositeFlow(definition);
  const coreValidation = validateFlow(compiled.flow, {
    contextKeys: [...itemIds, ...computedKeys]
  });

  for (const error of coreValidation.errors) {
    errors.push({ type: 'CORE_VALIDATION_ERROR', error });
  }

  return { valid: errors.length === 0, errors };
}

function collectPredicateRefErrors(
  predicate: Predicate | undefined | null,
  referencedBy: string,
  knownKeys: ReadonlySet<string>,
  errors: CompositeValidationError[]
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
      collectExprRefError(predicate.left, referencedBy, knownKeys, errors);
      collectExprRefError(predicate.right, referencedBy, knownKeys, errors);
      break;
    case 'answered':
      if (!knownKeys.has(predicate.key)) {
        errors.push({ type: 'UNKNOWN_ITEM_REF', key: predicate.key, referencedBy });
      }
      break;
    case 'and':
    case 'or':
      for (const operand of predicate.operands) {
        collectPredicateRefErrors(operand, referencedBy, knownKeys, errors);
      }
      break;
    case 'not':
      collectPredicateRefErrors(predicate.operand, referencedBy, knownKeys, errors);
      break;
  }
}

function collectExprRefError(
  expr: Expr,
  referencedBy: string,
  knownKeys: ReadonlySet<string>,
  errors: CompositeValidationError[]
): void {
  if (expr.kind === 'ref' && !knownKeys.has(expr.key)) {
    errors.push({ type: 'UNKNOWN_ITEM_REF', key: expr.key, referencedBy });
  }
}
