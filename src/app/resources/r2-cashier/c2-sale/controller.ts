// ===========================================================================>> Core Library
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query } from '@nestjs/common';

// ===========================================================================>> Custom Library
import UserDecorator from '@app/core/decorators/user.decorator';
import User from '@app/models/user/user.model';
import { SaleService } from './service';

@Controller()
export class SaleController {

    constructor(private readonly _service: SaleService) { };

    @Get('/setup')
    async getUser(){
        return await this._service.getUser();
    }

    @Get()
    async getAllSale(
        @UserDecorator() auth: User,
        @Query('page_size') page_size?: number,
        @Query('page') page?: number,
        @Query('key') key?: string,
        @Query('platform') platform?: string,
        @Query('startDate') startDate?: string,
        @Query('endDate') endDate?: string,
        @Query('orderMethod') orderMethod?: string,
        @Query('deliveryMethod') deliveryMethod?: string,
        @Query('paymentMethod') paymentMethod?: string,
        @Query('orderStatus') orderStatus?: string,

        @Query('createdDateRange') createdDateRange: 'today' | 'thisWeek' | 'thisMonth' | 'thisYear' | 'last7Days' | 'last30Days' = 'today',
        @Query('sortBy') sortBy: 'ordered_at' | 'total_price' = 'ordered_at',
        @Query('sortOrder') sortOrder: 'ASC' | 'DESC' = 'DESC'

        
    ) {
        if (!page_size) {
            page_size = 10;
        }
        if (!page) {
            page = 1;
        }

        return await this._service.getData(
            auth.id, 
            page_size, 
            page, key, 
            platform, 
            startDate, 
            endDate,

            orderMethod,
            deliveryMethod,
            paymentMethod,
            orderStatus,
            // createdDateRange,
            sortBy,
            sortOrder
        );
    }
    @Get(':id/view')
    async view(@Param('id') id: number
        
    ) {
        return await this._service.view(id);
    }

    @Delete(':id')
    @HttpCode(HttpStatus.OK)
    async delete(@Param('id') id: number): Promise<{message: string }> {
        return await this._service.delete(id);
    }
    @Put(':id/:status')
    async updateStatus(
        @Param('id') id: number,
        @Param('status') status: number,
    ) {
        return this._service.updateStatus(id, status);
    }

    @Post('duplicate/:id')
    async duplicateOrder(
        @Param('id') id: number,
    ) {
        return this._service.duplicateOrder(id);
    }

}