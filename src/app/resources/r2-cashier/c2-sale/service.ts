// ===========================================================================>> Core Library
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';

// ===========================================================================>> Third party Library
import { Op, Sequelize } from 'sequelize';
// ===========================================================================>> Costom Library
import OrderDetails from '@app/models/order/detail.model';
import Product from '@app/models/product/product.model';
import ProductType from '@app/models/product/type.model';
import User from '@app/models/user/user.model';
import Order from 'src/app/models/order/order.model';
import { List } from './interface';
import { RoleEnum } from '@app/enums/role.enum';
import UserRoles from '@app/models/user/user_roles.model';
import { formatDistanceToNow } from 'date-fns';
import { DeliveryMethodEnum } from '@app/enums/delivery_method.enum';
import { OrderMethodEnum } from '@app/enums/order_method.enum';
import { OrderStatusEnum } from '@app/enums/order_status.enum';
import { PaymentMethodEnum } from '@app/enums/payment_method.enum';
import { format } from 'date-fns';

@Injectable()
export class SaleService {

    async getUser() {
        const data = await User.findAll({
            attributes: ['id', 'name']
        });

        const orderStatus = Object.entries({
            [OrderStatusEnum.COMPLETED]: 'Completed',
            [OrderStatusEnum.DELIVERED]: 'Delivered',
            [OrderStatusEnum.CANCELLED]: 'Cancelled',
            [OrderStatusEnum.REJECTED]: 'Rejected',
            [OrderStatusEnum.ONGOING]: 'Ongoing'
        }).map(([id, name]) => ({ id: parseInt(id), name }));

        const orderMethod = Object.entries({
            [OrderMethodEnum.WALK_IN]: 'Walk-in',
            [OrderMethodEnum.CALL]: 'Call',
            [OrderMethodEnum.CHAT]: 'Chat',
            [OrderMethodEnum.ONLINE]: 'Online'
        }).map(([id, name]) => ({ id: parseInt(id), name }));

        const deliveryMethod = Object.entries({
            [DeliveryMethodEnum.PICKUP]: 'Pickup',
            [DeliveryMethodEnum.INSTANT]: 'Instant',
            [DeliveryMethodEnum.CAR]: 'Car',
            [DeliveryMethodEnum.MOTOR]: 'Motor'
        }).map(([id, name]) => ({ id: parseInt(id), name }));

        const paymentMethod = Object.entries({
            [PaymentMethodEnum.CASH]: 'Cash',
            [PaymentMethodEnum.CASHONDELIVERY]: 'Cash on Delivery',
            [PaymentMethodEnum.ONLINE]: 'Online',
            [PaymentMethodEnum.BANKTRANSFER]: 'Bank Transfer'
        }).map(([id, name]) => ({ id: parseInt(id), name }));

        return {
            data,
            orderStatus,
            orderMethod,
            deliveryMethod,
            paymentMethod
        };
    }


