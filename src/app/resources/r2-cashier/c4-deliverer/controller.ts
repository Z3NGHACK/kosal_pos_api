// ===========================================================================>> Core Library
import { Controller, Delete, Get, HttpCode, HttpStatus, Param, Put, Query } from '@nestjs/common';

// ===========================================================================>> Custom Library
import UserDecorator from '@app/core/decorators/user.decorator';
import User from '@app/models/user/user.model';
import { DeliverService } from './service';

@Controller()
export class DeliverController {

    constructor(private readonly _service: DeliverService) { };


    @Get()
    async getAllSales(
        @UserDecorator() auth: User,
        @Query('page_size') page_size: number = 10,
        @Query('page') page: number = 1,
        @Query('sortBy') sortBy?: 'total_price' | 'n_of_delivery' | 'last_login' | 'created_at',
        @Query('sortOrder') sortOrder: 'asc' | 'desc' = 'desc',
        @Query('key') key?: string
    ) {
        return await this._service.getData(page_size, page, sortBy, sortOrder, key);
    }
    @Get('total')
    async getTotalDeliver(){
        return await this._service.getTotalDeliver()
    }
    @Put(':id/:status')
    async updateOrder(
        @Param('id') id: number,
        @Param('status') status: number,
    ){
        return await this._service.updateOrder(id, status)
    }
    
}