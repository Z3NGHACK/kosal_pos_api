// ================================================================================================= Third Party Library
import { BelongsTo, Column, DataType, ForeignKey, HasMany, Model, Table } from 'sequelize-typescript';

// ================================================================================================= Custom Library
import Notifications from '@app/models/notification/notification.model';
import User from '@app/models/user/user.model';
import OrderDetails from './detail.model';
import { OrderStatusEnum } from '@app/enums/order_status.enum';

@Table({ tableName: 'order', createdAt: 'created_at', updatedAt: 'updated_at' })
class Order extends Model<Order> {
    // ============================================================================================= Primary Key
    @Column({ primaryKey: true, autoIncrement: true })                                              id: number;

    // ============================================================================================= Foreign Key
    @ForeignKey(() => User) @Column({ onDelete: 'CASCADE' })                                        cashier_id: number;
    @ForeignKey(() => User) @Column({ onDelete: 'SET NULL', allowNull: true })                      customer_id?: number;
    @ForeignKey(() => User) @Column({ onDelete: 'SET NULL', allowNull: true })                      driver_id?: number;

    // ============================================================================================= Field
    @Column({ allowNull: false, unique: true, type: DataType.STRING(10) })                          receipt_number  : string;
    @Column({ allowNull: false, type: DataType.DECIMAL(10, 2) })                                    total_price: number;
    @Column({ allowNull: true, type: DataType.DATE, defaultValue: new Date() })                     ordered_at?     : Date;
    @Column({ allowNull: true, type: DataType.STRING(20), defaultValue: 'Web'})                     platform        : string;
    @Column({ allowNull: false, type: DataType.STRING(20)})                                         order_methods   : string;
    @Column({ allowNull: false, type: DataType.STRING(20)})                                         delivery_methods: string;
    @Column({ allowNull: false, type: DataType.STRING(20)})                                         payment_methods: string;

    @Column({ allowNull: false, type: DataType.BOOLEAN, defaultValue: false})                       customer_accept: boolean;
    @Column({ allowNull: false, type: DataType.BOOLEAN, defaultValue: false})                       deliverer_accept: boolean;
    @Column({ allowNull: false, type: DataType.INTEGER, defaultValue: 0 })                          rating: number;
    @Column({ allowNull: true, type: DataType.DATE, defaultValue: new Date() })                     customer_accept_at?     : Date;
    @Column({ allowNull: true, type: DataType.DATE, defaultValue: new Date() })                     deliverer_accept_at?     : Date;
    @Column({ allowNull: true, type: DataType.STRING(100)})                                         customer_feedback: string;
    @Column({
        allowNull: false,
        type: DataType.INTEGER,
        defaultValue: OrderStatusEnum.COMPLETED
    })                                                                                              status: OrderStatusEnum;
    @Column({
        allowNull: false,
        type: DataType.DATE,
        defaultValue: DataType.NOW,
        field: 'created_at'  // This maps the property to the database column
    })
    created_at: Date;
    
    // ============================================================================================= Many to One
    // Establish proper BelongsTo relationships to User model for each role
    @BelongsTo(() => User, { foreignKey: 'cashier_id', as: 'cashier' })                             cashier: User;
    @BelongsTo(() => User, { foreignKey: 'customer_id', as: 'customer' })                           customer: User;
    @BelongsTo(() => User, { foreignKey: 'driver_id', as: 'driver' })                               driver: User;

    // ============================================================================================= One to Many
    @HasMany(() => OrderDetails)                                                                    details: OrderDetails[];
    @HasMany(() => Notifications)                                                                   notifications: Notifications[];
}

export default Order;