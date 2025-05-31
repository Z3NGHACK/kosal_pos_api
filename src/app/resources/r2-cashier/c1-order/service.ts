// =========================================================================>> Core Library
import { BadRequestException, Injectable } from '@nestjs/common';

// =========================================================================>> Third Party Library
import { Sequelize, Transaction, Op } from 'sequelize';

// =========================================================================>> Custom Library
import { NotificationsGateway } from '@app/utils/notification-getway/notifications.gateway';
import Notifications from '@app/models/notification/notification.model';
import User from '@app/models/user/user.model';
import { TelegramService } from 'src/app/services/telegram.service';
import sequelizeConfig from 'src/config/sequelize.config';
import OrderDetails from 'src/app/models/order/detail.model';
import Order from 'src/app/models/order/order.model';
import Product from 'src/app/models/product/product.model';
import ProductType from 'src/app/models/product/type.model';
import { CreateOrderDto } from './dto';
import SubTypeProduct from '@app/models/product/sub_type.model';

// ======================================= >> Code Starts Here << ========================== //
@Injectable()
export class OrderService {

    constructor(private telegramService: TelegramService,
        private readonly notificationsGateway: NotificationsGateway,
    ) { };
    async getProducts(search?: string): Promise<{ data: { id: number, name: string, products: Product[] }[] }> {
        const productWhereClause = {};
        
        // If search term is provided, add filtering conditions for product name and code
        if (search) {
            productWhereClause[Op.or] = [
                { name: { [Op.iLike]: `%${search}%` } },  // Case-insensitive search for name
                { code: { [Op.iLike]: `%${search}%` } }   // Case-insensitive search for code
            ];
        }

        const data = await ProductType.findAll({
            attributes: ['id', 'name'],
            include: [
                {
                    model: Product,
                    attributes: ['id', 'type_id', 'name', 'image', 'unit_price', 'code', 'barcode', 'total_item'],
                    where: productWhereClause,  // Apply the search filter here
                    include: [
                        {
                            model: ProductType,
                            attributes: ['name'],
                        },
                    ],
                    required: false,  // This makes it a LEFT JOIN so product types without matching products are still returned
                },
            ],
            order: [['name', 'ASC']],
        });

        const dataFormat: { id: number, name: string, products: Product[] }[] = data.map(type => ({
            id: type.id,
            name: type.name,
            products: type.products || []
        }));

        return { data: dataFormat };
    }

    // async getProducts(search?: string): Promise<{ data: { id: number, name: string, products: Product[] }[] }> {
    //     let searchCondition = {};
    //     if (search && search.trim() !== '') {
    //         searchCondition = {
    //             [Op.or]: [
    //                 { name: { [Op.like]: `%${search.trim()}%` } },
    //                 { code: { [Op.like]: `%${search.trim()}%` } }
    //             ]
    //         };
    //     }
        
    //     const data = await ProductType.findAll({
    //         attributes: ['id', 'name'],
    //         include: [
    //             {
    //                 model: Product,
    //                 attributes: ['id', 'type_id', 'name', 'image', 'unit_price', 'code', 'barcode', 'total_item'],
    //                 where: searchCondition,
    //                 include: [
    //                     {
    //                         model: ProductType,
    //                         attributes: ['name'],
    //                     },
    //                     {
    //                         model: Order,
    //                         attributes: ['id', 'receipt_number', 'total_price', 'ordered_at', 'status'],
    //                         include: [
    //                             {
    //                                 model: User,
    //                                 as: 'customer',
    //                                 attributes: ['id', 'name', 'phone', 'email', 'address', 'store_name'],
    //                             },
    //                             {
    //                                 model: User,
    //                                 as: 'driver',
    //                                 attributes: ['id', 'name', 'phone', 'email'],
    //                             }
    //                         ]
    //                     }
    //                 ],
    //             },
    //         ],
    //         order: [['name', 'ASC']],
    //     });

