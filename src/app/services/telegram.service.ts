import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as TelegramBot from 'node-telegram-bot-api';

@Injectable()
export class TelegramService implements OnModuleInit {
  private bot: TelegramBot;
  private readonly logger = new Logger(TelegramService.name);
  private readonly chatId: string;

  constructor() {
    const token = process.env.TELEGRAM_BOT_TOKEN || '7894587752:AAGSvn5q5I8KqJjfs78axiILzHybMAZ6O6k';
    this.chatId = process.env.TELEGRAM_CHAT_ID || '-1002533975302';
    
    try {
      // Initialize bot without starting polling
      this.bot = new TelegramBot(token, { polling: false });
      this.logger.log('Telegram bot initialized successfully');
    } catch (error) {
      this.handleInitializationError(error);
    }
  }

  onModuleInit() {
    // Test the connection when the module initializes
    this.testConnection().catch(error => {
      this.logger.error(`Failed to verify Telegram connection: ${error.message}`);
    });
  }

  private async testConnection(): Promise<void> {
    try {
      const me = await this.bot.getMe();
      this.logger.log(`Connected to Telegram as: ${me.username}`);
    } catch (error) {
      throw new Error(`Could not verify Telegram bot connection: ${error.message}`);
    }
  }

  private handleInitializationError(error: any) {
    this.logger.error(`Error initializing Telegram bot: ${error.message}`);
    if (error.code === 'ETELEGRAM') {
      this.logger.error('This may be due to an incorrect bot token');
    }
  }

  async sendHTMLMessage(htmlText: string): Promise<void> {
    const messageOptions: TelegramBot.SendMessageOptions = {
      parse_mode: 'HTML'
    };

    try {
      await this.bot.sendMessage(this.chatId, htmlText, messageOptions);
      this.logger.log('HTML message sent successfully');
    } catch (error) {
      this.handleSendMessageError(error);
      throw error; // Rethrow to allow calling code to handle the error
    }
  }

  async sendDocument(fileBuffer: Buffer, fileName: string, caption?: string): Promise<void> {
    try {
      const documentOptions: TelegramBot.SendDocumentOptions = {
        caption: caption || undefined,
      };

      await this.bot.sendDocument(
        this.chatId,
        fileBuffer,
        documentOptions,
        { filename: fileName }
      );

      this.logger.log('Document sent successfully');
    } catch (error) {
      this.handleSendDocumentError(error);
      throw error; // Rethrow to allow calling code to handle the error
    }
  }

  private handleSendDocumentError(error: any) {
    this.logger.error(`Error sending document to Telegram: ${error.message}`);
    if (error.response && error.response.body) {
      this.logger.error(`Telegram API error: ${JSON.stringify(error.response.body)}`);
    }
  }

  private handleSendMessageError(error: any) {
    this.logger.error(`Error sending message to Telegram: ${error.message}`);
    if (error.response && error.response.body) {
      this.logger.error(`Telegram API error: ${JSON.stringify(error.response.body)}`);
    }
  }
}