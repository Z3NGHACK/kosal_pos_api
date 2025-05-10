// ===========================================================================>> Core Library
import { Module } from '@nestjs/common';

// ===========================================================================>> Costom Library
import { CustomerService } from './service';
import { CustomerController } from './controller';
import { FileService } from '@app/services/file.service';

@Module({
    providers: [CustomerService, FileService],
    controllers: [CustomerController],
    imports: []
})
export class CustomerModule { }
