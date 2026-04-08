import { Table, Column, ForeignKey, DataType, BelongsTo, Model } from "sequelize-typescript";
import OrderDetails from "../order/detail.model";
import User from "../user/user.model";
import { LoanItem } from "./loan.item.model";

@Table({ tableName: 'loan_payment', createdAt: 'created_at', updatedAt: 'updated_at' })
class LoanPayment extends Model<LoanPayment> {
    @Column({ primaryKey: true, autoIncrement: true })
    id: number;

    @ForeignKey(() => OrderDetails)
    @Column({ onDelete: 'CASCADE' })
    order_detail_id: number;

    // Add this foreign key
    @ForeignKey(() => LoanItem)
    @Column({ 
        allowNull: false,           // usually not nullable
        onDelete: 'CASCADE'         // or 'SET NULL' depending on business rule
    })
    loan_item_id: number;


    @Column({ allowNull: false, type: DataType.DECIMAL(10, 2) })
    amount: number;

    @Column({ allowNull: false, type: DataType.DATE })
    payment_date: Date;

    @Column({ allowNull: true, type: DataType.STRING(50) })
    payment_method?: string; // cash, bank transfer, etc.

    @Column({ allowNull: true, type: DataType.TEXT })
    notes?: string;

    @ForeignKey(() => User)
    @Column({ onDelete: 'SET NULL', allowNull: true })
    recorded_by?: number;

    created_at: Date;
    updated_at: Date;

    @BelongsTo(() => OrderDetails)
    orderDetail: OrderDetails;
    
    @BelongsTo(() => LoanItem)
    loanItem: LoanItem;

    @BelongsTo(() => User)
    recorder: User;
}
export default LoanPayment;