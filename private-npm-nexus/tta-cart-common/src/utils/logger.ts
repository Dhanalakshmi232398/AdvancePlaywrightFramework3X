export type Logger = {
    info(message: string): void;
    debug(message: string): void;
};

export function createLogger(scope: string): Logger {
    return {
        info: (message) => console.info(`[${scope}] ${message}`),
        debug: (message) => {
            if (process.env.LOG_LEVEL === 'debug') {
                console.debug(`[${scope}] ${message}`);
            }
        },
    };
}
