import { Table, Column, DataType,Model, HasMany } from "sequelize-typescript";
import Order from "../order/order.model";

@Table({ tableName: 'customer', createdAt: 'created_at', updatedAt: 'updated_at' })
class Customer extends Model<Customer> {
    @Column({ primaryKey: true, autoIncrement: true })
    id: number;

    @Column({ allowNull: false, type: DataType.STRING(100) })
    name: string;

    @Column({ allowNull: false, type: DataType.STRING(50), unique: true })
    phone: string; // Unique! This prevents duplicates

    @Column({ allowNull: true, type: DataType.STRING(100) })
    email?: string;

    @Column({ allowNull: true, type: DataType.STRING(50), unique: true })
    id_number?: string; // National ID - unique

    @Column({ allowNull: true, type: DataType.STRING(50) })
    driving_license?: string;

    @Column({ allowNull: true, type: DataType.STRING(255) })
    face_image?: string;

    @Column({ allowNull: true, type: DataType.TEXT })
    address?: string;

    @Column({ allowNull: true, type: DataType.TEXT })
    notes?: string;

    @Column({ allowNull: false, type: DataType.BOOLEAN, defaultValue: true })
    is_active: boolean;

    created_at: Date;
    updated_at: Date;

    // Relationships
    @HasMany(() => Order)
    orders: Order[];
}
export default Customer;