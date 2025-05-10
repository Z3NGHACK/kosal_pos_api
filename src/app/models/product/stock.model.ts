// ================================================================================================= Third Party Library
import { Column, DataType, HasMany, Model, Table } from 'sequelize-typescript';

// ================================================================================================= Custom Library
import Product from './product.model';
import StockItem from './stock_item.model'

@Table({ tableName: 'stock', createdAt: 'created_at', updatedAt: 'updated_at' })
class Stock extends Model<Stock> {
  // Existing fields
  @Column({ primaryKey: true, autoIncrement: true })                  id: number;
  @Column({ allowNull: false, type: DataType.STRING(100) })           name: string;
  @Column({ allowNull: false, type: DataType.BOOLEAN })               status: boolean;
  @Column({ allowNull: false, type: DataType.DATE })                  stock_in: Date;
  @Column({ allowNull: false, type: DataType.DATE })                  stock_out: Date;
  
  // Additional recommended fields
  @Column({ allowNull: true, type: DataType.STRING(100) })            supplier: string;
  @Column({ allowNull: true, type: DataType.STRING(100) })            invoice_number: string;
  @Column({ allowNull: false, type: DataType.ENUM('pending', 'received', 'partial') }) 
                                                                      reception_status: string;
  @Column({ allowNull: true, type: DataType.INTEGER })                expected_items: number;
  @Column({ allowNull: true, type: DataType.INTEGER })                received_items: number;
  @Column({ allowNull: true, type: DataType.TEXT })                   notes: string;
  
  created_at: Date
  updated_at: Date
  
  // Relations
  // @HasMany(() => Product)                                             products: Product[];
  @HasMany(() => StockItem)                                           stock_items: StockItem[];
}
export default Stock;