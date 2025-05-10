// ===========================================================================>> Core Library
import { Controller, Delete, Get, HttpCode, HttpStatus, Param, Query } from '@nestjs/common';

// ===========================================================================>> Custom Library
import UserDecorator from '@app/core/decorators/user.decorator';
import User from '@app/models/user/user.model';
import { CustomerService } from './service';

@Controller()
export class CustomerController {

    constructor(private readonly _service: CustomerService) { };


    @Get()
    async getAllSales(
        @UserDecorator() auth: User,
        @Query('page_size') page_size: number = 10,
        @Query('page') page: number = 1,
        @Query('sortBy') sortBy?: 'total_spent' | 'n_of_invoice' | 'last_login' | 'created_at',
        @Query('sortOrder') sortOrder: 'asc' | 'desc' = 'desc',
        @Query('key') key?: string
        ) {
        return await this._service.getData(page_size, page, sortBy, sortOrder, key);
        }
    
}