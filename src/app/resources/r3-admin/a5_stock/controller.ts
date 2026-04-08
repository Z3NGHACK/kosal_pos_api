// ===========================================================================>> Core Library
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, InternalServerErrorException, Logger, Param, ParseIntPipe, Post, Put, Query } from "@nestjs/common";

// ===========================================================================>> Costom Library
import StockDecorator from "@app/core/decorators/user.decorator";
import Stock from "@app/models/user/user.model";
import { CreateStockDto, UpdateStockDto } from "./dto";
import { StockService } from "./service";
import UserDecorator from "@app/core/decorators/user.decorator";
import { User } from "node-telegram-bot-api";

@Controller()
export class StockController {

    constructor(
        private stockService: StockService,
    ) { };


    // Confirm draft transaction
    @Post('confirm')
    async confirmDraftTransaction(
        @Body() data: { invoiceNumber: string },
        @UserDecorator() auth: User,
    ) {
        console.log('Received body:', data);
        console.log('Invoice number:', data.invoiceNumber);
        return await this.stockService.confirmDraftTransaction(data.invoiceNumber, auth.id);
    }

    // Cancel draft transaction
    @Put('cancel')
    async cancelDraftTransaction(
        @Body() body: { invoiceNumber: string },
    ) {
        return await this.stockService.cancelDraftTransaction(body.invoiceNumber);
    }

    @Get('setup')
    async setUp(){
        return await this.stockService.setUp()
    }

    // stock.controller.ts
    @Get()
        async getData(
            @Query('search') search: string,
            @Query('sortBy') sortBy: string,
            @Query('sortOrder') sortOrder: 'asc' | 'desc',
            @StockDecorator() auth: Stock,
            @Query('delete') includeDeleted: boolean = false,
        ) {
            return await this.stockService.getData(search, sortBy, sortOrder, includeDeleted);
    }

    @Get(':id')
    async getOne(@Param('id') id: string) {
    return this.stockService.findOne(+id); // Convert string ID to number
    }

    @Post()
    async create(
        @Body() body: { 
            products: Array<{
                id: number;
                unit_price: number;
                quantity?: number;
                shop_id: number;
            }>;
            operationType?: 'IN' | 'OUT' | 'ADJUSTMENT';
            notes: string
        },
        @StockDecorator() user: Stock
    ): Promise<any> {
        try {
            return this.stockService.create(
                body.products,
                user.id, // Assuming user is attached to request
                body.operationType || 'IN', // Default to 'IN'
                body.notes
            );
        } catch (error) {
            Logger.error(`Stock creation failed: ${error.message}`, error.stack, 'StockController');
            throw new InternalServerErrorException({
                status_code: 500,
                message: 'Failed to create stock entries',
                error: error.message,
                timestamp: new Date().toISOString(),
                path: '/api/admin/stock'
            });
        }
    }

    @Put('/:id')
    async update(
    @Param('id') id: string,
    @Body() updateData: {
        quantity?: number;
        unit_price?: number;
        operation_type?: 'IN' | 'OUT' | 'ADJUSTMENT';
        notes?: string;
    }
    ) {
    return this.stockService.update(+id, updateData);
    }
    

    @Delete(':invoice_number')
        async delete(@Param('invoice_number') invoice_number: string) {
        return this.stockService.remove(invoice_number);
    }
    
    @Put('recover/:invoice_number')
        async recover(@Param('invoice_number') invoice_number: string) {
        console.log(invoice_number)
        return this.stockService.recover(invoice_number);
    }
    @Post('duplicate/:invoice_number')
    async duplicateOrder(
        @Param('invoice_number') invoice_number: string,
        @StockDecorator() user: Stock
    ) {
        return this.stockService.duplicateStockByInvoice(invoice_number, user.id);
    }
}