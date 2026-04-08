import { Table, Column, Model, HasMany, CreatedAt, UpdatedAt } from 'sequelize-typescript';
import { DataType } from 'sequelize-typescript';
import User from '../user/user.model';
import Stock from './stock.model';

@Table({ 
    tableName: 'shops', 
    createdAt: 'created_at', 
    updatedAt: 'updated_at',
    paranoid: true 
})
export default class Shop extends Model<Shop> {
    @Column({ primaryKey: true, autoIncrement: true })
    id: number;

    @Column({ allowNull: false, type: DataType.STRING(100) })
    name: string;

    @Column({ allowNull: true, type: DataType.STRING(255) })
    address?: string;

    @Column({ allowNull: true, type: DataType.STRING(20) })
    phone?: string;

    @HasMany(() => User)
    users: User[];

    @HasMany(() => Stock)
    stocks: Stock[];
    
    @CreatedAt
    created_at: Date;
    
    @UpdatedAt
    updated_at: Date;


}