// ===========================================================================>> Core Library
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query } from '@nestjs/common';

// ===========================================================================>> Custom Library
import UserDecorator from '@app/core/decorators/user.decorator';
import User from '@app/models/user/user.model';
import { CustomerService } from './service';
import { CreateCustomerDto, UpdateCustomerDto } from '../c1-order/DTO';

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
    
    @Get('total')
    async getTotalDeliver(){
        return await this._service.getTotalOrder()
    }
    @Put(':id/:status')
    async updateOrder(
        @Param('id') id: number,
        @Param('status') status: number,
        @Body() body: any // Add this to get feedback and rating
    ) {
        return await this._service.updateOrder(id, status, body);
    }
    
    // =============================================
    // CUSTOMER ROUTES
    // =============================================

    @Get('customers')
    async listCustomers(
        @Query('search') search?: string,
        @Query('has_active_loans') hasActiveLoans?: string,
        @Query('is_active') isActive?: string
    ) {
        const filters: any = {};
        if (search) filters.search = search;
        if (hasActiveLoans) filters.has_active_loans = hasActiveLoans === 'true';
        if (isActive) filters.is_active = isActive === 'true';
        
        console.log('search', search)
        console.log('hasActiveLoans', hasActiveLoans)
        console.log('isActive', isActive)
        return await this._service.listCustomers(filters);
    }
    @Get('customers/:id')
    async viewCustomer(@Param('id') id: number) {
        return await this._service.viewCustomer(id);
    }
    @Post('customers')
    async createCustomer(@Body() body: CreateCustomerDto) {
        return await this._service.createCustomer(body);
    }

    @Put('customers/:id')
    async updateCustomer(@Param('id') id: number, @Body() body: UpdateCustomerDto) {
        return await this._service.updateCustomer(id, body);
    }
}