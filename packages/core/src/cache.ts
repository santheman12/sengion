import { evaluate as defaultEvaluate } from './evaluate';
import type { Context, Predicate } from './types';

type GuardEvaluator = (guard: Predicate, context: Context) => boolean;

interface GuardCacheEntry {
  value: boolean;
  snapshot: Context;
}

export class GuardCache {
  readonly #cache = new Map<string, GuardCacheEntry>();

  evaluate(
    nodeId: string,
    guard: Predicate,
    context: Context,
    deps: string[],
    evaluator: GuardEvaluator = defaultEvaluate
  ): boolean {
    const cached = this.#cache.get(nodeId);
    if (cached && deps.every(dep => cached.snapshot[dep] === context[dep])) {
      return cached.value;
    }

    const value = evaluator(guard, context);
    this.#cache.set(nodeId, {
      value,
      snapshot: Object.fromEntries(deps.map(dep => [dep, context[dep]]))
    });

    return value;
  }

  clear(nodeId?: string): void {
    if (nodeId) {
      this.#cache.delete(nodeId);
      return;
    }

    this.#cache.clear();
  }
}
