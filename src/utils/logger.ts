export const logger ={
    info: (message: string) => {
        console.log (` [INFO] ${message}`);
    },
     error: (message: string) => {
        console.log (` [ERROR] ${message}`);
    },
     success: (message: string) => {
        console.log (` [SUCCESS] ${message}`);
    },
    warn: (message:string) => {
        console.warn(`[WARNING] ${message}`);
    }
};