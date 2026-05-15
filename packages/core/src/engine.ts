import { evaluate } from './evaluate';
import {
  CurrentNodeMissingError,
  NoMatchingTransitionError,
  NodeNotInPathError,
  SessionTerminatedError
} from './errors';
import type { Context, Flow, Node, SessionState, TerminalId } from './types';

export class FlowEngine<TPayload = unknown> {
  readonly #flow: Flow<TPayload>;
  readonly #terminals: ReadonlySet<TerminalId>;

  constructor(flow: Flow<TPayload>) {
    this.#flow = flow;
    this.#terminals = new Set(flow.terminals);
  }

  createSession(): SessionState {
    return {
      flowId: this.#flow.id,
      flowVersion: this.#flow.version,
      context: {},
      path: [this.#flow.entryId],
      currentId: this.#flow.entryId,
      status: 'active'
    };
  }

  advance(session: SessionState, event: unknown): SessionState {
    if (session.status === 'terminal') {
      throw new SessionTerminatedError();
    }

    return this.advanceFromCommittedContext({
      ...session,
      context: { ...session.context, [session.currentId]: event }
    });
  }

  commitAndAdvance(session: SessionState, values: Context): SessionState {
    if (session.status === 'terminal') {
      throw new SessionTerminatedError();
    }

    return this.advanceFromCommittedContext({
      ...session,
      context: { ...session.context, ...values }
    });
  }

  private advanceFromCommittedContext(next: SessionState): SessionState {
    const outgoing = this.#flow.transitions
      .filter(transition => transition.from === next.currentId)
      .sort((a, b) => a.priority - b.priority);

    for (const transition of outgoing) {
      if (transition.condition === null || evaluate(transition.condition, next.context)) {
        if (this.#terminals.has(transition.to)) {
          return { ...next, status: 'terminal', terminalId: transition.to };
        }

        return {
          ...next,
          path: [...next.path, transition.to],
          currentId: transition.to
        };
      }
    }

    throw new NoMatchingTransitionError(next.currentId);
  }

  revise(session: SessionState, nodeId: string, newEvent: unknown): SessionState {
    const idx = session.path.indexOf(nodeId);
    if (idx === -1) {
      throw new NodeNotInPathError(nodeId);
    }

    const newPath = session.path.slice(0, idx + 1);
    const pathSet = new Set(newPath);
    const newContext = Object.fromEntries(
      Object.entries(session.context).filter(([key]) => pathSet.has(key))
    );

    const revised: SessionState = {
      flowId: session.flowId,
      flowVersion: session.flowVersion,
      path: newPath,
      currentId: nodeId,
      context: newContext,
      status: 'active'
    };

    return this.advance(revised, newEvent);
  }

  injectContext(session: SessionState, values: Context): SessionState {
    return {
      ...session,
      context: { ...session.context, ...values }
    };
  }

  isVisible(session: SessionState, nodeId: string): boolean {
    const node = this.#flow.nodes[nodeId];
    if (!node?.guard) {
      return true;
    }

    return evaluate(node.guard, session.context);
  }

  currentNode(session: SessionState): Node<TPayload> {
    const node = this.#flow.nodes[session.currentId];
    if (!node) {
      throw new CurrentNodeMissingError(session.currentId);
    }

    return node;
  }

  committedContext(session: SessionState): Context {
    return Object.fromEntries(session.path.map(id => [id, session.context[id] ?? null]));
  }
}
