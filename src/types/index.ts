import {logger} from "../utils/logger.js";

logger.info('Whatsapp bot is starting...')
logger.success('Logger initilaization sucessful')
logger.warn('Whatsapp connection not esatablished')
logger.error('This is a test error')


export interface IncomingMessasge{
    id: string;
    text: string;
    sender: string;
    chatId: string;
    isGroup: boolean;
    timestamp: number;
}