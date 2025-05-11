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
import { AnyFunction } from 'sequelize/types/utils';
import Product from '@app/models/product/product.model';
import OrderDetails from '@app/models/order/detail.model';
import { OrderStatusEnum } from '@app/enums/order_status.enum';
import ProductType from '@app/models/product/type.model';

interface DelivererWithOrderData extends User {
    n_of_delivery: number;
    lastDelivery: string;
    lastOrder: {
        id: number;
        receipt_number: string;
        total_price: number;
        status: OrderStatusEnum;
        ordered_at: Date;
        formattedDate: string;
        customer: {
            id: number;
            name: string;
            phone: string;
        };
        items: Array<{
            id: number;
            product: string;
            quantity: number;
            price: number;
            productType?: string;
        }>;
    } | null;
}
@Injectable()
export class DeliverService {

    

    async getData(
        page_size: number = 10,
        page: number = 1,
        sortBy?: 'total_price' | 'n_of_delivery' | 'last_login' | 'created_at',
        sortOrder: 'asc' | 'desc' = 'desc',
        key?: string
    ): Promise<{ data: any, total: number, page: number, pageSize: number }> {
        try {
            const where: any = {};
            
            if (key) {
                where[Op.or] = [
                    { name: { [Op.iLike]: `%${key}%` } },
                ];
            }
            
            const totalCustomers = await User.count({
                where,
                include: {
                    model: UserRoles,
                    where: { role_id: RoleEnum.DELIVERER }
                }
            });
            
            const offset = (page - 1) * page_size;
            
            const delivers = await User.findAll({
                where,
                include: {
                    model: UserRoles,
                    where: { role_id: RoleEnum.DELIVERER }
                },
                limit: page_size,
                offset: offset
            });
            
            const deliversWithOrderData = await Promise.all(
                delivers.map(async (deliverer) => {
                    // Get all orders for this deliverer
                    const allOrders = await Order.findAll({
                        where: { driver_id: deliverer.id },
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
                            },
                            {
                                model: User,
                                as: 'customer',
                                attributes: ['id', 'name', 'phone'],
                                paranoid: false
                            }
                        ]
                    });

                    const n_of_delivery = allOrders.length;
                    const lastOrder = allOrders[0]; // Most recent order

                    function formatTimeShort(date: Date): string {
                        const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);
                        
                        const intervals = {
                            year: 31536000,
                            month: 2592000,
                            week: 604800,
                            day: 86400,
                            hour: 3600,
                            minute: 60
                        };
                        
                        for (const [unit, secondsInUnit] of Object.entries(intervals)) {
                            const interval = Math.floor(seconds / secondsInUnit);
                            if (interval >= 1) {
                                return unit === 'hour' || unit === 'minute' 
                                    ? `${interval}${unit[0]}`  // "2h", "5m"
                                    : `${interval}${unit[0]}d`; // "1d", "1w"
                            }
                        }
                        
                        return 'Just now';
                    }
                    
                    const formattedLastOrder = lastOrder ? {
                        id: lastOrder.id,
                        receipt_number: lastOrder.receipt_number,
                        total_price: lastOrder.total_price,
                        status: lastOrder.status,
                        ordered_at: lastOrder.ordered_at,
                        formattedDate: formatTimeShort(new Date(lastOrder.ordered_at)),
                        customer: lastOrder.customer,
                        items: lastOrder.details.map(detail => ({
                            id: detail.id,
                            product: detail.product.name,
                            quantity: detail.qty,
                            price: detail.unit_price,
                            productType: detail.product.type?.name
                        }))
                    } : null;
                    
                    // Format all orders
                    const allOrdersFormatted = allOrders.map(order => ({
                        id: order.id,
                        receipt_number: order.receipt_number,
                        total_price: order.total_price,
                        status: order.status,
                        ordered_at: new Date(order.ordered_at).toISOString().split('T')[0],
                        formattedDate: formatTimeShort(new Date(order.ordered_at)),
                        delivery_method: order.delivery_methods,
                        customer: order.customer,
                        items: order.details.map(detail => ({
                            id: detail.id,
                            product: detail.product.name,
                            quantity: detail.qty,
                            price: detail.unit_price,
                            productType: detail.product.type?.name
                        }))
                    }));
                    
                    return {
                        ...deliverer.get({ plain: true }),
                        n_of_delivery,
                        total_price: formattedLastOrder?.total_price || 0,
                        lastDelivery: formattedLastOrder?.formattedDate || "No deliveries yet",
                        lastOrder: formattedLastOrder,
                        allOrders: allOrdersFormatted, // Add full list of orders
                        allOrdersCount: n_of_delivery // Same as n_of_delivery, but for consistency
                    };
                })
            );

            // Apply sorting after all data is fetched
            if (sortBy) {
                deliversWithOrderData.sort((a, b) => {
                    let valueA, valueB;
                    
                    if (sortBy === 'n_of_delivery') {
                        valueA = a.n_of_delivery;
                        valueB = b.n_of_delivery;
                    } 
                    else if (sortBy === 'total_price') {
                        valueA = a.total_price || 0;
                        valueB = b.total_price || 0;
                    }
                    else {
                        // For other fields that exist directly on the User model
                        valueA = a[sortBy];
                        valueB = b[sortBy];
                    }
                    
                    if (valueA === undefined || valueB === undefined) return 0;
                    
                    return sortOrder === 'asc' 
                        ? (valueA > valueB ? 1 : -1)
                        : (valueA < valueB ? 1 : -1);
                });
            }
            
            return {
                data: deliversWithOrderData,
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
    async getTotalDeliver() {
        try {
            const result = await Order.findAndCountAll({
                where: {
                    driver_id: {
                        [Op.not]: null
                    },
                    status: 5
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
    async updateOrder(id:number, status: number){
        let delivererStatus;
        let statusChange;
        if(status === 1){
            delivererStatus = true
            statusChange = 2
        }else if(status === 2){
            delivererStatus = false
            statusChange = 4
        }
        await Order.update({
            deliverer_accept: delivererStatus,
            deliverer_accept_at: new Date(),
            status: statusChange
        }, {
            where: { id }
        });
        return ; 
    }
}
