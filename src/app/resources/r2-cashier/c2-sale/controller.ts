// ===========================================================================>> Core Library
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query } from '@nestjs/common';

// ===========================================================================>> Custom Library
import UserDecorator from '@app/core/decorators/user.decorator';
import User from '@app/models/user/user.model';
import { SaleService } from './service';
import { AddLoanPaymentDto } from '../c1-order/DTO';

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

    // view order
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


    


    @Get('loan-item/:id')
    async viewLoanDetail(@Param('id') id: number) {
        return await this._service.viewLoanDetail(id);
    }


    @Post('loan-payment')
    async addLoanPayment(@Body() body: AddLoanPaymentDto, @UserDecorator() user: User) {
        console.log('body', body)
        return await this._service.addLoanPayment(user.id, body);
    }

    @Get('loans')
    async getLoanHistory(
        @Query('status') status?: 'ACTIVE' | 'COMPLETED',
        @Query('from_date') fromDate?: string,
        @Query('to_date') toDate?: string
    ) {
        const filters: any = {};
        if (status) filters.status = status;
        if (fromDate) filters.from_date = new Date(fromDate);
        if (toDate) filters.to_date = new Date(toDate);
        
        return await this._service.getLoanHistory(filters);
    }
    @Get('loan/:orderId')
    async getOrderLoanDetails(@Param('orderId') orderId: number) {
        return this._service.getOrderLoanDetails(orderId);
    }
}