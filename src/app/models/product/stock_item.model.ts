// ================================================================================================= Third Party Library
import { BelongsTo, Column, DataType, ForeignKey, HasMany, Model, Table } from 'sequelize-typescript';

// ================================================================================================= Custom Library
import Product from './product.model';
import Stock from './stock.model';

@Table({ tableName: 'stock_item', createdAt: 'created_at', updatedAt: 'updated_at' })
class StockItem extends Model<StockItem> {
    @Column({ primaryKey: true, autoIncrement: true })                  id: number;
    @ForeignKey(() => Stock) @Column({ onDelete: 'CASCADE' })           stock_id: number;
    @ForeignKey(() => Product) @Column({ onDelete: 'RESTRICT' })        product_id: number;
    @Column({ allowNull: false, type: DataType.INTEGER })               quantity: number;
    @Column({ allowNull: true, type: DataType.DOUBLE })                 unit_cost: number;
    @Column({ allowNull: true, type: DataType.DATE })                   expiry_date: Date;
    
    created_at: Date
    
    @BelongsTo(() => Stock)                                             stock: Stock;
    @BelongsTo(() => Product)                                           product: Product;
  }
export default StockItem;