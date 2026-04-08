// =========================================================================>> Core Library
import { Body, Controller, Get, Param, Post, Query, UploadedFile, UseInterceptors } from '@nestjs/common';

// =========================================================================>> Custom Library
import UserDecorator from '@app/core/decorators/user.decorator';
import User from '@app/models/user/user.model';
import Order from '@app/models/order/order.model';
import Product from '@app/models/product/product.model';
import { CreateOrderDto } from './DTO';
import { OrderService } from './service';

// ======================================= >> Code Starts Here << ========================== //
@Controller()
export class OrderController {

    constructor(private readonly _service: OrderService) { };

    
    @Get('user/:user_id')
    async getUser(
        @Param('user_id') user_id?: number,
    ): Promise<any> {
        return await this._service.getUser(user_id);
    }


    @Get('products/:role/:shop_id')
    async getProducts(
        @Query('search') search?: string,
        @Param('shop_id') shop_id?: number,
        @Param('role') role?: string
    ): Promise<{ data: { id: number, name: string, products: Product[] }[] }> {
        return await this._service.getProducts(search, role, shop_id);
    }

    @Post('order')
    async makeOrder(
        @Body() body: any,
        @UserDecorator() user: User
    ): Promise<{ data: Order, message: string }> {
        return await this._service.makeOrder(user.id, body);
    }
    // @Post('order')
    // @UseInterceptors(FileInterceptor('loan_customer_face_image'))  // ← important
    //     async makeOrder(
    //     @UploadedFile() file: Express.Multer.File,
    //     @Body() body: any,
    //     @UserDecorator() user: User
    //     ): Promise<{ data: Order, message: string }> {
    //     // If file was uploaded, file will be here
    //     return await this._service.makeOrder(user.id, body, file);
    // }
    
}
