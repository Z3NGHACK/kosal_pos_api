// ===========================================================================>> Core Library
import { Module } from '@nestjs/common';

// ===========================================================================>> Costom Library
import { FileService } from 'src/app/services/file.service';
import { ShopController } from './controller';
import { ShopService } from './service';
@Module({
    providers: [ShopService, FileService],
    controllers: [ShopController],
    imports: []
})
export class ShopModule { }