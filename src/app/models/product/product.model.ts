// // ================================================================================================= Third Party Library
// import { BeforeCreate, BelongsTo, Column, DataType, ForeignKey, HasMany, Model, Table } from 'sequelize-typescript';

// // ================================================================================================= Custom Library
// import OrderDetails from '@app/models/order/detail.model';
// import User from '@app/models/user/user.model';
// import ProductType from './type.model';
// import Stock from './stock.model';
// import SubTypeProduct from './sub_type.model';

// @Table({ tableName: 'product', createdAt: 'created_at', updatedAt: 'updated_at' })
// class Product extends Model<Product> {

//     // ============================================================================================= Primary Key
//     @Column({ primaryKey: true, autoIncrement: true })                                              id: number;

//     // ============================================================================================= Foreign Key
//     @ForeignKey(() => ProductType) @Column({ onDelete: 'RESTRICT' })                                type_id: number;
//     @ForeignKey(() => SubTypeProduct) @Column({ onDelete: 'RESTRICT' })                             sub_type_id: number;
//     @ForeignKey(() => User) @Column({ onDelete: 'CASCADE' })                                        creator_id: number;

//     // ============================================================================================= Field
//     @Column({ allowNull: false, unique: true, type: DataType.STRING(100) })                         code: string;
//     @Column({ allowNull: false, type: DataType.STRING(100) })                                       name: string;
//     @Column({ allowNull: true, type: DataType.STRING(100) })                                        image?: string;
//     @Column({ allowNull: true, type: DataType.DOUBLE })                                             unit_price?: number;
//     @Column({ allowNull: true, type: DataType.INTEGER })                                             total_item?: number;
//     @Column({ allowNull: false, type: DataType.DECIMAL(10, 2), defaultValue: 0 })                   discount: number;
//     created_at: Date

//     @Column({ 
//         allowNull: false, 
//         unique: true, 
//         type: DataType.STRING(13) // EAN-13 is 13 digits
//     })  
//     barcode: string;

//     // ===== Auto-generate barcode before creation =====
//     @BeforeCreate
//     static generateBarcode(instance: Product) {
//         if (!instance.barcode) {
//             instance.barcode = Product.generateEAN13();
//         }
//     }

//     // ===== EAN-13 Barcode Generator =====
//     public static generateEAN13(): string {  // Changed from private to public
//         // 1. Generate 12 random digits (first 12 of EAN-13)
//         const random12Digits = Array.from({ length: 12 }, () => 
//             Math.floor(Math.random() * 10)).join('');

//         // 2. Calculate the 13th digit (checksum)
//         const checksum = Product.calculateEAN13Checksum(random12Digits);

//         // 3. Return full 13-digit barcode
//         return random12Digits + checksum;
//     }

//     // ===== Checksum Calculator for EAN-13 =====
//     private static calculateEAN13Checksum(barcode12: string): number {
//         let sum = 0;
//         for (let i = 0; i < 12; i++) {
//             const digit = parseInt(barcode12[i]);
//             sum += (i % 2 === 0) ? digit : digit * 3; // Alternate weights
//         }
//         return (10 - (sum % 10)) % 10;
//     }

//     // ===========================================================================================>> Many to One
//     @BelongsTo(() => ProductType)                                                                   type: ProductType;
//     @BelongsTo(() => SubTypeProduct)                                                                subType: SubTypeProduct;
//     // @BelongsTo(() => Stock)                                                                         stock: Stock;
//     @BelongsTo(() => User)                                                                          creator: User;

//     // ===========================================================================================>> One to Many
//     @HasMany(() => OrderDetails)                                                                    pod: OrderDetails[];
//     @HasMany(() => Stock)                                                                           stocks: Stock[];
// }
// export default Product;

// src/app/models/product.model.ts
import { BeforeCreate, BelongsTo, Column, DataType, DeletedAt, ForeignKey, HasMany, Model, Table } from 'sequelize-typescript';
import OrderDetails from '@app/models/order/detail.model';
import User from '@app/models/user/user.model';
import ProductType from './type.model';
import Stock from './stock.model';
import SubTypeProduct from './sub_type.model'; // This is now your Shop

@Table({ tableName: 'product', createdAt: 'created_at', updatedAt: 'updated_at' })
class Product extends Model<Product> {

    @Column({ primaryKey: true, autoIncrement: true })
    id: number;

    @ForeignKey(() => ProductType)
    @Column({ onDelete: 'RESTRICT' })
    type_id: number;

    // sub_type_id is now the Shop ID
    @ForeignKey(() => SubTypeProduct)
    @Column({ onDelete: 'RESTRICT' })
    sub_type_id: number;

    @ForeignKey(() => User)
    @Column({ onDelete: 'CASCADE' })
    creator_id: number;

    // CHANGED: Removed unique: true from code (allows same code in different shops)
    @Column({ allowNull: false, type: DataType.STRING(100) })
    code: string;

    @Column({ allowNull: false, type: DataType.STRING(100) })
    name: string;

    @Column({ allowNull: true, type: DataType.STRING(100) })
    image?: string;

    @Column({ allowNull: true, type: DataType.DOUBLE })
    unit_price?: number;

    // We keep total_item here for simplicity in this architecture
    @Column({ allowNull: true, type: DataType.INTEGER, defaultValue: 0 })
    total_item?: number;

    @Column({ allowNull: false, type: DataType.DECIMAL(10, 2), defaultValue: 0 })
    discount: number;

    created_at: Date;

    @DeletedAt
    deleted_at?: Date;

    // CHANGED: Removed unique: true from barcode
    @Column({ allowNull: false, type: DataType.STRING(13) })
    barcode: string;

    @BeforeCreate
    static generateBarcode(instance: Product) {
        if (!instance.barcode) {
            instance.barcode = Product.generateEAN13();
        }
    }

    public static generateEAN13(): string {
        const random12Digits = Array.from({ length: 12 }, () => Math.floor(Math.random() * 10)).join('');
        const checksum = Product.calculateEAN13Checksum(random12Digits);
        return random12Digits + checksum;
    }

    private static calculateEAN13Checksum(barcode12: string): number {
        let sum = 0;
        for (let i = 0; i < 12; i++) {
            const digit = parseInt(barcode12[i]);
            sum += (i % 2 === 0) ? digit : digit * 3;
        }
        return (10 - (sum % 10)) % 10;
    }

    @BelongsTo(() => ProductType)
    type: ProductType;

    // subType is now the Shop
    @BelongsTo(() => SubTypeProduct)
    subType: SubTypeProduct;

    @BelongsTo(() => User)
    creator: User;

    @HasMany(() => OrderDetails)
    pod: OrderDetails[];

    @HasMany(() => Stock)
    stocks: Stock[];
}
export default Product;