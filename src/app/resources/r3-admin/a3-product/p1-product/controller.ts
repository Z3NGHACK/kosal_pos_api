// ===========================================================================>> Core Library
import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query, UsePipes } from '@nestjs/common';

// ===========================================================================>> Costom Library
import UserDecorator from '@app/core/decorators/user.decorator';
import { ProductTypeExistsPipe } from '@app/core/pipes/product.pipe';
import User from '@app/models/user/user.model';
import Product from 'src/app/models/product/product.model';
import { CreateProductDto, UpdateProductDto } from './dto';
import { ProductService } from './service';
@Controller()
export class ProductController {

    constructor(private _service: ProductService) { };

    @Get('setup-data')
    async setup() {
        return await this._service.getSetupData();
    }

    @Get('/')
    async getData(
        
        @Query('page')              page?       : number,
        @Query('limit')             limit?      : number,
        @Query('key')               key?        : string,
        @Query('type')              type?       : number,
        @Query('sub_type')          sub_type?       : number,
        @Query('creator')           creator?    : number,
        @Query('startDate')         startDate?  : string,
        @Query('endDate')           endDate?    : string,
        @Query('sort_by')           sort_by?    : string,
        @Query('order')             order?      : string
    ) {

        // Set defaul value if not defined. 
        page = !page   ?   10   : page;
        limit = !limit ?   10   : limit;
        key = key === undefined ? null : key;

        const params = {
            page,limit, key, type, creator, startDate, endDate, sort_by, order,
        }

        return await this._service.getData(params);
    }

    @Get('/:id')
    async view(@Param('id', ParseIntPipe) id: number) {
        return await this._service.view(id);
    }
    @Get('/:id/stock')
    async getRestockHistory(@Param('id', ParseIntPipe) id: number) {
        return await this._service.getRestockHistory(id);
    }


    @Post(':user_shop_id')
    @UsePipes(ProductTypeExistsPipe)
    async create(
        @Body() body: any, 
        @UserDecorator() auth: User,
        @Param('user_shop_id') user_shop_id: number
    ): Promise<{ data: Product, message: string }> {
        return await this._service.create(body, auth.id, user_shop_id);
    }

    @Put(':id')
    @UsePipes(ProductTypeExistsPipe)
    async update(
        @Param('id', ParseIntPipe) id: number,
        @Body() body: UpdateProductDto
    ) {
        return this._service.update(body, id);
    }

    @Delete(':id')
    async delete(@Param('id') id: number): Promise<{ message: string }> {
        return await this._service.delete(id);
    }
    
    @Post('stock/correct')
    async correctStockQuantity(
        @Body() data: {
            productId: number;
            shopId: number;
            currentQuantity: number;
            reason: string;
            notes?: string;
        },
        @UserDecorator() auth: User,
    ) {
        return await this._service.correctStockQuantity({
            ...data,
            userId: auth.id
        });
    }
}
