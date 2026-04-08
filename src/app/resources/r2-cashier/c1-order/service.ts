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
import { CartItem, CreateOrderDto } from './DTO';
import SubTypeProduct from '@app/models/product/sub_type.model';
import LoanPayment from '@app/models/loan/loan.payment.model';
import Customer from '@app/models/user/customer.model';
import { FileService } from '@app/services/file.service';
import Stock from '@app/models/product/stock.model';
import { LoanItem } from '@app/models/loan/loan.item.model';

// ======================================= >> Code Starts Here << ========================== //
@Injectable()
export class OrderService {

    constructor(private telegramService: TelegramService,
        private readonly fileService : FileService,
        private readonly notificationsGateway: NotificationsGateway,
    ) { };
    
    async getUser(user_id: number){
        const user = await User.findByPk(user_id)
        return user;
    }

    async getProducts(
        search?: string, 
        userRole: string = 'Admin',
        userShopId?: number
    ): Promise<any> {

        const productWhereClause: any = {};
        
        if (search) {
            productWhereClause[Op.or] = [
                { name: { [Op.iLike]: `%${search}%` } },
                { code: { [Op.iLike]: `%${search}%` } }
            ];
        }

        // 1. Fetch the Global Product Catalog with RICH DATA
        const productTypes = await ProductType.findAll({
            attributes: ['id', 'name'],
            include: [
                {
                    model: Product,
                    as: 'products', // <--- 1. EXPLICIT ALIAS (Important!)
                    attributes: [
                        'id', 
                        'type_id', 
                        'name', 
                        'image', 
                        'unit_price', 
                        'code', 
                        'barcode', 
                        'total_item',
                        
                        // --- RICH METRICS ---
                        // NOTE: Changed "Product"."id" to "products"."id"
                        
                        // Total Quantity Sold
                        [
                            Sequelize.literal(`
                                (SELECT COALESCE(SUM(od.qty), 0)
                                FROM order_details od 
                                WHERE od.product_id = "products"."id")
                            `),
                            'total_qty_sold'
                        ],
                        // Total Revenue
                        [
                            Sequelize.literal(`
                                (SELECT COALESCE(SUM(od.qty * od.selling_price), 0)
                                FROM order_details od 
                                WHERE od.product_id = "products"."id")
                            `),
                            'total_revenue'
                        ],
                        // Last Restock Price
                        [
                            Sequelize.literal(`
                                (SELECT s.unit_price
                                FROM stock s
                                WHERE s.product_id = "products"."id" 
                                AND s.operation_type = 'IN'
                                ORDER BY s.operation_date DESC, s.id DESC
                                LIMIT 1)
                            `),
                            'last_restock_price'
                        ],
                        // Current Stock Value
                        [
                            Sequelize.literal(`
                                "products"."total_item" * 
                                COALESCE(
                                    (SELECT s.unit_price
                                    FROM stock s
                                    WHERE s.product_id = "products"."id" 
                                    AND s.operation_type = 'IN'
                                    ORDER BY s.operation_date DESC, s.id DESC
                                    LIMIT 1),
                                    0
                                )
                            `),
                            'current_stock_value'
                        ],
                        // Estimated Profit
                        [
                            Sequelize.literal(`
                                (
                                (SELECT COALESCE(SUM(od.qty * od.selling_price), 0)
                                FROM order_details od
                                WHERE od.product_id = "products"."id")
                                -
                                (
                                    (SELECT COALESCE(SUM(od.qty), 0)
                                    FROM order_details od
                                    WHERE od.product_id = "products"."id")
                                    *
                                    (SELECT COALESCE(SUM(s.quantity * s.unit_price) / NULLIF(SUM(s.quantity), 0), 0)
                                    FROM stock s
                                    WHERE s.product_id = "products"."id" AND s.operation_type = 'IN')
                                )
                                )
                            `),
                            'estimated_profit'
                        ]
                    ],
                    where: productWhereClause,
                    required: false, 
                },
            ],
            order: [['name', 'ASC']],
        });

        // 2. Prepare Logic for Shop-Specific Stock (Only for Cashiers)
        let shopStockMap: Record<number, number> = {};

        if (userRole === 'Cashier' && userShopId) {
            // 3. Safety Check: Ensure products exist before mapping
            const allProductIds = productTypes
                .flatMap(pt => pt.products || []) // <--- Added || [] safety
                .map(p => p.id);

            if (allProductIds.length > 0) {
                const stocks = await Stock.findAll({
                    attributes: [
                        'product_id',
                        [Sequelize.fn('SUM', Sequelize.literal(`
                            CASE 
                                WHEN operation_type = 'IN' AND status = true THEN quantity 
                                WHEN operation_type IN ('OUT', 'ADJUSTMENT', 'TRANSFER') AND status = true THEN -quantity 
                                ELSE 0 
                            END
                        `)), 'qty']
                    ],
                    where: {
                        product_id: { [Op.in]: allProductIds },
                        shop_id: userShopId
                    },
                    group: ['product_id'],
                    raw: true
                });

                stocks.forEach((stock: any) => {
                    shopStockMap[stock.product_id] = Number(stock.qty) || 0;
                });
            }
        }

        // 4. Format Data
        const dataFormat = productTypes.map(type => {
            const products = (type.products || []).map((product: any) => {
                // Use .get({ plain: true }) to access the literal values
                const productData = product.get({ plain: true });

                if (userRole === 'Cashier' && userShopId) {
                    // OVERRIDE: Use the specific shop quantity
                    productData.total_item = shopStockMap[product.id] || 0;
                    
                    // Recalculate stock value for this specific shop
                    if (productData.last_restock_price) {
                        productData.current_stock_value = productData.total_item * productData.last_restock_price;
                    }
                } 

                return productData;
            });

            return {
                id: type.id,
                name: type.name,
                products: products
            };
        });

        return { data: dataFormat };
    }


