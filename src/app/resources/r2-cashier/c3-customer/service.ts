// ===========================================================================>> Core Library
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';

// ===========================================================================>> Third party Library
import { Op, Sequelize } from 'sequelize';
// ===========================================================================>> Costom Library
import User from '@app/models/user/user.model';
import { RoleEnum } from '@app/enums/role.enum';
import UserRoles from '@app/models/user/user_roles.model';
import Order from '@app/models/order/order.model';
import { formatDistanceToNow } from 'date-fns';

interface CustomerWithOrderData extends User {
    n_of_invoice: number;
    total_spent: number;
    lastOrder: string;
}
@Injectable()
export class CustomerService {
    async getData(
        page_size: number = 10,
        page: number = 1,
        sortBy?: 'total_spent' | 'n_of_invoice' | 'last_login' | 'created_at',
        sortOrder: 'asc' | 'desc' = 'desc',
        key?: string
        ): Promise<{ data: any, total: number, page: number, pageSize: number }> {
        try {
            const where: any = {};
            
            if (key && key.trim() !== '') {
            where[Op.or] = [
                { name: { [Op.iLike]: `%${key}%`  } }
            ];
            }
            
            // Get total count for pagination
            const totalCustomers = await User.count({
            where,
            include: {
                model: UserRoles,
                where: { role_id: RoleEnum.CUSTOMER }
            }
            });
            
            // Calculate offset
            const offset = (page - 1) * page_size;
            
            // Fetch customers with pagination
            const customers = await User.findAll({
            where,
            include: {
                model: UserRoles,
                where: { role_id: RoleEnum.CUSTOMER }
            },
            limit: page_size,
            offset: offset,
            order: sortBy === 'created_at' || sortBy === 'last_login' ? 
                [[sortBy, sortOrder]] : 
                [['created_at', 'DESC']] // Default sorting if not sorting by the fields in the DB
            });
            
            // Then get order data for each customer
            const customersWithOrderData = await Promise.all(
            customers.map(async (customer) => {
                // Get order summary - use type casting for the result
                const orderSummary = await Order.findOne({
                where: { customer_id: customer.id },
                attributes: [
                    [Sequelize.fn('COUNT', Sequelize.col('id')), 'n_of_invoice'],
                    [Sequelize.fn('SUM', Sequelize.col('total_price')), 'total_spent']
                ],
                raw: true
                }) as unknown as { n_of_invoice: number, total_spent: number }; // Type casting
                
                // Get last order
                const lastOrder = await Order.findOne({
                where: { customer_id: customer.id },
                order: [['created_at', 'DESC']],
                attributes: ['created_at'],
                raw: true
                });
                
                return {
                ...customer.toJSON(),
                n_of_invoice: orderSummary?.n_of_invoice || 0,
                total_spent: orderSummary?.total_spent || 0,
                lastOrder: lastOrder?.created_at
                    ? formatDistanceToNow(new Date(lastOrder.created_at), { addSuffix: true })
                    : "No orders yet"
                } as CustomerWithOrderData;
            })
            );
            
            // Apply post-database sorting for calculated fields
            if (sortBy && (sortBy === 'total_spent' || sortBy === 'n_of_invoice')) {
            customersWithOrderData.sort((a, b) => {
                const valueA = a[sortBy] || 0;
                const valueB = b[sortBy] || 0;
                if (sortOrder === 'asc') {
                return valueA - valueB;
                } else {
                return valueB - valueA;
                }
            });
            }
            
            return {
            data: customersWithOrderData,
            total: totalCustomers,
            page: page,
            pageSize: page_size
            };
        } catch (error) {
            console.error('Error in getData:', error);
            // Return empty result on error
            return {
            data: [],
            total: 0,
            page: page,
            pageSize: page_size
            };
        }
    }
}
