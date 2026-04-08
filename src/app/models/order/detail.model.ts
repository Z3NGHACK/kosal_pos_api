
// ================================================================================================= Third Party Library
import { BelongsTo, Column, DataType, ForeignKey, HasMany, Model, Table } from 'sequelize-typescript';

// ================================================================================================= Custom Library
import Product from '../product/product.model';
import Order from './order.model';
import LoanPayment from '../loan/loan.payment.model';

@Table({ tableName: 'order_details', createdAt: 'created_at', updatedAt: 'updated_at' })
class OrderDetails extends Model<OrderDetails> {
    @Column({ primaryKey: true, autoIncrement: true })
    id: number;

    @ForeignKey(() => Order) @Column({ onDelete: 'CASCADE' })
    order_id: number;

    @ForeignKey(() => Product) @Column({ onDelete: 'CASCADE' })
    product_id: number;

    @Column({ allowNull: true, type: DataType.DOUBLE })
    unit_price?: number; // Original product price

    @Column({ type: DataType.DECIMAL(10, 2) })
    selling_price: number; // Actual selling price (may include commission)

    @Column({ type: DataType.DECIMAL(10, 2) })
    price_difference: number;

    @Column({ allowNull: false, type: DataType.INTEGER, defaultValue: 0 })
    qty: number;

    // ===== NEW: Loan/Payment tracking fields =====
    @Column({
        allowNull: false,
        type: DataType.ENUM('PAID', 'LOAN'),
        defaultValue: 'PAID'
    })
    payment_status: 'PAID' | 'LOAN';

    @Column({ allowNull: true, type: DataType.DECIMAL(10, 2) })
    initial_payment?: number; // First payment when creating order

    @Column({ allowNull: true, type: DataType.DECIMAL(10, 2) })
    total_paid?: number; // Running total of all payments

    @Column({ allowNull: true, type: DataType.DECIMAL(10, 2) })
    remaining_balance?: number; // Amount still owed

    @Column({ allowNull: true, type: DataType.DECIMAL(5, 2), defaultValue: 0 })
    commission_rate?: number; // Commission percentage if any

    @Column({ allowNull: true, type: DataType.DATE })
    fully_paid_at?: Date; // When the loan was completed
    // ===== End loan fields =====

    created_at: Date;

    @BelongsTo(() => Order)
    order: Order;

    @BelongsTo(() => Product)
    product: Product;

    @HasMany(() => LoanPayment)
    loanPayments: LoanPayment[];
}
export default OrderDetails;