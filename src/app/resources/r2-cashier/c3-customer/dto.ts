import { IsBase64Image } from '@app/core/decorators/base64-image.decorator'
import { IsArray, IsBoolean, IsNotEmpty, IsOptional, IsString, Length, Matches, MinLength } from 'class-validator'
export class CreateCustomerDto {
    @IsString()
    @IsNotEmpty()
    name: string;

    @IsNotEmpty()
    @IsArray()
    role_ids: number[];

    @IsString()
    @IsNotEmpty({ message: 'Phone number is required' })
    @Length(8, 15, { message: 'Phone must be between 8-15 characters' })
    @Matches(/^(\+855|0)[1-9]\d{7,8}$/, {
        message: 'Phone must be valid Cambodia phone number'
    })
    phone: string;

    @IsString()
    @IsOptional()
    email?: string;

    @MinLength(6)
    @IsString()
    password: string;

    @IsString()
    @IsNotEmpty()
    @IsBase64Image({ 
        message: 'Invalid image format. Image must be base64 encoded JPEG or PNG.' 
    })
    avatar: string;

    @IsString()
    @IsOptional()
    address?: string;

    @IsNotEmpty()
    creator_id: number;
}

export class UpdateCustomerDto {
    @IsString()
    @IsOptional()
    name?: string;

    @IsArray()
    @IsOptional()
    role_ids?: number[];

    @Matches(/^(\+855|0)[1-9]\d{7,8}$/, {
        message: 'Phone must be valid Cambodia phone number'
    })
    @IsOptional()
    phone?: string;

    @IsString()
    @IsOptional()
    email?: string;

    @IsString()
    @IsOptional()
    @IsBase64Image({ 
        message: 'Invalid image format. Image must be base64 encoded JPEG or PNG.' 
    })
    avatar?: string;

    @IsString()
    @IsOptional()
    address?: string;
}

export class UpdateCustomerPasswordDto {
    @MinLength(6)
    @IsString()
    @IsNotEmpty()
    current_password: string;

    @MinLength(6)
    @IsString()
    @IsNotEmpty()
    new_password: string;
}