    // Method for creating an order
    
    // =============================================
    // UPDATED ORDER METHOD (with Customer support)
    // =============================================

    async makeOrder(cashierId: number, body: any): Promise<{ data: Order, message: string }> {
        const sequelize = new Sequelize(sequelizeConfig);
        let transaction: Transaction;

        try {
            transaction = await sequelize.transaction();

            let faceImagePath: string | null = null;

            // ────────────────────────────────────────────────────────────────
            // Handle face image upload
            // ────────────────────────────────────────────────────────────────
            if (body.loan_customer_face_image) {
                try {
                    const base64ToSend = body.loan_customer_face_image.trim();
                    const cleaned = base64ToSend.replace(/\s+/g, '');
                    const result = await this.fileService.uploadBase64Image('customers', cleaned);

                    if (result.error) {
                        throw new BadRequestException(result.error);
                    }
                    faceImagePath = result.file?.uri || null;
                } catch (uploadError) {
                    console.error('Face image upload failed:', uploadError);
                    throw new BadRequestException('Failed to upload customer face image');
                }
            }

            // ────────────────────────────────────────────────────────────────
            // Cart, Customer, and Order Logic
            // ────────────────────────────────────────────────────────────────
            const cartItems: CartItem[] = JSON.parse(body.cart);
            const hasLoanItems = cartItems.some(item => item.payment_status === 'LOAN');

            let loanCustomerId: number | undefined;

            if (hasLoanItems) {
                if (body.loan_customer_id) {
                    const existingCustomer = await Customer.findByPk(body.loan_customer_id, { transaction });
                    if (!existingCustomer) throw new BadRequestException('Customer not found');
                    loanCustomerId = body.loan_customer_id;
                } else if (body.loan_customer_phone) {
                    let customer = await Customer.findOne({
                        where: { phone: body.loan_customer_phone },
                        transaction
                    });
                    if (customer) {
                        loanCustomerId = customer.id;
                    } else {
                        if (!body.loan_customer_name) {
                            throw new BadRequestException('Customer name is required for new customers');
                        }
                        customer = await Customer.create({
                            name: body.loan_customer_name,
                            phone: body.loan_customer_phone,
                            email: body.loan_customer_email || null,
                            id_number: body.loan_customer_id_number || null,
                            driving_license: body.loan_customer_driving_license || null,
                            face_image: faceImagePath,
                            address: body.loan_customer_address || null,
                            notes: body.loan_customer_notes || null
                        }, { transaction });
                        loanCustomerId = customer.id;
                    }
                } else {
                    throw new BadRequestException('Customer phone or ID is required for loan items');
                }
            }

            const cashier = await User.findByPk(cashierId, {
                attributes: ['id', 'shop_id'],
                transaction
            });

            if (!cashier) {
                throw new BadRequestException('Cashier not found');
            }

            if (!cashier.shop_id) {
                throw new BadRequestException('Cashier is not assigned to any shop');
            }

            const order = await Order.create({
                shop_id: cashier.shop_id,
                cashier_id: cashierId,
                platform: body.platform,
                total_price: 0,
                receipt_number: await this._generateReceiptNumber(),
                ordered_at: new Date(),
                order_methods: body.order_methods || 'dine_in',
                delivery_methods: body.delivery_methods || 'pickup',
                payment_methods: body.payment_methods || 'cash',
                has_loan_items: hasLoanItems,
                loan_customer_id: loanCustomerId,
                loan_customer_name: body.loan_customer_name,
                loan_customer_phone: body.loan_customer_phone
            }, { transaction });

            let totalPrice = 0;

            // ────────────────────────────────────────────────────────────────
            // Process Cart Items
            // ────────────────────────────────────────────────────────────────
            for (const item of cartItems) {
                const product = await Product.findByPk(item.product_id, { transaction });
                if (!product) throw new BadRequestException(`Product with ID ${item.product_id} not found.`);

                const orderQty = Number(item.quantity);

                if (product.total_item === null || product.total_item === undefined) {
                    throw new BadRequestException(`Product ${product.name} has no stock information.`);
                }
                if (product.total_item < orderQty) {
                    throw new BadRequestException(`Product ${product.name} is out of stock.`);
                }

                await Product.update(
                    { total_item: product.total_item - orderQty },
                    { where: { id: product.id }, transaction }
                );

                const itemTotalPrice = orderQty * Number(item.selling_price);
                
                const orderDetailData: any = {
                    order_id: order.id,
                    product_id: product.id,
                    qty: orderQty,
                    unit_price: product.unit_price ?? 0,
                    selling_price: Number(item.selling_price),
                    price_difference: Number(item.selling_price) - (product.unit_price ?? 0),
                    payment_status: item.payment_status
                };

                let loanItemId: number | undefined;

                if (item.payment_status === 'LOAN') {
                    const initialPayment = Number(item.initial_payment || 0);
                    const commissionRate = Number(item.commission_rate || 10); 

                    orderDetailData.initial_payment   = initialPayment;
                    orderDetailData.commission_rate   = commissionRate;
                    orderDetailData.total_paid        = initialPayment;
                    orderDetailData.remaining_balance = itemTotalPrice - initialPayment;

                    // ⏱️ CONFIGURATION: Timer Settings
                    // TEST: 2 minutes (2 * 60 * 1000)
                    // PROD: 28 days (28 * 24 * 60 * 60 * 1000)
                    const REMINDER_INTERVAL_MS = 2 * 60 * 1000; 
                    const nextReminderDate = new Date(Date.now() + REMINDER_INTERVAL_MS);

                    // Create LoanItem with initial reminder date
                    const loanItem = await LoanItem.create({
                        order_detail_id: null,
                        customer_id:     loanCustomerId!,
                        total_amount:    itemTotalPrice,
                        initial_payment: initialPayment,
                        remaining_amount: itemTotalPrice - initialPayment,
                        commission_rate: commissionRate,
                        total_with_commission: 0, 
                        status: 'ACTIVE',
                        next_reminder_date: nextReminderDate // <--- SET TIMER HERE
                    }, { transaction });

                    loanItemId = loanItem.id;

                    const orderDetail = await OrderDetails.create(orderDetailData, { transaction });

                    // Link LoanItem -> OrderDetails
                    await loanItem.update({ order_detail_id: orderDetail.id }, { transaction });

                    // Create Initial Payment Record
                    if (initialPayment > 0) {
                        await LoanPayment.create({
                            order_detail_id: orderDetail.id,
                            loan_item_id:    loanItem.id,
                            amount:          initialPayment,
                            payment_date:    new Date(),
                            payment_method:  body.payment_methods || 'cash',
                            notes:           'Initial payment',
                            recorded_by:     cashierId
                        }, { transaction });
                    }
                } else {
                    await OrderDetails.create(orderDetailData, { transaction });
                }
                totalPrice += itemTotalPrice;
            }

            await Order.update({ total_price: totalPrice }, { where: { id: order.id }, transaction });

            // Fetch full data
            const data: Order = await Order.findByPk(order.id, {
                attributes: ['id', 'receipt_number', 'total_price', 'platform', 'ordered_at', 'has_loan_items'],
                include: [
                    {
                        model: OrderDetails,
                        as: 'details',
                        attributes: ['id', 'unit_price', 'selling_price', 'qty', 'price_difference', 'payment_status', 'initial_payment', 'total_paid', 'remaining_balance', 'commission_rate'],
                        include: [
                            {
                                model: Product,
                                attributes: ['id', 'name', 'code', 'image'],
                                include: [
                                    { model: ProductType, attributes: ['name'] },
                                    { model: SubTypeProduct, as: 'subType', attributes: ['name'] }
                                ]
                            }
                        ],
                    },
                    {
                        model: User,
                        as: 'cashier',
                        attributes: ['id', 'avatar', 'name'],
                    },
                    {
                        model: Customer,
                        as: 'loanCustomer',
                        attributes: ['id', 'name', 'phone', 'id_number']
                    }
                ],
                transaction,
            });

            await transaction.commit();

            // ────────────────────────────────────────────────────────────────
            // Telegram Notification (Background - don't await)
            // ────────────────────────────────────────────────────────────────
            // Wrap in setTimeout to ensure it doesn't block the response
            setTimeout(() => {
                this.sendTelegramNotification(data).catch(err => {
                    // Just log, don't throw - order is already successful
                    console.error('Background Telegram notification failed:', err.message);
                    // Optional: Log to a file or monitoring system
                });
            }, 0);

            return { data, message: 'The order has been created successfully.' }

        } catch (error) {
            if (transaction) await transaction.rollback();
            console.error('Error during order creation:', error);
            throw new BadRequestException(error.message || 'Something went wrong! Please try again later.');
        } finally {
            if (sequelize) await sequelize.close();
        }
    }