    async getData(
        userId: number, 
        page_size: number = 100, 
        page: number = 1, 
        key?: string, 
        platform?: string, 
        startDate?: string, 
        endDate?: string,
        // New filter parameters
        orderMethod?: string | number, 
        deliveryMethod?: string | number,
        paymentMethod?: string | number,
        orderStatus?: string | number,

        // createdDateRange: 'today' | 'thisWeek' | 'thisMonth' | 'thisYear' | 'last7Days' | 'last30Days' = 'thisMonth',
        sortBy?: 'ordered_at' | 'total_price',
        sortOrder: 'ASC' | 'DESC' = 'DESC'
    ) {
        try {
            const offset = (page - 1) * page_size;

            // Helper function to convert date to Cambodia's timezone (UTC+7)
            // Updated helper function to handle both string and Date inputs
            const toCambodiaDate = (dateInput: string | Date, isEndOfDay = false): Date => {
                const date = typeof dateInput === 'string' ? new Date(dateInput) : new Date(dateInput);
                const utcOffset = 7 * 60; // UTC+7 offset in minutes
                const localDate = new Date(date.getTime() + utcOffset * 60 * 1000);

                if (isEndOfDay) {
                    localDate.setHours(23, 59, 59, 999); // End of day
                } else {
                    localDate.setHours(0, 0, 0, 0); // Start of day
                }
                return localDate;
            };

            // Calculate start and end dates for the filter
            const start = startDate ? toCambodiaDate(startDate) : null;
            const end = endDate ? toCambodiaDate(endDate, true) : null;
            
            let createdStart: Date | null = null;
            let createdEnd: Date | null = null;
            const now = new Date();

            // if (createdDateRange) {
                
            //     switch (createdDateRange) {
            //         case 'today':
            //             createdStart = toCambodiaDate(new Date(now));
            //             createdEnd = toCambodiaDate(new Date(now), true);
            //             break;
            //         case 'thisWeek':
            //             const weekStart = new Date(now);
            //             weekStart.setDate(now.getDate() - now.getDay());
            //             createdStart = toCambodiaDate(weekStart);
            //             createdEnd = toCambodiaDate(new Date(now), true);
            //             break;
            //         case 'thisMonth':
            //             const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
            //             createdStart = toCambodiaDate(monthStart);
            //             createdEnd = toCambodiaDate(new Date(now), true);
            //             break;
            //         case 'thisYear':
            //             const yearStart = new Date(now.getFullYear(), 0, 1);
            //             createdStart = toCambodiaDate(yearStart);
            //             createdEnd = toCambodiaDate(new Date(now), true);
            //             break;
            //         case 'last7Days':
            //             const sevenDaysAgo = new Date(now);
            //             sevenDaysAgo.setDate(now.getDate() - 7);
            //             createdStart = toCambodiaDate(sevenDaysAgo);
            //             createdEnd = toCambodiaDate(new Date(now), true);
            //             break;
            //         case 'last30Days':
            //             const thirtyDaysAgo = new Date(now);
            //             thirtyDaysAgo.setDate(now.getDate() - 30);
            //             createdStart = toCambodiaDate(thirtyDaysAgo);
            //             createdEnd = toCambodiaDate(new Date(now), true);
            //             break;
            //     }
            //}
            
            const sampleData = await Order.findOne({
                order: [['created_at', 'DESC']],
                attributes: ['created_at']
            });

            const where: any = {
                [Op.and]: [
                    key
                        ? Sequelize.where(
                            Sequelize.literal(`CAST("receipt_number" AS TEXT)`),
                            { [Op.like]: `%${key}%` }
                        )
                        : null,
                    platform !== null && platform !== undefined 
                        ? { platform }
                        : null,
                    start && end
                        ? { ordered_at: { [Op.between]: [start, end] } }
                        : null,
                    // New filters for order_methods, delivery_methods, payment_methods, and status
                    orderMethod !== null && orderMethod !== undefined
                        ? typeof orderMethod === 'number' 
                            ? { order_methods: orderMethod.toString() }
                            : { order_methods: orderMethod }
                        : null,
                    deliveryMethod !== null && deliveryMethod !== undefined
                        ? typeof deliveryMethod === 'number' 
                            ? { delivery_methods: deliveryMethod.toString() }
                            : { delivery_methods: deliveryMethod }
                        : null,
                    paymentMethod !== null && paymentMethod !== undefined
                        ? typeof paymentMethod === 'number' 
                            ? { payment_methods: paymentMethod.toString() }
                            : { payment_methods: paymentMethod }
                        : null,
                    orderStatus !== null && orderStatus !== undefined
                        ? { status: orderStatus }
                        : null,
                    createdStart && createdEnd 
                    ? { 
                        created_at: { 
                            [Op.between]: [
                                createdStart.toISOString(),  // Convert to ISO string
                                createdEnd.toISOString()
                            ] 
                        } 
                    } 
                    : null,
            ].filter(Boolean),// Remove null or undefined filters
            };

            const [data, totalCount, newCount, completedCount, inProgressCount, canceledCount] = await Promise.all([
                Order.findAll({
                attributes: [
                    'id', 
                    'receipt_number', 
                    'total_price', 
                    'platform', 
                    'ordered_at', 
                    'order_methods', 
                    'delivery_methods', 
                    'payment_methods', 
                    'status', 
                    'customer_accept', 
                    'deliverer_accept',
                    'created_at',
                    'customer_accept_at',
                    'deliverer_accept_at',
                    'customer_feedback',
                    'rating'
                ],
                include: [
                    {
                        model: OrderDetails,
                        attributes: ['id', 'unit_price', 'qty'],
                        include: [
                            {
                                model: Product,
                                attributes: ['id', 'name', 'code', 'image', 'discount'],
                                include: [
                                    {
                                        model: ProductType,
                                        attributes: ['name'],
                                    }
                                ]
                            },
                        ],
                    },
                    // Include all three user relationships
                    {
                        model: User,
                        as: 'cashier',
                        attributes: ['id', 'avatar', 'name'],
                        paranoid: false
                    },
                    {
                        model: User,
                        as: 'customer',
                        attributes: ['id', 'avatar', 'name', 'phone', 'address'],
                        paranoid: false
                    },
                    {
                        model: User,
                        as: 'driver',
                        attributes: ['id', 'avatar', 'name', 'phone'],
                        paranoid: false
                    },
                ],
                where: where,
                order: sortBy ? [[sortBy, sortOrder]] : [['created_at', 'DESC']],
                limit: page_size,
                offset,
            }),
            Order.count({ where: where }),
            Order.count({ where: { ...where, status: OrderStatusEnum.ONGOING } }),
            Order.count({ where: { ...where, status: OrderStatusEnum.COMPLETED } }),
            Order.count({ where: { ...where, status: OrderStatusEnum.DELIVERED } }),
            Order.count({ 
                where: { 
                    ...where,
                    [Op.or]: [
                        { status: OrderStatusEnum.CANCELLED },
                        { status: OrderStatusEnum.REJECTED }
                    ]
                }
            })
        ]);

        // Format the data with relative time
        const formattedData = data.map(order => {
            const formattedOrder = order.toJSON();
            
            if (formattedOrder.ordered_at) {
                (formattedOrder as any).ordered_at = formatDistanceToNow(
                    new Date(formattedOrder.ordered_at), 
                    { addSuffix: true }
                );
            }
            if (formattedOrder.deliverer_accept_at) {
                (formattedOrder as any).deliverer_accept_at = formatDistanceToNow(
                    new Date(formattedOrder.deliverer_accept_at), 
                    { addSuffix: true }
                );
            }
            if (formattedOrder.customer_accept_at) {
                (formattedOrder as any).customer_accept_at = formatDistanceToNow(
                    new Date(formattedOrder.customer_accept_at), 
                    { addSuffix: true }
                );
            }
            
            return formattedOrder;
        });

        const totalPages = Math.ceil(totalCount / page_size);

        const dataFormat: List = {
            status: 'success',
            data: formattedData,
            counts: {
                new: newCount,
                completed: completedCount,
                in_progress: inProgressCount,
                canceled: canceledCount
            },
            pagination: {
                page: page,
                limit: page_size,
                totalPage: totalPages,
                total: totalCount,
            },
        };

            return dataFormat;
        } catch (error) {
            throw new BadRequestException(error.message);
        }
    }

