import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import TelegramBot from 'node-telegram-bot-api';

@Injectable()
export class TelegramService implements OnModuleInit {
  private bot: TelegramBot;
  private readonly logger = new Logger(TelegramService.name);
  private readonly chatId: string;
  private isEnabled: boolean = true;

  constructor() {
    // DISABLE TELEGRAM IN DEVELOPMENT
    if (process.env.NODE_ENV === 'development' || process.env.DISABLE_TELEGRAM === 'true') {
      this.isEnabled = false;
      this.logger.log('Telegram notifications are disabled (development mode)');
      return;
    }

    const token = process.env.TELEGRAM_BOT_TOKEN;
    this.chatId = process.env.TELEGRAM_CHAT_ID;
    
    // Check if tokens are configured
    if (!token || !this.chatId) {
      this.isEnabled = false;
      this.logger.warn('Telegram tokens not configured, notifications disabled');
      return;
    }
    
    try {
      // this.bot = new TelegramBot(token, { 
      //   polling: false,
      //   request: {
      //     timeout: 10000,
      //   }
      // });
      
      this.bot = new TelegramBot(token, { polling: false });
      this.logger.log('Telegram bot initialized successfully');
    } catch (error) {
      this.logger.error(`Error initializing Telegram bot: ${error.message}`);
      this.isEnabled = false;
    }
  }

  async onModuleInit() {
    if (!this.isEnabled) return;
    
    try {
      const me = await this.bot.getMe();
      this.logger.log(`Connected to Telegram as: ${me.username}`);
    } catch (error) {
      this.logger.warn(`Could not verify Telegram connection: ${error.message}`);
      this.logger.warn('Telegram notifications will be disabled');
      this.isEnabled = false;
    }
  }

  async sendHTMLMessage(htmlText: string): Promise<void> {
    if (!this.isEnabled) {
      // Silent fail in development
      if (process.env.NODE_ENV === 'development') {
        this.logger.debug('Telegram message suppressed in development');
        return;
      }
      return;
    }

    try {
      await this.bot.sendMessage(this.chatId, htmlText, { parse_mode: 'HTML' });
      this.logger.log('HTML message sent successfully');
    } catch (error) {
      this.logger.error(`Error sending message to Telegram: ${error.message}`);
      // Don't throw - just log the error
    }
  }

  async sendDocument(fileBuffer: Buffer, fileName: string, caption?: string): Promise<void> {
    if (!this.isEnabled) {
      if (process.env.NODE_ENV === 'development') {
        this.logger.debug(`Telegram document suppressed in development: ${fileName}`);
        return;
      }
      return;
    }

    try {
      await this.bot.sendDocument(
        this.chatId,
        fileBuffer,
        { caption: caption || undefined },
        { filename: fileName }
      );
      this.logger.log('Document sent successfully');
    } catch (error) {
      this.logger.error(`Error sending document to Telegram: ${error.message}`);
    }
  }
}