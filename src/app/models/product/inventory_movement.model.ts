// ================================================================================================= Third Party Library
import { BelongsTo, Column, DataType, ForeignKey, HasMany, Model, Table } from 'sequelize-typescript';

// ================================================================================================= Custom Library
import Product from './product.model';
import StockItem from './stock_item.model'

@Table({ tableName: 'inventory_movement', createdAt: 'created_at', updatedAt: 'updated_at' })
class InventoryMovement extends Model<InventoryMovement> {
    @Column({ primaryKey: true, autoIncrement: true })                  id: number;
    @ForeignKey(() => Product) @Column({ onDelete: 'RESTRICT' })        product_id: number;
    @Column({ allowNull: false, type: DataType.ENUM('in', 'out', 'adjustment') }) 
                                                                        movement_type: string;
    @Column({ allowNull: false, type: DataType.INTEGER })               quantity: number;
    @Column({ allowNull: false, type: DataType.STRING(100) })           reference_type: string; // 'order', 'stock', 'adjustment'
    @Column({ allowNull: false, type: DataType.INTEGER })               reference_id: number;
    @Column({ allowNull: true, type: DataType.TEXT })                   notes: string;
    @Column({ allowNull: false, type: DataType.INTEGER })               balance_after: number;
    
    created_at: Date
    
    @BelongsTo(() => Product)                                           product: Product;
  }
export default InventoryMovement;