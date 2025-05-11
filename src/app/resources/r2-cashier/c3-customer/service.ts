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
import { OrderStatusEnum } from '@app/enums/order_status.enum';
import OrderDetails from '@app/models/order/detail.model';
import Product from '@app/models/product/product.model';
import ProductType from '@app/models/product/type.model';

interface CustomerWithOrderData extends User {
    n_of_invoice: number;
    total_spent: number;
    lastOrder: string;
    allOrders: Array<{
        id: number;
        receipt_number: string;
        total_price: number;
        status: OrderStatusEnum;
        ordered_at: string; // Formatted as YYYY-MM-DD
        items: Array<{
            id: number;
            product: string;
            quantity: number;
            price: number;
            productType?: string;
        }>;
    }>;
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
                    { name: { [Op.iLike]: `%${key}%` } }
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
                    [['created_at', 'DESC']]
            });
            
            // Then get order data for each customer
            const customersWithOrderData = await Promise.all(
                customers.map(async (customer) => {
                    // Get all orders for this customer
                    const allOrders = await Order.findAll({
                        where: { customer_id: customer.id },
                        order: [['ordered_at', 'DESC']],
                        include: [
                            {
                                model: OrderDetails,
                                as: 'details',
                                attributes: ['id', 'unit_price', 'qty'],
                                include: [
                                    {
                                        model: Product,
                                        attributes: ['id', 'name'],
                                        include: [
                                            {
                                                model: ProductType,
                                                attributes: ['name'],
                                            }
                                        ]
                                    },
                                ],
                            }
                        ]
                    });

                    // Calculate summary stats
                    const n_of_invoice = allOrders.length;
                    const total_spent = allOrders.reduce((sum, order) => sum + order.total_price, 0);
                    const lastOrder = allOrders[0]; // Most recent order

                    // Format all orders
                    const formattedOrders = allOrders.map(order => ({
                        id: order.id,
                        receipt_number: order.receipt_number,
                        total_price: order.total_price,
                        status: order.status,
                        order_methods: order.order_methods,
                        ordered_at: order.ordered_at.toISOString().split('T')[0], // YYYY-MM-DD format
                        items: order.details.map(detail => ({
                            id: detail.id,
                            product: detail.product.name,
                            quantity: detail.qty,
                            price: detail.unit_price,
                            productType: detail.product.type?.name
                        }))
                    }));
                    
                    return {
                        ...customer.get({ plain: true }),
                        n_of_invoice,
                        total_spent,
                        lastOrder: lastOrder?.ordered_at
                            ? formatDistanceToNow(new Date(lastOrder.ordered_at), { addSuffix: true })
                            : "No orders yet",
                        allOrders: formattedOrders
                    };
                })
            );
            
            // Apply post-database sorting for calculated fields
            if (sortBy && (sortBy === 'total_spent' || sortBy === 'n_of_invoice')) {
                customersWithOrderData.sort((a, b) => {
                    const valueA = a[sortBy] || 0;
                    const valueB = b[sortBy] || 0;
                    return sortOrder === 'asc' ? valueA - valueB : valueB - valueA;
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
            return {
                data: [],
                total: 0,
                page: page,
                pageSize: page_size
            };
        }
    }
    async getTotalOrder() {
        try {
            const result = await Order.findAndCountAll({
                where: {
                    status: 2
                }
            });
            
            return {
                status: 'success',
                total: result.count,
                data: result.rows
            };
        } catch (error) {
            console.error('Error counting orders with drivers:', error);
            throw new Error('Failed to get total deliveries');
        }
    }
    async updateOrder(id:number, status: number, body?: any){
        let customerStatus;
        let statusChange;

        if(status === 1){
            customerStatus = true
            statusChange = OrderStatusEnum.COMPLETED
        }else if(status === 2){
            customerStatus = false
            statusChange = OrderStatusEnum.CANCELLED
        }
        await Order.update({
            customer_accept: customerStatus,
            customer_accept_at: new Date(),
            rating: body.rating,
            customer_feedback: body.feedback,
            status: statusChange
        }, {
            where: { id }
        });
        return ; 
    }
}
