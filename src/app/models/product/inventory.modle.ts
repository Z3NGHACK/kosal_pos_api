// ================================================================================================= Third Party Library
import { BelongsTo, Column, DataType, ForeignKey, HasMany, Model, Table } from 'sequelize-typescript';

// ================================================================================================= Custom Library
import Product from './product.model';
import StockItem from './stock_item.model'

@Table({ tableName: 'inventory', createdAt: 'created_at', updatedAt: 'updated_at' })
class Inventory extends Model<Inventory> {
    @Column({ primaryKey: true, autoIncrement: true })                  id: number;
    @ForeignKey(() => Product) @Column({ onDelete: 'CASCADE' })         product_id: number;
    @Column({ allowNull: false, type: DataType.INTEGER, defaultValue: 0 }) 
                                                                        quantity: number;
    @Column({ allowNull: true, type: DataType.INTEGER })                reorder_level: number;
    @Column({ allowNull: true, type: DataType.INTEGER })                optimal_stock: number;
    @Column({ allowNull: true, type: DataType.STRING(50) })             location: string;
    
    created_at: Date
    updated_at: Date
    
    @BelongsTo(() => Product)                                           product: Product;
  }
export default Inventory;