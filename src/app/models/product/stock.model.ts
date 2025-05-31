// ================================================================================================= Third Party Library
import { BelongsTo, Column, DataType, HasMany, Model, Table, ForeignKey, BeforeCreate, DeletedAt } from 'sequelize-typescript';

// ================================================================================================= Custom Library
import Product from './product.model';
import StockItem from './stock_item.model'
import User from '../user/user.model';

@Table({ tableName: 'stock', createdAt: 'created_at', updatedAt: 'updated_at', paranoid: true,timestamps: true,   })
class Stock extends Model<Stock> {
  // Existing fields
  @Column({ primaryKey    : true, autoIncrement: true })                                  id: number;
  @ForeignKey(() => Product) @Column product_id: number;
  @ForeignKey(() => User) @Column user_id: number;
  @Column({ allowNull     : false, type: DataType.BOOLEAN })                              status: boolean;
  @Column({ allowNull     : true, type: DataType.DATE })                                  stock_in: Date;
  @Column({ allowNull     : true, type: DataType.DATE })                                  stock_out: Date;
    // Core fields
  @Column({ type        : DataType.INTEGER })                                             quantity: number;
  @Column({ type        : DataType.DECIMAL(10, 2) })                                      unit_price: number;
  @Column({ type        : DataType.DECIMAL(10, 2) })                                      total_price: number;
  @Column({ allowNull     : false, type: DataType.ENUM('IN', 'OUT', 'ADJUSTMENT') })      operation_type: 'IN' | 'OUT' | 'ADJUSTMENT';
  @Column({ allowNull     : false, type: DataType.DATE })                                 operation_date: Date;
  
  
  // Additional recommended fields
  @Column({ allowNull     : true, type: DataType.STRING(100) })                            invoice_number: string;
  @Column({ allowNull     : true, type: DataType.TEXT })                                   notes: string;
  
  created_at              : Date
  updated_at              : Date

  @DeletedAt // Add this decorator for soft delete tracking
  deletedAt: Date;
  @BeforeCreate
    static calculateTotal(instance: Stock) {
        instance.total_price = instance.quantity * instance.unit_price;
    }
  @BelongsTo(() => Product)                                                                product: Product;
  @BelongsTo(() => User)                                                                   user: User;
  
  
}
export default Stock;