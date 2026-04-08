// ===========================================================================>> Core Library
import { Controller, Delete, Get, HttpCode, HttpStatus, Param, Query } from '@nestjs/common';

// ===========================================================================>> Costom Library
import { SaleService }                                                 from './service';
import UserDecorator from '@app/core/decorators/user.decorator';
import User from '@app/models/user/user.model';
@Controller()
export class SaleController {

    constructor(private readonly _service: SaleService) { };

    @Get('/setup')
    async getSetupData(){
        return await this._service.getSetupData();
    }
    
    // @Get('/')
    // async getData(

    //     //=========================>> Pagination
    //     @Query('page')    page?  : number,
    //     @Query('limit')   limit? : number,

    //     //=========================>> Search
    //     @Query('key')     key?   : string,

    //     //=========================>> Sort
    //     @Query("sort")      sort?  : string,
    //     @Query("order")     order?    : string,
        
    //     //=========================>> Filter
    //     @Query('cashier')   cashier?    : number,
    //     @Query('platform')  platform?   : string,
    //     @Query('from')      from?       : string,      
    //     @Query('to')        to?         : string,
        
    // ) {

    //    // Set default value if not defined. 
    //     page    = !page ? 10: page; 
    //     limit   = !limit ? 10: limit;

    //     const fromDate  = from; 
    //     const toDate    = to ? to + ' 23:59:59' : undefined;

    //     const params = { 
    //         // ===>> Pagination
    //         page, 
    //         limit,

    //         // ===>> Filter
    //         key,
    //         cashier,
    //         platform,
    //         fromDate, 
    //         toDate,

    //         // ===>> Sort
    //         sort,
    //         order
    //     }
    //     return await this._service.getData(params);
    // }
    @Delete(':id')
    @HttpCode(HttpStatus.OK)
    async delete(@Param('id') id: number): Promise<{ message: string }> {
        return await this._service.delete(id);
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

}