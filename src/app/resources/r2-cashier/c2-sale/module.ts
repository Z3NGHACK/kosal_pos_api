// ===========================================================================>> Core Library
import { Module } from '@nestjs/common';

// ===========================================================================>> Costom Library
import { SaleService } from './service';
import { SaleController } from './controller';
import { TelegramService } from '@app/services/telegram.service';

@Module({
    providers: [SaleService, TelegramService],
    controllers: [SaleController],
    imports: []
})
export class SaleModule { }
