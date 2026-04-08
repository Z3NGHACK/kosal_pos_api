// // ================================================================================================= Third Party Library
// import { BelongsTo, BelongsToMany, Column, DataType, HasMany, Model, Table } from 'sequelize-typescript';
// import * as bcrypt from 'bcryptjs';

// // ================================================================================================= Custom Library
// import { ActiveEnum } from 'src/app/enums/active.enum';

// import Order        from '../order/order.model';
// import Product      from '../product/product.model';

// import UserRoles    from './user_roles.model';
// import Role         from './role.model';
// import UserOTP      from './user_otps.model';
// import Stock from '../product/stock.model';

// @Table({ tableName: 'user', createdAt: 'created_at', updatedAt: 'updated_at', deletedAt: 'deleted_at', paranoid: true })
// // User Model
// class User extends Model<User> {
//     // ============================================================================================= Primary Key
//     @Column({ primaryKey: true, autoIncrement: true })                                              id: number;

//     // ============================================================================================= Field
//     @Column({ allowNull: true, type: DataType.STRING(200), defaultValue: 'static/avatar.png' })     avatar: string;
//     @Column({ allowNull: false, type: DataType.STRING(50) })                                        name: string;
//     @Column({ allowNull: true, type: DataType.STRING(100) })                                        email: string;
//     @Column({ allowNull: false,type: DataType.STRING(100) })                                        phone: string;
//     @Column({ allowNull: false, type: DataType.STRING(100), set(value: string) 
//         {const salt = bcrypt.genSaltSync(10);
//         const hash = bcrypt.hashSync(value, salt);
//             this.setDataValue('password', hash);
//         },
//     })                                                                                              password: string;
//     @Column({ allowNull: false, type: DataType.INTEGER, defaultValue: ActiveEnum.ACTIVE })          is_active: ActiveEnum;
//     @Column({ allowNull: true, type: DataType.INTEGER })                                            creator_id: number;
//     @Column({ allowNull: true, type: DataType.INTEGER })                                            updater_id: number;
//     @Column({ allowNull: true, type: DataType.STRING(100) })                                        address: string;
//     @Column({ allowNull: true, type: DataType.STRING(100) })                                        store_name: string;
//     @Column({ allowNull: true, type: DataType.DATE, defaultValue: new Date() })                     last_login?: Date;
//     created_at: Date;

//     // ===========================================================================================>> Many to One
//     @BelongsTo(() => User, { foreignKey: 'creator_id', as: 'creator' })                             creator: User;
//     @BelongsTo(() => User, { foreignKey: 'updater_id', as: 'updater' })                             updater: User;
    
//     // ===========================================================================================>> One to Many
//     @HasMany(() => UserRoles)                                                                       role: UserRoles[];
//     @HasMany(() => Product)                                                                         create_pos: Product[];
//     @HasMany(() => UserOTP)                                                                         otps: UserOTP[];
    
//     // New relationships for Orders - one user can have many orders as different roles
//     @HasMany(() => Order, { foreignKey: 'cashier_id', as: 'cashierOrders' })                        cashierOrders: Order[];
//     @HasMany(() => Order, { foreignKey: 'customer_id', as: 'customerOrders' })                       customerOrders: Order[];
//     @HasMany(() => Order, { foreignKey: 'driver_id', as: 'driverOrders' })                           driverOrders: Order[];
    
//     // ===========================================================================================>> Many to Many
//     @BelongsToMany(() => Role, () => UserRoles)                                                     roles: Role[];
//     @HasMany(() => Stock)                                                                           stocks: Stock[];
// }

// export default User;


// src/app/models/user/user.model.ts
import { Table, Column, Model, ForeignKey, BelongsTo, HasMany, DeletedAt, BelongsToMany } from 'sequelize-typescript';
import { DataType } from 'sequelize-typescript';
import * as bcrypt from 'bcryptjs';
import SubTypeProduct from '../product/sub_type.model';
import UserRoles from './user_roles.model';
import Product from '../product/product.model';
import Stock from '../product/stock.model';
import Role from './role.model';
import Shop from '../product/shop.model';


@Table({ tableName: 'user', createdAt: 'created_at', updatedAt: 'updated_at', deletedAt: 'deleted_at', paranoid: true })
class User extends Model<User> {
    @Column({ primaryKey: true, autoIncrement: true })
    id: number;

    @Column({ allowNull: true, type: DataType.STRING(200), defaultValue: 'static/avatar.png' })
    avatar: string;
    
    @Column({ allowNull: false, type: DataType.STRING(50) })
    name: string;
    
    @Column({ allowNull: true, type: DataType.STRING(100) })
    email: string;
    
    @Column({ allowNull: false, type: DataType.STRING(100) })
    phone: string;
    
    @Column({ 
        allowNull: false, 
        type: DataType.STRING(100), 
        set(value: string) {
            const salt = bcrypt.genSaltSync(10);
            const hash = bcrypt.hashSync(value, salt);
            this.setDataValue('password', hash);
        },
    })
    password: string;
    
    @Column({ allowNull: false, type: DataType.INTEGER, defaultValue: 1 }) // Adjust enum as needed
    is_active: number;

    @Column({ allowNull: true, type: DataType.INTEGER })
    creator_id: number;
    
    @Column({ allowNull: true, type: DataType.INTEGER })
    updater_id: number;
    
    @Column({ allowNull: true, type: DataType.STRING(100) })
    address: string;
    
    @Column({ allowNull: true, type: DataType.STRING(100) })
    store_name: string; // Keep this if you want a display name separate from the Shop model
    
    // NEW: Link User to a Shop (SubType)
    // @ForeignKey(() => SubTypeProduct)
    // @Column({ allowNull: true, type: DataType.INTEGER })
    // sub_type_id: number;
    @ForeignKey(() => Shop) 
    // NOTE: We keep the column name 'sub_type_id' to avoid creating a new database column, 
    // but logically it now points to the Shop table.
    @Column({ allowNull: true, type: DataType.INTEGER })
    shop_id: number;



    @Column({ allowNull: true, type: DataType.DATE, defaultValue: new Date() })
    last_login?: Date;
    
    created_at: Date;

    @BelongsTo(() => User, { foreignKey: 'creator_id', as: 'creator' })
    creator: User;
    
    @BelongsTo(() => User, { foreignKey: 'updater_id', as: 'updater' })
    updater: User;
    
    // NEW: BelongsTo Shop
    @BelongsTo(() => Shop)
    shop: Shop; 
    
    @HasMany(() => UserRoles)
    role: UserRoles[];
    
    @HasMany(() => Product, { foreignKey: 'creator_id' })
    create_pos: Product[];
    
    @HasMany(() => Stock)
    stocks: Stock[];
    @BelongsToMany(() => Role, () => UserRoles)                                                     roles: Role[];

    // ... Keep your other Order relationships ...
}
export default User;