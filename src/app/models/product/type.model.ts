// ================================================================================================= Third Party Library
import { Column, CreatedAt, DataType, DeletedAt, HasMany, Model, Table, UpdatedAt } from 'sequelize-typescript';

// ================================================================================================= Custom Library
import Product from './product.model';
import SubTypeProduct from './sub_type.model';

@Table({ 
    tableName: 'products_type', 
    createdAt: 'created_at', 
    updatedAt: 'updated_at',
    paranoid: true // Add soft delete capability if needed
})
class ProductType extends Model<ProductType> {
    // ============================================================================================= Primary Key
    @Column({ 
        primaryKey: true, 
        autoIncrement: true,
        type: DataType.INTEGER
    })                                              
    id: number;

    // ============================================================================================= Fields
    @Column({ 
        allowNull: false, 
        type: DataType.STRING(100),
        unique: true // Ensure type names are unique
    })                                       
    name: string;
    
    @Column({ 
        allowNull: true, 
        type: DataType.STRING(255),
        comment: 'URL or path to type image'
    })                                        
    image?: string;
    
    @Column({
        allowNull: true,
        type: DataType.TEXT,
        comment: 'Optional description of the product type'
    })
    description?: string;
    
    @Column({
        allowNull: false,
        type: DataType.BOOLEAN,
        defaultValue: true,
        comment: 'Whether the type is active'
    })
    is_active: boolean;
    
    @CreatedAt
    created_at: Date;
    
    @UpdatedAt
    updated_at: Date;
    
    @DeletedAt
    deleted_at?: Date;

    // ===========================================================================================>> Relationships
    
    // One-to-Many with SubTypeProduct
    @HasMany(() => SubTypeProduct, {
        foreignKey: 'sub_type_id',
        as: 'subTypes' // Optional alias
    })                                                                  
    subTypes: SubTypeProduct[];
    
    // One-to-Many with Product (direct products without subtype)
    @HasMany(() => Product, {
        foreignKey: 'type_id',
        as: 'products' // Optional alias
    })                                                                         
    products: Product[];

    // ===========================================================================================>> Class Methods
    
    // Example custom method
    static async findActiveTypes() {
        return this.findAll({
            where: { is_active: true },
            include: [
                { 
                    model: SubTypeProduct,
                    where: { is_active: true },
                    required: false 
                }
            ]
        });
    }
}
export default ProductType;