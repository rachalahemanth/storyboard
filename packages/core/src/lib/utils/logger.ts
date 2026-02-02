/**
 * Flow-aware structured logger for the Unified Fabric platform
 *
 * Core Flow: Request → Flow → Step → Capability → Op → Response → Display
 *
 * Each flow stage can be enabled/disabled independently via environment variables:
 * - LOG_REQUEST=1    : Log incoming requests
 * - LOG_FLOW=1       : Log flow planning and execution
 * - LOG_STEP=1       : Log step transitions
 * - LOG_CAPABILITY=1 : Log capability resolution and execution
 * - LOG_OP=1         : Log operation execution (queries, mutations)
 * - LOG_RESPONSE=1   : Log response generation
 * - LOG_DISPLAY=1    : Log display/streaming events
 * - LOG_HITL=1       : Log human-in-the-loop events
 * - LOG_TIMING=1     : Log timing information
 * - LOG_DATA=1       : Log data layer events (queries, KB, ingestion)
 * - LOG_SYSTEM=1     : Log system-level events
 * - LOG_ALL=1        : Enable all log stages
 * - LOG_NONE=1       : Disable all logging (warn/error still show)
 *
 * Log levels: debug < info < warn < error
 * In production, only warn and error are logged by default.
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

type FlowStage =
  | 'request'     // Incoming API requests
  | 'flow'        // Flow planning and orchestration
  | 'step'        // Step execution within flows
  | 'capability'  // Capability resolution
  | 'op'          // Operations (query/mutation)
  | 'response'    // Response generation
  | 'display'     // Display/streaming
  | 'hitl'        // Human-in-the-loop
  | 'timing'      // Performance timing
  | 'data'        // Data layer (queries, KB, ingestion)
  | 'system';     // System-level (always shown)

const LOG_LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

// Stage to color mapping for terminal output
const STAGE_COLORS: Record<FlowStage, string> = {
  request: '\x1b[36m',    // Cyan
  flow: '\x1b[35m',       // Magenta
  step: '\x1b[34m',       // Blue
  capability: '\x1b[33m', // Yellow
  op: '\x1b[32m',         // Green
  response: '\x1b[36m',   // Cyan
  display: '\x1b[90m',    // Gray
  hitl: '\x1b[95m',       // Light Magenta
  timing: '\x1b[93m',     // Light Yellow
  data: '\x1b[94m',       // Light Blue
  system: '\x1b[37m',     // White
};

const RESET = '\x1b[0m';
const DIM = '\x1b[2m';
const BOLD = '\x1b[1m';

class FlowLogger {
  private useColors: boolean;

  constructor() {
    this.useColors = process.stdout.isTTY !== false;
  }

  private get isDevelopment(): boolean {
    return process.env.NODE_ENV !== 'production';
  }

  private get minLevel(): LogLevel {
    return this.isDevelopment ? 'debug' : 'warn';
  }

  private isStageEnabled(stage: FlowStage): boolean {
    // LOG_NONE disables everything
    if (process.env.LOG_NONE === '1') {
      return false;
    }

    // LOG_ALL enables everything
    if (process.env.LOG_ALL === '1') {
      return true;
    }

    // Check individual stage flags
    const stageEnvMap: Record<FlowStage, string | undefined> = {
      request: process.env.LOG_REQUEST,
      flow: process.env.LOG_FLOW,
      step: process.env.LOG_STEP,
      capability: process.env.LOG_CAPABILITY,
      op: process.env.LOG_OP,
      response: process.env.LOG_RESPONSE,
      display: process.env.LOG_DISPLAY,
      hitl: process.env.LOG_HITL,
      timing: process.env.LOG_TIMING,
      data: process.env.LOG_DATA,
      system: process.env.LOG_SYSTEM,
    };

    // If specific stage is explicitly enabled
    if (stageEnvMap[stage] === '1') {
      return true;
    }

    // Check if ANY stage is explicitly configured
    const hasExplicitConfig = Object.values(stageEnvMap).some(v => v === '1' && v !== undefined);

    // If no explicit config and in development, use defaults
    if (!hasExplicitConfig && this.isDevelopment) {
      const defaultEnabledStages: FlowStage[] = [
        'request', 'flow', 'step', 'capability', 'op', 'response', 'hitl', 'timing', 'system'
      ];
      return defaultEnabledStages.includes(stage);
    }

    return false;
  }

  private shouldLog(level: LogLevel): boolean {
    return LOG_LEVELS[level] >= LOG_LEVELS[this.minLevel];
  }

  private formatPrefix(stage: FlowStage, context: string): string {
    const stageLabel = stage.toUpperCase().padEnd(10);
    if (this.useColors) {
      const color = STAGE_COLORS[stage];
      return `${color}${BOLD}[${stageLabel}]${RESET}${DIM}[${context}]${RESET}`;
    }
    return `[${stageLabel}][${context}]`;
  }

  // Core flow logging methods

  /** Log incoming API requests */
  request(context: string, message: string, data?: any) {
    if (this.isStageEnabled('request') && this.shouldLog('info')) {
      const prefix = this.formatPrefix('request', context);
      console.log(prefix, message, data !== undefined ? data : '');
    }
  }

  /** Log flow planning and orchestration */
  flow(context: string, message: string, data?: any) {
    if (this.isStageEnabled('flow') && this.shouldLog('info')) {
      const prefix = this.formatPrefix('flow', context);
      console.log(prefix, message, data !== undefined ? data : '');
    }
  }

  /** Log step execution */
  step(context: string, message: string, data?: any) {
    if (this.isStageEnabled('step') && this.shouldLog('info')) {
      const prefix = this.formatPrefix('step', context);
      console.log(prefix, message, data !== undefined ? data : '');
    }
  }

  /** Log capability resolution and execution */
  capability(context: string, message: string, data?: any) {
    if (this.isStageEnabled('capability') && this.shouldLog('info')) {
      const prefix = this.formatPrefix('capability', context);
      console.log(prefix, message, data !== undefined ? data : '');
    }
  }

  /** Log operation execution (queries, mutations) */
  op(context: string, message: string, data?: any) {
    if (this.isStageEnabled('op') && this.shouldLog('info')) {
      const prefix = this.formatPrefix('op', context);
      console.log(prefix, message, data !== undefined ? data : '');
    }
  }

  /** Log response generation */
  response(context: string, message: string, data?: any) {
    if (this.isStageEnabled('response') && this.shouldLog('info')) {
      const prefix = this.formatPrefix('response', context);
      console.log(prefix, message, data !== undefined ? data : '');
    }
  }

  /** Log display/streaming events */
  display(context: string, message: string, data?: any) {
    if (this.isStageEnabled('display') && this.shouldLog('debug')) {
      const prefix = this.formatPrefix('display', context);
      console.log(prefix, message, data !== undefined ? data : '');
    }
  }

  /** Log human-in-the-loop events */
  hitl(context: string, message: string, data?: any) {
    if (this.isStageEnabled('hitl') && this.shouldLog('info')) {
      const prefix = this.formatPrefix('hitl', context);
      console.log(prefix, message, data !== undefined ? data : '');
    }
  }

  /** Log timing information */
  timing(context: string, message: string, data?: any) {
    if (this.isStageEnabled('timing') && this.shouldLog('info')) {
      const prefix = this.formatPrefix('timing', context);
      console.log(prefix, message, data !== undefined ? data : '');
    }
  }

  /** Log data layer events (queries, KB, ingestion) */
  data(context: string, message: string, data?: any) {
    if (this.isStageEnabled('data') && this.shouldLog('info')) {
      const prefix = this.formatPrefix('data', context);
      console.log(prefix, message, data !== undefined ? data : '');
    }
  }

  // Standard log level methods
  // debug/info respect LOG_NONE, warn/error always show

  debug(context: string, message: string, data?: any) {
    if (process.env.LOG_NONE === '1') return;
    if (this.shouldLog('debug')) {
      const prefix = this.formatPrefix('system', context);
      console.log(prefix, message, data !== undefined ? data : '');
    }
  }

  info(context: string, message: string, data?: any) {
    if (process.env.LOG_NONE === '1') return;
    if (this.shouldLog('info')) {
      const prefix = this.formatPrefix('system', context);
      console.info(prefix, message, data !== undefined ? data : '');
    }
  }

  warn(context: string, message: string, data?: any) {
    // Warnings always shown (important operational info)
    console.warn(`[WARN][${context}]`, message, data !== undefined ? data : '');
  }

  error(context: string, message: string, error?: any) {
    // Errors always shown
    console.error(`[ERROR][${context}]`, message, error !== undefined ? error : '');
  }
}

export const log = new FlowLogger();

// Re-export as logger for backwards compatibility
export const logger = log;
