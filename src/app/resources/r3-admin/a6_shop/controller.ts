// ===========================================================================>> Core Library
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, InternalServerErrorException, Logger, Param, ParseIntPipe, Post, Put, Query } from "@nestjs/common";

// ===========================================================================>> Costom Library
import ShopDecorator from "@app/core/decorators/user.decorator";
import Shop from "@app/models/user/user.model";
import { CreateShopDto, UpdateShopDto } from "./dto";
import { ShopService } from "./service";
import UserDecorator from "@app/core/decorators/user.decorator";
import { User } from "node-telegram-bot-api";

@Controller()
export class ShopController {

    constructor(
        private shopService: ShopService,
    ) { };


    
    @Get('setup')
    async setUp() {
        return await this.shopService.setUp();
    }

    // ==================== SHOP MANAGEMENT ====================
    @Get()
    async getAllShops(@Query('search') search?: string) {
        return await this.shopService.getAllShops(search);
    }

    @Get(':id')
    async getShopDetail(
        @Param('id') id: string,
        @Query('search') search?: string
    ) {
        return await this.shopService.getShopDetail(parseInt(id), search);
    }

    @Post()
    async createShop(@Body() data: { name: string; address?: string; phone?: string }) {
        return await this.shopService.createShop(data);
    }

    @Put(':id')
    async updateShop(
        @Param('id') id: string,
        @Body() data: { name?: string; address?: string; phone?: string }
    ) {
        return await this.shopService.updateShop(parseInt(id), data);
    }

    @Delete(':id')
    async deleteShop(@Param('id') id: string) {
        return await this.shopService.deleteShop(parseInt(id));
    }

    // ==================== TRANSFER MANAGEMENT ====================
    
    @Post('transfer')
    async transferProduct(
        @Body() data: {
            productId: number;
            fromShopId: number;
            toShopId: number;
            quantity: number;
            notes?: string;
        },
        @UserDecorator() auth: User,
    ) {
        return await this.shopService.transferProduct({
            ...data,
            userId: auth.id
        });
    }

    // Optional: Get transfer history for specific shop
    @Get(':shopId/transfers')
    async getShopTransferHistory(
        @Param('shopId') shopId: string,
        @Query('productId') productId?: string,
        @Query('startDate') startDate?: string,
        @Query('endDate') endDate?: string
    ) {
        return await this.shopService.getTransferHistory(
            parseInt(shopId),
            productId ? parseInt(productId) : undefined,
            startDate ? new Date(startDate) : undefined,
            endDate ? new Date(endDate) : undefined
        );
    }

    
    // ==================== TRANSFER MANAGEMENT ====================


    @Get('transfers/history')
    async getTransferHistory(
        @Query('shopId') shopId?: string,
        @Query('productId') productId?: string,
        @Query('startDate') startDate?: string,
        @Query('endDate') endDate?: string
    ) {
        return await this.shopService.getTransferHistory(
            shopId ? parseInt(shopId) : undefined,
            productId ? parseInt(productId) : undefined,
            startDate ? new Date(startDate) : undefined,
            endDate ? new Date(endDate) : undefined
        );
    }

}