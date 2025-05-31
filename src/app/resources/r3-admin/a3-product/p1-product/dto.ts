// ===========================================================================>> Custom Library
import { IsBase64Image } from '@app/core/decorators/base64-image.decorator'
import { IsNotEmpty, IsNumber, IsOptional, IsPositive, IsString, ValidateIf } from 'class-validator'

export class CreateProductDto {
    @IsString()
    @IsNotEmpty()
    name: string;

    @IsString()
    @IsNotEmpty()
    code: string;

    @IsNumber()
    @IsPositive()
    type_id: number;
    total_item: number

    sub_type_id: number
    
    @IsNumber()
    @IsPositive()
    @IsOptional()
    discount?: number;

    @IsNumber()
    @IsPositive()
    unit_price: number;

    @IsString()
    @IsNotEmpty()
    @IsBase64Image({ message: 'New image must be a valid base64 encoded JPEG or PNG.' })
    image: string;
}

export class UpdateProductDto {
    @IsString()
    @IsNotEmpty()
    @IsOptional()
    name?: string;

    @IsString()
    @IsNotEmpty()
    @IsOptional()
    code?: string;

    @IsNumber()
    @IsPositive()
    @IsOptional()
    type_id?: number;
    
    @IsNumber()
    @IsPositive()
    @IsOptional()
    discount?: number;

    @IsNumber()
    @IsPositive()
    @IsOptional()
    unit_price?: number;

    @IsString()
    @IsOptional()
    image?: string;
}