    async view(id: number) {
        try {
            const data = await Order.findByPk(id, {
                attributes: ['id', 'receipt_number', 'total_price', 'platform', 'ordered_at'],
                include: [
                    {
                        model: OrderDetails,
                        attributes: ['id', 'unit_price', 'qty'],
                        include: [
                            {
                                model: Product,
                                attributes: ['id', 'name', 'code', 'image'],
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
                        attributes: ['id', 'avatar', 'name'],
                    },
                ],
            });

            const dataFormat = {
                status: 'success',
                data: data,
            };

            return dataFormat;
        } catch (error) {
            throw new BadRequestException(error.message);
        }
    }

    async delete(id: number): Promise<{ message: string }> {
        try {
            const rowsAffected = await Order.destroy({
                where: {
                    id: id
                }
            });

            if (rowsAffected === 0) {
                throw new NotFoundException('Sale record not found.');
            }

            return { message: 'This order has been deleted successfully.' };
        } catch (error) {
            throw new BadRequestException(error.message ?? 'Something went wrong!. Please try again later.', 'Error Delete');
        }
    }
    async getCustomer(){
        const data = await User.findAll({
            include:{
                model: UserRoles,
                where: {role_id: RoleEnum.CUSTOMER}
            }
        })
        return data
    }
    async updateStatus(id: number, status: number): Promise<Order> {
        const order = await Order.findByPk(id);
        
        if (!order) {
        throw new NotFoundException(`Order with ID ${id} not found`);
        }
        await Order.update({
            status: status,
            created_at: new Date()
        }, {
            where: { id }
        });

        
        return order.update({ status });
    }
    async duplicateOrder(id: number): Promise<Order> {
        return Order.sequelize.transaction(async (transaction) => {
        // 1. Find the original order with details
        const originalOrder = await Order.findByPk(id, {
            include: [OrderDetails],
            transaction,
        });

        if (!originalOrder) {
            throw new NotFoundException(`Order with ID ${id} not found`);
        }

        // 2. Generate new receipt number (using your seeder logic)
        const receiptNumber = await this.generateReceiptNumber();

        // 3. Prepare new order data
        const orderData = originalOrder.get({ plain: true });
        delete orderData.id;
        delete orderData.details;

        // 4. Create the duplicated order
        const newOrder = await Order.create({
            ...orderData,
            receipt_number: receiptNumber.toString(),
            ordered_at: new Date(),
            status: OrderStatusEnum.ONGOING, // Reset status to pending
            created_at: new Date(),
        }, { transaction });

        // 5. Duplicate order details
        if (originalOrder.details && originalOrder.details.length > 0) {
            const orderDetailsData = originalOrder.details.map(detail => {
            const detailData = detail.get({ plain: true });
            delete detailData.id;
            return {
                ...detailData,
                order_id: newOrder.id,
            };
            });
            await OrderDetails.bulkCreate(orderDetailsData, { transaction });
        }

        // 6. Calculate and update total price
        const totalPrice = originalOrder.details.reduce((total, detail) => 
            total + (detail.unit_price || 0) * (detail.qty || 0), 0);
        
        await newOrder.update({ total_price: totalPrice }, { transaction });

        // 7. Return the complete duplicated order
        return Order.findByPk(newOrder.id, {
            include: [OrderDetails],
            transaction,
        });
        });
    }

    private async generateReceiptNumber(): Promise<number> {
        const number = Math.floor(Math.random() * (999999 - 100000 + 1)) + 100000;
        const existingOrder = await Order.findOne({ 
        where: { receipt_number: number.toString() } 
        });

        if (existingOrder) {
        return this.generateReceiptNumber();
        }

        return number;
    }
}
