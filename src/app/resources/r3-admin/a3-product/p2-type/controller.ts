// ===========================================================================>> Core Library
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Post, Put } from "@nestjs/common";

// ===========================================================================>> Custom Library

import { CreateProductTypeDto, UpdateProductTypeDto } from "./dto";

import ProductType             from "@app/models/product/type.model";
import { ProductTypeService }  from "./service";
import { AnyAaaaRecord } from "dns";

@Controller()
export class ProductTypeController {

  constructor(
    private _service: ProductTypeService
  ){}

  // =============================================>> Get Data
  @Get("data")
  async getData(){

    return await this._service.getData();

  }

  // =============================================>> Create
  @Post()
  async create(
    @Body() body: CreateProductTypeDto
  ): Promise<{ data: ProductType; message: string }> {
    return await this._service.create(body);
  }

  // =============================================>> Update
  @Put(":id")
  async update(
    @Param("id", ParseIntPipe) id: number,
    @Body() body: UpdateProductTypeDto
  ): Promise<any> {
    return this._service.update(body, id);
  }

  // =============================================>> Delete
  @Delete(":id")
  @HttpCode(HttpStatus.OK)
  async delete(@Param("id") id: number): Promise<{ message: string }> {
    return await this._service.delete(id);
  }
  @Get('sub')
  async getSubData(){

    return await this._service.getSubData();

  }
  @Get("sub/:id")
  async findSubById(@Param("id") id: number){
    return await this._service.findSubById(id);

  }

  // =============================================>> Create
  @Post('sub')
  async createSub(
    @Body() data: {
      name: string;
      image?: string;
      product_type_id: number;
    }
  ): Promise<{ data: ProductType; message: string }> {
    console.log(data.image)
    return await this._service.createSub(data);
  }

  // =============================================>> Update
  @Put("sub/:id")
  async updateSub(
    @Param("id", ParseIntPipe) id: number,
    @Body() body: any
  ): Promise<any> {
    return this._service.updateSub(id, body);
  }

  // =============================================>> Delete
  @Delete("sub/:id")
  async deleteSub(@Param("id") id: number): Promise<any> {
    return await this._service.deleteSub(id);
  }

}
