import { Table, Column, Model, ForeignKey, BelongsTo, HasMany, BeforeCreate, DataType } from 'sequelize-typescript';
import Customer from '../user/customer.model';
import OrderDetails from '../order/detail.model';
import LoanPayment from './loan.payment.model';
;

@Table({ tableName: 'loan_item', createdAt: 'created_at', updatedAt: 'updated_at' })
export class LoanItem extends Model<LoanItem> {
    @Column({ primaryKey: true, autoIncrement: true })
    id: number;

    @ForeignKey(() => OrderDetails)
    @Column({ onDelete: 'CASCADE' })
    order_detail_id: number;

    @ForeignKey(() => Customer)
    @Column({ onDelete: 'RESTRICT' })
    customer_id: number;

    @Column({ allowNull: false, type: DataType.DECIMAL(10, 2) })
    total_amount: number;

    @Column({ allowNull: false, type: DataType.DECIMAL(10, 2) })
    initial_payment: number;

    @Column({ allowNull: false, type: DataType.DECIMAL(10, 2) })
    remaining_amount: number;

    @Column({ allowNull: false, type: DataType.DECIMAL(5, 2), defaultValue: 10 })
    commission_rate: number;

    @Column({ allowNull: false, type: DataType.DECIMAL(10, 2) })
    total_with_commission: number;

    @Column({
        allowNull: false,
        type: DataType.ENUM('ACTIVE', 'COMPLETED', 'DEFAULTED'),
        defaultValue: 'ACTIVE'
    })
    status: 'ACTIVE' | 'COMPLETED' | 'DEFAULTED';

    @Column({ allowNull: true, type: DataType.DATE })
    completed_at: Date;

    // ────────────────────────────────────────────────────────────────
    // NEW: Column to track the next alert date
    // ────────────────────────────────────────────────────────────────
    @Column({ allowNull: true, type: DataType.DATE })
    next_reminder_date?: Date;

    @BeforeCreate
    static calculateTotals(instance: LoanItem) {
        const commissionAmount = instance.total_amount * (instance.commission_rate / 100);
        instance.total_with_commission = instance.total_amount + commissionAmount;
        instance.remaining_amount = instance.total_with_commission - instance.initial_payment;
    }

    // Relationships
    @BelongsTo(() => OrderDetails)
    orderDetail: OrderDetails;

    @BelongsTo(() => Customer)
    customer: Customer;

    @HasMany(() => LoanPayment)
    payments: LoanPayment[];
}

// ────────────────────────────────────────────────────────────────
// CRITICAL: This default export is required for the migration to work
// ────────────────────────────────────────────────────────────────
export default LoanItem;