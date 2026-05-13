export type FlowEngineErrorCode =
  | 'SESSION_TERMINATED'
  | 'NO_MATCHING_TRANSITION'
  | 'NODE_NOT_IN_PATH'
  | 'CURRENT_NODE_MISSING';

export class FlowEngineError extends Error {
  readonly code: FlowEngineErrorCode;

  constructor(code: FlowEngineErrorCode, message: string) {
    super(message);
    this.name = new.target.name;
    this.code = code;
  }
}

export class SessionTerminatedError extends FlowEngineError {
  constructor() {
    super('SESSION_TERMINATED', 'Session already terminated');
  }
}

export class NoMatchingTransitionError extends FlowEngineError {
  readonly nodeId: string;

  constructor(nodeId: string) {
    super('NO_MATCHING_TRANSITION', `No matching transition from node ${nodeId}`);
    this.nodeId = nodeId;
  }
}

export class NodeNotInPathError extends FlowEngineError {
  readonly nodeId: string;

  constructor(nodeId: string) {
    super('NODE_NOT_IN_PATH', `Node ${nodeId} not in realized path`);
    this.nodeId = nodeId;
  }
}

export class CurrentNodeMissingError extends FlowEngineError {
  readonly nodeId: string;

  constructor(nodeId: string) {
    super('CURRENT_NODE_MISSING', `Current node ${nodeId} does not exist`);
    this.nodeId = nodeId;
  }
}
