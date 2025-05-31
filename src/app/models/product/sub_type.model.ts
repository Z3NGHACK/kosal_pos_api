// ================================================================================================= Third Party Library
import { Column, DataType, HasMany, Model, Table, ForeignKey, BelongsTo, CreatedAt, UpdatedAt } from 'sequelize-typescript';

// ================================================================================================= Custom Library
import Product from './product.model';
import ProductType from './type.model';

@Table({ tableName: 'sub_types', createdAt: 'created_at', updatedAt: 'updated_at' })
class SubTypeProduct extends Model<SubTypeProduct> {
    @Column({ primaryKey: true, autoIncrement: true })
    id: number;
    
    @Column({ allowNull: false, type: DataType.STRING(100) })
    name: string;
    
    @Column({ allowNull: true, type: DataType.STRING(255) })
    image?: string;
    
    @ForeignKey(() => ProductType)
    @Column({ allowNull: true, type: DataType.INTEGER })
    product_type_id: number;
    
    @BelongsTo(() => ProductType)
    productType: ProductType;
    
    @HasMany(() => Product)
    products: Product[];
    
    @CreatedAt
    created_at: Date;
    
    @UpdatedAt
    updated_at: Date;
}
export default SubTypeProduct;