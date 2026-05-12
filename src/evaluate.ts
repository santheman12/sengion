import type { Context, Expr, Predicate } from './types';

export function evaluate(pred: Predicate, context: Context): boolean {
  switch (pred.op) {
    case 'eq':
      return resolveExpr(pred.left, context) === resolveExpr(pred.right, context);
    case 'neq':
      return resolveExpr(pred.left, context) !== resolveExpr(pred.right, context);
    case 'gt':
      return Number(resolveExpr(pred.left, context)) > Number(resolveExpr(pred.right, context));
    case 'gte':
      return Number(resolveExpr(pred.left, context)) >= Number(resolveExpr(pred.right, context));
    case 'lt':
      return Number(resolveExpr(pred.left, context)) < Number(resolveExpr(pred.right, context));
    case 'lte':
      return Number(resolveExpr(pred.left, context)) <= Number(resolveExpr(pred.right, context));
    case 'contains': {
      const left = resolveExpr(pred.left, context);
      return Array.isArray(left) && left.includes(resolveExpr(pred.right, context));
    }
    case 'answered':
      return context[pred.nodeId] != null;
    case 'and':
      return pred.operands.every(operand => evaluate(operand, context));
    case 'or':
      return pred.operands.some(operand => evaluate(operand, context));
    case 'not':
      return !evaluate(pred.operand, context);
  }
}

export function resolveExpr(expr: Expr, context: Context): unknown {
  switch (expr.kind) {
    case 'literal':
      return expr.value;
    case 'ref':
      return context[expr.nodeId] ?? null;
    case 'computed':
      return context[expr.key] ?? null;
  }
}