    //     const dataFormat: { id: number, name: string, products: Product[] }[] = data.map(type => ({
    //         id: type.id,
    //         name: type.name,
    //         products: type.products ? type.products.map(product => {
    //             // Extract relevant order info with customer and driver data if available
    //             const orderInfo = product.orders ? product.orders.map(order => ({
    //                 id: order.id,
    //                 receipt_number: order.receipt_number,
    //                 total_price: order.total_price,
    //                 ordered_at: order.ordered_at,
    //                 status: order.status,
    //                 customer: order.customer ? {
    //                     id: order.customer.id,
    //                     name: order.customer.name,
    //                     phone: order.customer.phone,
    //                     email: order.customer.email,
    //                     address: order.customer.address,
    //                     store_name: order.customer.store_name
    //                 } : null,
    //                 driver: order.driver ? {
    //                     id: order.driver.id,
    //                     name: order.driver.name,
    //                     phone: order.driver.phone,
    //                     email: order.driver.email
    //                 } : null
    //             })) : [];

    //             return {
    //                 ...product.toJSON(),
    //                 orders: orderInfo
    //             };
    //         }) : []
    //     }));

    //     return { data: dataFormat };
    // }


    // Method for creating an order
    
    async makeOrder(cashierId: number, body: CreateOrderDto): Promise<{ data: Order, message: string }> {
        const sequelize = new Sequelize(sequelizeConfig);
        let transaction: Transaction;

        try {
            transaction = await sequelize.transaction();

            // Create an order with all required fields
            const order = await Order.create({
                cashier_id: cashierId,
                platform: body.platform,
                total_price: 0,
                receipt_number: await this._generateReceiptNumber(),
                ordered_at: null,
                order_methods: body.order_methods || 'dine_in',
                delivery_methods: body.delivery_methods || 'pickup',
                payment_methods: body.payment_methods || 'cash'
            }, { transaction });

            // Parse cart items (now contains selling_price)
            const cartItems = JSON.parse(body.cart);
            let totalPrice = 0;

            // Process each cart item
            for (const item of cartItems) {
                const product = await Product.findByPk(item.product_id, { transaction });

                if (!product) {
                    throw new BadRequestException(`Product with ID ${item.product_id} not found.`);
                }

                const orderQty = Number(item.quantity);

                // Check stock availability
                if (product.total_item === null || product.total_item === undefined) {
                    throw new BadRequestException(`Product ${product.name} has no stock information.`);
                }
                if (product.total_item < orderQty) {
                    throw new BadRequestException(`Product ${product.name} is out of stock or insufficient quantity.`);
                }

                // Update product stock (total_item)
                await Product.update(
                    { total_item: product.total_item - orderQty },
                    { where: { id: product.id }, transaction }
                );

                // Save to OrderDetails with both unit_price and selling_price
                await OrderDetails.create({
                    order_id: order.id,
                    product_id: product.id,
                    qty: orderQty,
                    unit_price: product.unit_price ?? 0,
                    selling_price: Number(item.selling_price),
                    price_difference: Number(item.selling_price) - (product.unit_price ?? 0)
                }, { transaction });

                // Calculate total using selling_price
                totalPrice += orderQty * Number(item.selling_price);
            }

            // Update Order with final total price and ordered_at
            await Order.update({
                total_price: totalPrice,
                ordered_at: new Date(),
            }, {
                where: { id: order.id },
                transaction,
            });

            // Create notification
            await Notifications.create({
                order_id: order.id,
                user_id: cashierId,
                read: false,
            }, { transaction });

            // Get order details for response, including subType product name
            const data: Order = await Order.findByPk(order.id, {
                attributes: ['id', 'receipt_number', 'total_price', 'platform', 'ordered_at'],
                include: [
                    {
                        model: OrderDetails,
                        as: 'details',
                        attributes: ['id', 'unit_price', 'selling_price', 'qty', 'price_difference'],
                        include: [
                            {
                                model: Product,
                                attributes: ['id', 'name', 'code', 'image'],
                                include: [
                                    {
                                        model: ProductType,
                                        attributes: ['name'],
                                    },
                                    {
                                        model: SubTypeProduct,
                                        as: 'subType',  // make sure alias matches model association
                                        attributes: ['name'],
                                    }
                                ]
                            },
                        ],
                    },
                    {
                        model: User,
                        as: 'cashier',
                        attributes: ['id', 'avatar', 'name'],
                    },
                    {
                        model: User,
                        as: 'customer',
                        attributes: ['id', 'avatar', 'name'],
                    },
                    {
                        model: User,
                        as: 'driver',
                        attributes: ['id', 'avatar', 'name'],
                    },
                ],
                transaction,
            });

            // Commit transaction before sending messages
            await transaction.commit();

            // Prepare Telegram message with product names and quantities
            const currentDateTime = await this.getCurrentDateTimeInCambodia();
            let htmlMessage = `<b>Order successful!</b>\n`;
            htmlMessage += `- លេខវិក័យបត្រ: ${data.receipt_number}\n`;
            htmlMessage += `- តម្លៃសរុប: ${this.formatPrice(data.total_price)} ៛\n`;
            // htmlMessage += `- Cashier: ${data.cashier?.name || ''}\n`;
            // htmlMessage += `- Platform: ${body.platform || ''}\n`;
            htmlMessage += `- ថ្ងៃ: ${currentDateTime}\n`;
            htmlMessage += `- ផលិតផល:\n`;

            // Loop through products in order details
            if (data.details && data.details.length > 0) {
                for (const detail of data.details) {
                    const product = detail.product;
                    const subTypeName = product?.subType?.name || 'No SubType';
                    htmlMessage += `  • ${product?.name} (${subTypeName}) x ${detail.qty}\n`;
                }
            }

            await this.telegramService.sendHTMLMessage(htmlMessage);

            // Send notifications
            // const notifications = await Notifications.findAll({
            //     attributes: ['id', 'read'],
            //     include: [
            //         {
            //             model: Order,
            //             attributes: ['id', 'receipt_number', 'total_price', 'ordered_at'],
            //         },
            //         {
            //             model: User,
            //             as: 'cashier',
            //             attributes: ['id', 'avatar', 'name'],
            //         },
            //         {
            //             model: User,
            //             as: 'customer',
            //             attributes: ['id', 'avatar', 'name'],
            //         },
            //         {
            //             model: User,
            //             as: 'driver',
            //             attributes: ['id', 'avatar', 'name'],
            //         },
            //     ],
            //     order: [['id', 'DESC']],
            // });

            // Map notifications with correct user alias (example uses cashier)
            // const dataNotifications = notifications.map(notification => ({
            //     id: notification.id,
            //     receipt_number: notification.order?.receipt_number,
            //     total_price: notification.order?.total_price,
            //     ordered_at: notification.order?.ordered_at,
            //     cashier: {
            //         id: notification.user?.id,
            //         name: notification.user?.name,
            //         avatar: notification.user?.avatar,
            //     },
            //     read: notification.read,
            // }));

            // this.notificationsGateway.sendOrderNotification({ data: dataNotifications });

            return { data, message: 'The order has created successfully.' };

        } catch (error) {
            if (transaction) {
                await transaction.rollback();
            }
            console.error('Error during order creation:', error);
            throw new BadRequestException('Something went wrong! Please try again later.', 'Error during order creation.');
        } finally {
            await sequelize.close();
        }
    }