    // Helper method (keep this in your service)
    private async sendTelegramNotification(data: Order) {
        try {
            const formatMoney = (amount: number) => new Intl.NumberFormat('en-US').format(amount);
            const currentDateTime = new Date().toLocaleString('en-US', { timeZone: 'Asia/Phnom_Penh', dateStyle: 'medium', timeStyle: 'short' });

            let htmlMessage = `<b>🔔 NEW ORDER RECEIVED</b>\n`;
            htmlMessage += `━━━━━━━━━━━━━━━━━━\n`;
            htmlMessage += `<b>🧾 Receipt #:</b> ${data.receipt_number}\n`;
            htmlMessage += `<b>📅 Date:</b> ${currentDateTime}\n`;
            htmlMessage += `<b>👤 Cashier:</b> ${data.cashier?.name || 'Unknown'}\n`;

            if (data.has_loan_items && data.loanCustomer) {
                htmlMessage += `\n<b>🏦 LOAN CUSTOMER</b>\n`;
                htmlMessage += `<b>Name:</b> ${data.loanCustomer.name}\n`;
                htmlMessage += `<b>Phone:</b> ${data.loanCustomer.phone}\n`;
                if (data.loanCustomer.id_number) htmlMessage += `<b>ID:</b> ${data.loanCustomer.id_number}\n`;
            }

            htmlMessage += `\n<b>📦 ORDER ITEMS</b>\n`;
            htmlMessage += `━━━━━━━━━━━━━━━━━━\n`;

            if (data.details && data.details.length > 0) {
                data.details.forEach((detail, index) => {
                    const product = detail.product;
                    const subType = product?.subType?.name || 'General';
                    const lineTotal = Number(detail.selling_price) * Number(detail.qty);
                    
                    htmlMessage += `<b>${index + 1}. ${product?.name || 'Unknown'}</b> <i>(${subType})</i>\n`;
                    htmlMessage += `   Qty: ${detail.qty} × ${formatMoney(detail.selling_price)} = <b>${formatMoney(lineTotal)}</b>\n`;

                    if (detail.payment_status === 'LOAN') {
                        htmlMessage += `   <i>Status: ⏳ LOAN</i>\n`;
                        htmlMessage += `   <i>• Init Paid: ${formatMoney(detail.initial_payment || 0)}</i>\n`;
                        htmlMessage += `   <i>• Remaining: ${formatMoney(detail.remaining_balance || 0)}</i>\n`;
                    } else {
                        htmlMessage += `   <i>Status: ✅ PAID</i>\n`;
                    }
                    htmlMessage += `\n`;
                });
            }

            htmlMessage += `━━━━━━━━━━━━━━━━━━\n`;
            htmlMessage += `<b>💰 TOTAL PRICE: $${formatMoney(data.total_price)}</b>\n`;
            
            await this.telegramService.sendHTMLMessage(htmlMessage);
        } catch (telegramError) {
            console.error('Failed to send Telegram notification:', telegramError);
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
