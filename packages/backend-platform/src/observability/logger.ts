import { redactRecord } from "./redaction";

export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LogContext {
    correlationId?: string;
    tenantId?: string;
    service?: string;
}

export type LogSink = (line: string) => void;

export interface StructuredLogger {
    debug(message: string, fields?: Record<string, unknown>): void;
    info(message: string, fields?: Record<string, unknown>): void;
    warn(message: string, fields?: Record<string, unknown>): void;
    error(message: string, fields?: Record<string, unknown>): void;
    withContext(context: LogContext): StructuredLogger;
}

const defaultSink: LogSink = (line) => {
    console.log(line);
};

/**
 * JSON-lines structured logger. Every entry carries timestamp, level,
 * message and the bound correlation/tenant context, with all fields passed
 * through redaction before they reach the sink.
 */
export function createStructuredLogger(
    sink: LogSink = defaultSink,
    context: LogContext = {},
): StructuredLogger {
    function write(
        level: LogLevel,
        message: string,
        fields?: Record<string, unknown>,
    ): void {
        const entry: Record<string, unknown> = {
            timestamp: new Date().toISOString(),
            level,
            message,
            ...context,
            ...(fields ? redactRecord(fields) : {}),
        };
        sink(JSON.stringify(entry));
    }
    return {
        debug: (message, fields) => write("debug", message, fields),
        info: (message, fields) => write("info", message, fields),
        warn: (message, fields) => write("warn", message, fields),
        error: (message, fields) => write("error", message, fields),
        withContext: (extra) =>
            createStructuredLogger(sink, { ...context, ...extra }),
    };
}