    private formatPrice(price: number): string {
        return new Intl.NumberFormat('en-US', {
            style: 'decimal',
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        }).format(price);
    }

    private async getCurrentDateTimeInCambodia(): Promise<string> {
        const now = new Date();

        // Options for Cambodia time zone with 12-hour format
        const options: Intl.DateTimeFormatOptions = {
            timeZone: 'Asia/Phnom_Penh',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true, // Use 12-hour format with AM/PM
        };

        const formatter = new Intl.DateTimeFormat('en-GB', options);
        const parts = formatter.formatToParts(now);

        // Extract date and time components
        const day = parts.find(p => p.type === 'day')?.value;
        const month = parts.find(p => p.type === 'month')?.value;
        const year = parts.find(p => p.type === 'year')?.value;
        const hour = parts.find(p => p.type === 'hour')?.value;
        const minute = parts.find(p => p.type === 'minute')?.value;
        const dayPeriod = parts.find(p => p.type === 'dayPeriod')?.value; // AM/PM

        // Short date format: dd/mm/yyyy hh:mm AM/PM
        return `${day}/${month}/${year} ${hour}:${minute} ${dayPeriod}`;
    }

    // Private method to generate a unique receipt number
    private async _generateReceiptNumber(): Promise<string> {

        const number = Math.floor(Math.random() * 9000000) + 1000000;

        return await Order.findOne({
            where: {
                receipt_number: number+'',
            },
        }).then((order) => {

            if (order) {
                return this._generateReceiptNumber() + '';
            }

            return number + '';
        });
    }
}
