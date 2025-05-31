// ===========================================================================>> Core Library
import { Module } from '@nestjs/common';

// ===========================================================================>> Costom Library
import { FileService } from 'src/app/services/file.service';
import { StockController } from './controller';
import { StockService } from './service';
@Module({
    providers: [StockService, FileService],
    controllers: [StockController],
    imports: []
})
export class StockModule { }