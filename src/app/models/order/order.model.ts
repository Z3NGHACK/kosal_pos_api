// ================================================================================================= Third Party Library
import { BelongsTo, Column, DataType, ForeignKey, HasMany, Model, Table } from 'sequelize-typescript';

// ================================================================================================= Custom Library
import Notifications from '@app/models/notification/notification.model';
import User from '@app/models/user/user.model';
import OrderDetails from './detail.model';
import { OrderStatusEnum } from '@app/enums/order_status.enum';
import Customer from '../user/customer.model';
import Shop from '../product/shop.model';

@Table({ tableName: 'order', createdAt: 'created_at', updatedAt: 'updated_at' })
class Order extends Model<Order> {
    @Column({ primaryKey: true, autoIncrement: true })
    id: number;

    @ForeignKey(() => User) @Column({ onDelete: 'CASCADE' })
    cashier_id: number;

    @ForeignKey(() => User) @Column({ onDelete: 'SET NULL', allowNull: true })
    customer_id?: number; // This was for user accounts

    @ForeignKey(() => User) @Column({ onDelete: 'SET NULL', allowNull: true })
    driver_id?: number;

    // ===== NEW: Link to Customer table =====
    @ForeignKey(() => Customer)
    @Column({ onDelete: 'SET NULL', allowNull: true })
    loan_customer_id?: number; // Foreign key to Customer table
    // =====================================

    @Column({ allowNull: false, unique: true, type: DataType.STRING(10) })
    receipt_number: string;

    @Column({ allowNull: false, type: DataType.DECIMAL(10, 2) })
    total_price: number;

    @Column({ allowNull: true, type: DataType.DATE, defaultValue: new Date() })
    ordered_at?: Date;

    @Column({ allowNull: true, type: DataType.STRING(20), defaultValue: 'Web' })
    platform: string;

    @Column({ allowNull: false, type: DataType.STRING(20) })
    order_methods: string;

    @Column({ allowNull: false, type: DataType.STRING(20) })
    delivery_methods: string;

    @Column({ allowNull: false, type: DataType.STRING(20) })
    payment_methods: string;

    @Column({ allowNull: false, type: DataType.BOOLEAN, defaultValue: false })
    has_loan_items: boolean;

    // Keep these fields for backward compatibility or as cache
    // But loan_customer_id is the source of truth
    @Column({ allowNull: true, type: DataType.STRING(100) })
    loan_customer_name?: string;

    @Column({ allowNull: true, type: DataType.STRING(50) })
    loan_customer_phone?: string;

    @Column({ allowNull: false, type: DataType.BOOLEAN, defaultValue: false })
    customer_accept: boolean;

    @Column({ allowNull: false, type: DataType.BOOLEAN, defaultValue: false })
    deliverer_accept: boolean;

    @Column({ allowNull: false, type: DataType.INTEGER, defaultValue: 0 })
    rating: number;

    @Column({ allowNull: true, type: DataType.DATE })
    customer_accept_at?: Date;

    @Column({ allowNull: true, type: DataType.DATE })
    deliverer_accept_at?: Date;

    @Column({ allowNull: true, type: DataType.STRING(100) })
    customer_feedback: string;

    @Column({
        allowNull: false,
        type: DataType.INTEGER,
        defaultValue: OrderStatusEnum.COMPLETED
    })
    status: OrderStatusEnum;

    created_at: Date;
    updated_at: Date;

    // Relationships
    @BelongsTo(() => User, { foreignKey: 'cashier_id', as: 'cashier' })
    cashier: User;

    @BelongsTo(() => User, { foreignKey: 'customer_id', as: 'customer' })
    customer: User;

    @BelongsTo(() => User, { foreignKey: 'driver_id', as: 'driver' })
    driver: User;

    @BelongsTo(() => Customer, { foreignKey: 'loan_customer_id', as: 'loanCustomer' })
    loanCustomer: Customer; // NEW relationship

    @HasMany(() => OrderDetails)
    details: OrderDetails[];

    @HasMany(() => Notifications)
    notifications: Notifications[];
    
    // Add these lines inside your Order model class:
    @ForeignKey(() => Shop)
    @Column({ allowNull: false })
    shop_id: number;

    @BelongsTo(() => Shop)
    shop: Shop;
}
export default Order;