import { Type } from "class-transformer";
import { IsString, IsNotEmpty, IsOptional, IsEmail, Length, IsNumber, IsPositive, IsDateString } from "class-validator";
export class CreateOrderDto {
    platform: string;
    cart: string; // JSON array of cart items
    order_methods?: string;
    delivery_methods?: string;
    payment_methods?: string;
    
    // Option 1: Use existing customer ID
    loan_customer_id?: number;
    
    // Option 2: Create new customer (if loan_customer_id not provided)
    loan_customer_name?: string;
    loan_customer_phone?: string;
    loan_customer_email?: string;
    loan_customer_id_number?: string;
    loan_customer_driving_license?: string;
    loan_customer_face_image?: string;
    loan_customer_address?: string;
    loan_customer_notes?: string;
}

export class CreateCustomerDto {
    @IsString()
    @IsNotEmpty({ message: 'Name is required' })
    name: string;

    @IsString()
    @IsNotEmpty({ message: 'Phone number is required' })
    @Length(8, 15, { message: 'Phone must be between 8-15 characters' })
    phone: string;               // ← this prevents undefined/null

    @IsEmail()
    @IsOptional()
    private _email?: string;
    public get email(): string {
        return this._email;
    }
    public set email(value: string) {
        this._email = value;
    }

    @IsString()
    @IsOptional()
    id_number?: string;

    @IsString()
    @IsOptional()
    driving_license?: string;

    @IsString()
    @IsOptional()
    face_image?: string;

    @IsString()
    @IsOptional()
    address?: string;

    @IsString()
    @IsOptional()
    notes?: string;
}
export class UpdateCustomerDto {
    name?: string;
    phone?: string;
    email?: string;
    id_number?: string;
    driving_license?: string;
    face_image?: string;
    address?: string;
    notes?: string;
    is_active?: boolean;
}

// Cart item structure
export interface CartItem {
    product_id: number;
    quantity: number;
    selling_price: number; // The actual price you're selling at
    payment_status: 'PAID' | 'LOAN';
    initial_payment?: number; // Only for LOAN items
    commission_rate?: number; // Only for LOAN items
}

export class AddLoanPaymentDto {
    @IsNumber({}, { message: 'order_detail_id must be a number' })
    order_detail_id: number;

    @IsNumber({}, { message: 'amount must be a number' })
    @IsPositive({ message: 'amount must be positive' })
    amount: number;

    @IsOptional()
    payment_date?: any;

    @IsOptional()
    @IsString()
    payment_method?: string;

    @IsOptional()
    @IsString()
    notes?: string;
}