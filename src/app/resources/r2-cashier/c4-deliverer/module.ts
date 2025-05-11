// ===========================================================================>> Core Library
import { Module } from '@nestjs/common';

// ===========================================================================>> Costom Library
import { DeliverService } from './service';
import { DeliverController } from './controller';
import { FileService } from '@app/services/file.service';

@Module({
    providers: [DeliverService, FileService],
    controllers: [DeliverController],
    imports: []
})
export class DeliverModule { }
