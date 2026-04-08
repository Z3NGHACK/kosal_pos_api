// ===========================================================================>> Core Library
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';

// ===========================================================================>> Third party Library
import { Op, Sequelize, Transaction } from 'sequelize';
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
import SubTypeProduct from '@app/models/product/sub_type.model';
import LoanPayment from '@app/models/loan/loan.payment.model';
import { AddLoanPaymentDto } from '../c1-order/DTO';
import sequelizeConfig from '@config/sequelize.config';
import { TelegramService } from '@app/services/telegram.service';
import Customer from '@app/models/user/customer.model';
import { LoanItem } from '@app/models/loan/loan.item.model';

@Injectable()
export class SaleService {

    constructor(private telegramService: TelegramService,
    ) { };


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
        orderMethod?: string | number,
        deliveryMethod?: string | number,
        paymentMethod?: string | number,
        orderStatus?: string | number,
        sortBy?: 'ordered_at' | 'total_price' | 'has_loan_items',
        sortOrder: 'ASC' | 'DESC' = 'DESC'
    ) {
        try {
            const offset = (page - 1) * page_size;

            // Helper: Convert input to Cambodia local time (UTC+7)
            const toCambodiaDate = (dateInput: string | Date, isEndOfDay = false): Date => {
                const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
                const utcOffsetMs = 7 * 60 * 60 * 1000;
                const localDate = new Date(date.getTime() + utcOffsetMs);
                if (isEndOfDay) {
                    localDate.setHours(23, 59, 59, 999);
                } else {
                    localDate.setHours(0, 0, 0, 0);
                }
                return localDate;
            };

            const start = startDate ? toCambodiaDate(startDate) : null;
            const end   = endDate   ? toCambodiaDate(endDate, true) : null;

            const where: any = {
                [Op.and]: [
                    key
                        ? Sequelize.where(
                            Sequelize.literal(`CAST("receipt_number" AS TEXT)`),
                            { [Op.like]: `%${key}%` }
                        )
                        : null,

                    platform != null ? { platform } : null,

                    start && end
                        ? { ordered_at: { [Op.between]: [start, end] } }
                        : null,

                    orderMethod != null
                        ? { order_methods: String(orderMethod) }
                        : null,

                    deliveryMethod != null
                        ? { delivery_methods: String(deliveryMethod) }
                        : null,

                    paymentMethod != null
                        ? { payment_methods: String(paymentMethod) }
                        : null,

                    orderStatus != null
                        ? { status: orderStatus }
                        : null,

                    // Optional: you can add loan-specific filter later, e.g.
                    // hasLoanOnly?: boolean  →  { has_loan_items: true }
                ].filter(Boolean),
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
                        'rating',
                        // ── Loan related ────────────────
                        'has_loan_items',
                        'loan_customer_id',
                        'loan_customer_name',
                        'loan_customer_phone',
                    ],
                    include: [
                        {
                            model: OrderDetails,
                            attributes: [
                                'id',
                                'unit_price',
                                'selling_price',
                                'qty',
                                'payment_status',
                                'initial_payment',
                                'total_paid',
                                'remaining_balance',
                                'fully_paid_at',
                                // you can add 'commission_rate' if frontend needs it
                            ],
                            include: [
                                {
                                    model: Product,
                                    attributes: ['id', 'name', 'code', 'image', 'discount'],
                                    include: [
                                        { model: ProductType, attributes: ['name'] },
                                    ],
                                },
                            ],
                        },
                        { model: User, as: 'cashier',   attributes: ['id', 'avatar', 'name'], paranoid: false },
                        { model: User, as: 'customer',  attributes: ['id', 'avatar', 'name', 'phone', 'address'], paranoid: false },
                        { model: User, as: 'driver',    attributes: ['id', 'avatar', 'name', 'phone'], paranoid: false },
                        // Optional: if you want to show linked Customer model data
                        // { model: Customer, as: 'loanCustomer', attributes: ['id', 'name', 'phone', 'id_number'] },
                    ],
                    where,
                    order: sortBy ? [[sortBy, sortOrder]] : [['created_at', 'DESC']],
                    limit: page_size,
                    offset,
                }),

                Order.count({ where }),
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

            // Format data + add loan summary per order
            const formattedData = data.map(order => {
                const json = order.toJSON();

                // Relative time formatting (keep your original logic)
                if (json.ordered_at) {
                    (json as any).ordered_at_relative = formatDistanceToNow(
                        new Date(json.ordered_at),
                        { addSuffix: true }
                    );
                }
                if (json.customer_accept_at) {
                    (json as any).customer_accept_at_relative = formatDistanceToNow(
                        new Date(json.customer_accept_at),
                        { addSuffix: true }
                    );
                }
                if (json.deliverer_accept_at) {
                    (json as any).deliverer_accept_at_relative = formatDistanceToNow(
                        new Date(json.deliverer_accept_at),
                        { addSuffix: true }
                    );
                }

                // ── Add loan summary (similar to getLoanHistory style) ───────
                if (json.has_loan_items && json.details?.length) {
                    const loanItems = json.details.filter(d => 
                        d.payment_status === 'LOAN' || d.remaining_balance > 0 || d.fully_paid_at
                    );

                    const loanSummary = {
                        has_loan: true,
                        loan_items_count: loanItems.length,
                        total_loan_value: loanItems.reduce((sum, d) => 
                            sum + Number(d.selling_price || 0) * Number(d.qty || 0), 0),
                        total_remaining: loanItems.reduce((sum, d) => 
                            sum + Number(d.remaining_balance || 0), 0),
                        total_paid_for_loans: loanItems.reduce((sum, d) => 
                            sum + Number(d.total_paid || 0), 0),
                        fully_paid_count: loanItems.filter(d => d.fully_paid_at != null).length,
                        // Optional: last payment date across all loan items
                        latest_fully_paid_at: loanItems
                            .filter(d => d.fully_paid_at)
                            .sort((a,b) => (b.fully_paid_at?.getTime() ?? 0) - (a.fully_paid_at?.getTime() ?? 0))[0]
                            ?.fully_paid_at ?? null,
                    };

                    (json as any).loan_summary = loanSummary;
                } else {
                    (json as any).loan_summary = { has_loan: false };
                }

                return json;
            });

            const totalPages = Math.ceil(totalCount / page_size);

            return {
                status: 'success',
                data: formattedData,
                counts: {
                    new: newCount,
                    completed: completedCount,
                    in_progress: inProgressCount,
                    canceled: canceledCount
                },
                pagination: {
                    page,
                    limit: page_size,
                    totalPage: totalPages,
                    total: totalCount,
                }
            };
        } catch (error) {
            throw new BadRequestException(error instanceof Error ? error.message : 'Unknown error');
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







    
    // 2. UPDATED view - Show order with loan details
    async view(id: number) {
        try {
            const data = await Order.findByPk(id, {
                include: [
                    {
                        model: OrderDetails,
                        as: 'details',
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
                                        as: 'subType',
                                        attributes: ['name'],
                                    }
                                ]
                            },
                            {
                                model: LoanPayment,
                                attributes: ['id', 'amount', 'payment_date', 'payment_method', 'notes'],
                                include: [
                                    {
                                        model: User,
                                        as: 'recorder',
                                        attributes: ['id', 'name']
                                    }
                                ],
                                order: [['payment_date', 'ASC']]
                            }
                        ],
                    },
                    {
                        model: User,
                        as: 'cashier',
                        attributes: ['id', 'avatar', 'name', 'phone'],
                    },
                    {
                        model: User,
                        as: 'customer',
                        attributes: ['id', 'avatar', 'name', 'phone'],
                    },
                    {
                        model: User,
                        as: 'driver',
                        attributes: ['id', 'avatar', 'name', 'phone'],
                    },
                    {
                    model: Customer,
                        as: 'loanCustomer',                  // must match your Order model's association alias
                        attributes: [
                            'id',
                            'name',
                            'phone',
                            'email',
                            'id_number',
                            'driving_license',
                            'face_image',
                            'address',
                            'notes',
                            'is_active',
                            'created_at',
                        ],
                    },
                ],
            });

            if (!data) {
                throw new BadRequestException('Order not found');
            }

            // ── Calculate useful loan summary ───────────────────────────────
            const loanDetails = data.details || [];

            const getTotalPrice = (detail: any) => Number(detail.selling_price) * Number(detail.qty);

            // Items that still have remaining balance
            const activeLoanItems = loanDetails
                .filter(d => Number(d.remaining_balance) > 0)
                .map(d => ({
                    order_detail_id: d.id,
                    product: d.product,
                    quantity: d.qty,
                    total_price: getTotalPrice(d),
                    initial_payment: d.initial_payment,
                    total_paid: d.total_paid,
                    remaining: d.remaining_balance,
                    status: d.payment_status,
                    fully_paid_at: d.fully_paid_at,
                    payments: d.loanPayments || []
                }));

            // Items that were loan but now fully paid
            const paidLoanItems = loanDetails
                .filter(d => {
                    const remaining = Number(d.remaining_balance);
                    if (remaining > 0) return false;

                    // Keep if it was ever a loan item
                    return d.payment_status === 'LOAN' || (d.loanPayments?.length ?? 0) > 0;
                })
                .map(d => ({
                    order_detail_id: d.id,
                    product: d.product,
                    quantity: d.qty,
                    total_price: getTotalPrice(d),
                    initial_payment: d.initial_payment,
                    total_paid: d.total_paid,
                    remaining: d.remaining_balance,
                    status: d.payment_status,
                    fully_paid_at: d.fully_paid_at,
                    payments: d.loanPayments || []
                }));

            const allLoanRelatedItems = [...activeLoanItems, ...paidLoanItems];

            // ── Final rich response ────────────────────────────────────────
            return {
                status: 'success',
                data: {
                    // Original order data (keep everything!)
                    ...data.toJSON(),

                    // ── Loan enhancement ───────────────────────────────
                    loan_info: {
                        has_loan_items: data.has_loan_items,
                        loan_customer: data.loanCustomer || {  // ← now full object!
                            name: data.loan_customer_name,
                            phone: data.loan_customer_phone,
                        },

                        // Grouped items
                        active_loan_items: activeLoanItems,
                        paid_loan_items: paidLoanItems,

                        // Summary numbers — very useful for frontend
                        summary: {
                            total_loan_related_items: allLoanRelatedItems.length,
                            active_loan_count: activeLoanItems.length,
                            fully_paid_loan_count: paidLoanItems.length,

                            total_loan_value: allLoanRelatedItems.reduce((sum, i) => sum + i.total_price, 0),
                            total_remaining: activeLoanItems.reduce((sum, i) => sum + Number(i.remaining), 0),
                            total_collected_from_loans: allLoanRelatedItems.reduce((sum, i) => sum + Number(i.total_paid || 0), 0),

                            // Optional — most recent payment
                            last_payment: allLoanRelatedItems
                                .flatMap(i => i.payments)
                                .sort((a, b) => new Date(b.payment_date).getTime() - new Date(a.payment_date).getTime())[0] || null
                        }
                    }
                }
            };
        } catch (error) {
            throw new BadRequestException(error.message);
        }
    }




    // 3. NEW: Add loan payment
    async addLoanPayment(userId: number, body: AddLoanPaymentDto) {
        const sequelize = new Sequelize(sequelizeConfig);
        let transaction: Transaction;

        try {
            transaction = await sequelize.transaction();

            // 1. Find the OrderDetail
            const orderDetail = await OrderDetails.findByPk(body.order_detail_id, {
                include: [
                    { 
                        model: Product, 
                        attributes: ['name'] 
                    },
                    { 
                        model: Order, 
                        attributes: ['receipt_number'],
                        include: [
                            {
                                model: Customer,
                                as: 'loanCustomer',
                                attributes: ['name', 'phone']
                            }
                        ]
                    }
                ],
                transaction
            });

            if (!orderDetail) {
                throw new BadRequestException('Order item not found');
            }

            if (orderDetail.payment_status !== 'LOAN') {
                throw new BadRequestException('This item is not a loan item');
            }

            // 2. Find the corresponding LoanItem
            const loanItem = await LoanItem.findOne({
                where: { order_detail_id: body.order_detail_id },
                transaction
            });

            if (!loanItem) {
                throw new BadRequestException('Loan record not found for this order item');
            }

            if (loanItem.status !== 'ACTIVE') {
                throw new BadRequestException('This loan is no longer active');
            }

            const currentRemaining = Number(loanItem.remaining_amount);
            const paymentAmount = Number(body.amount);

            if (paymentAmount <= 0) {
                throw new BadRequestException('Payment amount must be greater than zero');
            }

            if (paymentAmount > currentRemaining) {
                throw new BadRequestException(
                    `Payment exceeds remaining loan amount ($${currentRemaining})`
                );
            }

            // 3. Create payment with BOTH foreign keys
            await LoanPayment.create({
                order_detail_id: body.order_detail_id,
                loan_item_id: loanItem.id,
                amount: paymentAmount,
                payment_date: body.payment_date || new Date(),
                payment_method: body.payment_method || 'cash',
                notes: body.notes,
                recorded_by: userId
            }, { transaction });

            // ────────────────────────────────────────────────────────────────
            // ⏱️ TIMER CONFIGURATION
            // TEST: 2 minutes | PROD: 28 days (28 * 24 * 60 * 60 * 1000)
            // ────────────────────────────────────────────────────────────────
            const REMINDER_INTERVAL_MS = 2 * 60 * 1000; 

            // 4. Update LoanItem (primary source of truth)
            const newRemainingLoan = currentRemaining - paymentAmount;
            const loanUpdate: any = {
                remaining_amount: newRemainingLoan
            };

            if (newRemainingLoan <= 0) {
                // Loan is Fully Paid
                loanUpdate.status = 'COMPLETED';
                loanUpdate.completed_at = new Date();
                loanUpdate.remaining_amount = 0;
                // ⏱️ STOP ALERTS
                loanUpdate.next_reminder_date = null; 
            } else {
                // Loan is Still Active
                // ⏱️ RESET TIMER: Customer paid, so give them a fresh window
                loanUpdate.next_reminder_date = new Date(Date.now() + REMINDER_INTERVAL_MS);
            }

            await loanItem.update(loanUpdate, { transaction });

            // 5. Update OrderDetails (for quick view)
            const newTotalPaid = Number(orderDetail.total_paid || 0) + paymentAmount;
            const newRemainingOrder = Number(orderDetail.remaining_balance || 0) - paymentAmount;

            const orderDetailUpdate: any = {
                total_paid: newTotalPaid,
                remaining_balance: newRemainingOrder <= 0 ? 0 : newRemainingOrder
            };

            if (newRemainingOrder <= 0) {
                orderDetailUpdate.payment_status = 'PAID';
                orderDetailUpdate.remaining_balance = 0;
                orderDetailUpdate.fully_paid_at = new Date();
            }

            await OrderDetails.update(orderDetailUpdate, {
                where: { id: body.order_detail_id },
                transaction
            });

            // 6. Check if entire order is now paid
            const allDetails = await OrderDetails.findAll({
                where: { order_id: orderDetail.order_id },
                transaction
            });

            const allPaid = allDetails.every(d => d.payment_status === 'PAID');

            if (allPaid) {
                await Order.update(
                    { has_loan_items: false },
                    { where: { id: orderDetail.order_id }, transaction }
                );
            }

            await transaction.commit();

            // ────────────────────────────────────────────────────────────────
            // Telegram Notification
            // ────────────────────────────────────────────────────────────────
            try {
                const formatMoney = (amount: number) => new Intl.NumberFormat('en-US').format(amount);
                const currentDateTime = new Date().toLocaleString('en-US', { 
                    timeZone: 'Asia/Phnom_Penh', dateStyle: 'medium', timeStyle: 'short' 
                });

                const customer = orderDetail.order?.loanCustomer;
                const productName = orderDetail.product?.name || 'Product';
                const receiptNumber = orderDetail.order?.receipt_number || '';

                let htmlMessage = `<b>💰 LOAN PAYMENT RECEIVED</b>\n`;
                htmlMessage += `━━━━━━━━━━━━━━━━━━\n`;
                htmlMessage += `<b>🧾 Receipt:</b> ${receiptNumber}\n`;
                htmlMessage += `<b>📅 Date:</b> ${currentDateTime}\n`;

                if (customer) {
                    htmlMessage += `<b>👤 Customer:</b> ${customer.name}\n`;
                    htmlMessage += `<b>📞 Phone:</b> ${customer.phone}\n`;
                }

                htmlMessage += `\n<b>📦 Product:</b> ${productName}\n`;
                htmlMessage += `<b>💵 Amount Paid:</b> $${formatMoney(paymentAmount)}\n`;
                htmlMessage += `<b>⚠️ Remaining Balance:</b> $${formatMoney(newRemainingLoan)}\n`;

                if (newRemainingLoan <= 0) {
                    htmlMessage += `\n<b>✅ Status: LOAN COMPLETED</b>\n`;
                } else {
                    htmlMessage += `\n<i>Next reminder scheduled in 2 minutes (Test Mode).</i>\n`;
                }

                // Fire and forget
                this.telegramService.sendHTMLMessage(htmlMessage).catch(e => console.error('Telegram error', e));
            } catch (notifyError) {
                console.error('Failed to send payment notification', notifyError);
            }

            return {
                status: 'success',
                message: newRemainingLoan <= 0 ? 'Item fully paid!' : 'Payment recorded successfully',
                data: {
                    payment_amount: paymentAmount,
                    new_remaining: newRemainingLoan,
                    is_fully_paid: newRemainingLoan <= 0
                }
            };

        } catch (error) {
            if (transaction) await transaction.rollback();
            console.error('Error adding loan payment:', error);
            throw new BadRequestException(error.message || 'Failed to record payment');
        } finally {
            await sequelize.close();
        }
    }




    // 4. NEW: Get loan history (all orders with loans)
    async getLoanHistory(filters?: {
        status?: 'ACTIVE' | 'COMPLETED';
        from_date?: Date;
        to_date?: Date;
        customer_name?: string;
    }) {
        try {
            const orderWhere: any = { has_loan_items: true };
            
            if (filters?.customer_name) {
                orderWhere.loan_customer_name = {
                    [Op.like]: `%${filters.customer_name}%`
                };
            }

            if (filters?.from_date || filters?.to_date) {
                orderWhere.ordered_at = {};
                if (filters.from_date) {
                    orderWhere.ordered_at[Op.gte] = filters.from_date;
                }
                if (filters.to_date) {
                    orderWhere.ordered_at[Op.lte] = filters.to_date;
                }
            }

            const detailWhere: any = {};
            if (filters?.status === 'ACTIVE') {
                detailWhere.payment_status = 'LOAN';
            } else if (filters?.status === 'COMPLETED') {
                detailWhere.payment_status = 'PAID';
                detailWhere.fully_paid_at = { [Op.not]: null };
            }

            const orders = await Order.findAll({
                where: orderWhere,
                include: [
                    {
                        model: OrderDetails,
                        as: 'details',
                        where: detailWhere,
                        required: false,
                        include: [
                            {
                                model: Product,
                                attributes: ['id', 'name', 'code', 'image']
                            },
                            {
                                model: LoanPayment,
                                attributes: ['id', 'amount', 'payment_date'],
                                separate: true,
                                order: [['payment_date', 'DESC']],
                                limit: 1 // Get last payment only
                            }
                        ]
                    },
                    {
                        model: User,
                        as: 'cashier',
                        attributes: ['id', 'name']
                    }
                ],
                order: [['ordered_at', 'DESC']]
            });

            // Calculate summary for each order
            const summary = orders.map(order => {
                const loanItems = order.details.filter(d => d.payment_status === 'LOAN' || d.fully_paid_at);
                const totalOwed = loanItems.reduce((sum, item) => sum + Number(item.remaining_balance || 0), 0);
                const totalLoanValue = loanItems.reduce((sum, item) => 
                    sum + (Number(item.selling_price) * Number(item.qty)), 0
                );

                return {
                    order_id: order.id,
                    receipt_number: order.receipt_number,
                    ordered_at: order.ordered_at,
                    customer: {
                        name: order.loan_customer_name,
                        phone: order.loan_customer_phone,
                        id_number: order.loan_customer_id
                    },
                    loan_items_count: loanItems.length,
                    total_loan_value: totalLoanValue,
                    total_owed: totalOwed,
                    cashier: order.cashier,
                    items: loanItems.map(item => ({
                        id: item.id,
                        product: item.product,
                        total_price: Number(item.selling_price) * Number(item.qty),
                        total_paid: item.total_paid,
                        remaining: item.remaining_balance,
                        status: item.payment_status,
                        last_payment: item.loanPayments?.[0] || null
                    }))
                };
            });

            return {
                status: 'success',
                data: summary,
                count: summary.length
            };

        } catch (error) {
            throw new BadRequestException(error.message);
        }
    }
    

    // View single loan item detail with full payment history
    async viewLoanDetail(orderDetailId: number) {
        try {
            const orderDetail = await OrderDetails.findByPk(orderDetailId, {
                attributes: [
                    'id', 'unit_price', 'selling_price', 'qty', 'price_difference',
                    'payment_status', 'initial_payment', 'total_paid', 
                    'remaining_balance', 'commission_rate', 'fully_paid_at', 'created_at'
                ],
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
                                as: 'subType',
                                attributes: ['name'],
                            }
                        ]
                    },
                    {
                        model: Order,
                        include: [
                            {
                                model: User,
                                as: 'cashier',
                                attributes: ['id', 'name', 'avatar']
                            }
                        ]
                    },
                    {
                        model: LoanPayment,
                        attributes: ['id', 'amount', 'payment_date', 'payment_method', 'notes', 'created_at'],
                        include: [
                            {
                                model: User,
                                as: 'recorder',
                                attributes: ['id', 'name']
                            }
                        ],
                        order: [['payment_date', 'ASC']]
                    }
                ],
            });

            if (!orderDetail) {
                throw new BadRequestException('Loan item not found');
            }

            if (orderDetail.payment_status !== 'LOAN' && !orderDetail.fully_paid_at) {
                throw new BadRequestException('This is not a loan item');
            }

            // Calculate payment summary
            const itemTotalPrice = Number(orderDetail.selling_price) * Number(orderDetail.qty);
            const totalPaid = Number(orderDetail.total_paid || 0);
            const remaining = Number(orderDetail.remaining_balance || 0);
            const paymentProgress = (totalPaid / itemTotalPrice) * 100;

            return {
                status: 'success',
                data: {
                    loan_item: {
                        id: orderDetail.id,
                        product: orderDetail.product,
                        quantity: orderDetail.qty,
                        unit_price: orderDetail.unit_price,
                        selling_price: orderDetail.selling_price,
                        total_price: itemTotalPrice,
                        commission_rate: orderDetail.commission_rate,
                        payment_status: orderDetail.payment_status,
                        created_at: orderDetail.created_at,
                        fully_paid_at: orderDetail.fully_paid_at
                    },
                    order: orderDetail.order,
                    payment_summary: {
                        initial_payment: orderDetail.initial_payment,
                        total_paid: totalPaid,
                        remaining_balance: remaining,
                        payment_progress: paymentProgress.toFixed(2),
                        number_of_payments: orderDetail.loanPayments?.length || 0
                    },
                    payment_history: orderDetail.loanPayments || []
                }
            };

        } catch (error) {
            throw new BadRequestException(error.message);
        }
    }



    async getOrderLoanDetails(orderId: number) {
        const order = await Order.findByPk(orderId, {
            include: [
                {
                    model: OrderDetails,
                    as: 'details',
                    // where: { payment_status: 'LOAN' }, // still only loan-related line items
                    required: false,
                    include: [
                        { model: Product, attributes: ['id', 'name', 'code', 'image'] },
                        {
                            model: LoanPayment,
                            order: [['payment_date', 'ASC']]
                        }
                    ]
                },
                { model: Customer, as: 'loanCustomer' },
                { model: User, as: 'cashier', attributes: ['id', 'name'] }
            ]
        });

        if (!order) throw new BadRequestException('Order not found');

        const loanDetails = order.details || [];

        // if (!order.has_loan_items || loanDetails.length === 0) {
        //     throw new BadRequestException('No loan items found in this order');
        // }

        // Helper to calculate total price (you might already have it as virtual)
        const getTotalPrice = (detail: any) => Number(detail.selling_price) * detail.qty;

        const loanItems = loanDetails
            .filter(d => Number(d.remaining_balance) > 0)
            .map(detail => ({
                order_detail_id: detail.id,
                product: detail.product,
                quantity: detail.qty,
                total_price: getTotalPrice(detail),
                total_paid: detail.total_paid,
                remaining: detail.remaining_balance,
                status: detail.payment_status,
                payments: detail.loanPayments || []
            }));

        const paidItems = loanDetails
            .filter(d => {
                const remaining = Number(d.remaining_balance);

                // We only want fully paid items
                if (remaining > 0) return false;

                // For fully paid items → only keep if:
                // 1. It is still marked as LOAN (maybe not yet updated)   ← rare case
                // 2. OR it has at least one payment record
                return d.payment_status === 'LOAN' || (d.loanPayments?.length ?? 0) > 0;
            })
            .map(detail => ({
                order_detail_id: detail.id,
                product: detail.product,
                quantity: detail.qty,
                total_price: getTotalPrice(detail),
                total_paid: detail.total_paid,
                remaining: detail.remaining_balance,
                status: detail.payment_status, // probably 'PAID' or still 'LOAN' depending on your logic
                payments: detail.loanPayments || []
            }));

        const allLoanRelatedItems = [...loanItems, ...paidItems];

        return {
            status: 'success',
            data: {
                order_id: order.id,
                receipt_number: order.receipt_number,
                ordered_at: order.ordered_at,
                customer: order.loanCustomer || {
                    name: order.loan_customer_name,
                    phone: order.loan_customer_phone
                },
                cashier: order.cashier,
                
                loan_items: loanItems,       // ← still owe money
                paid_items: paidItems,       // ← fully paid loan items
                
                summary: {
                    total_loan_items_count: allLoanRelatedItems.length,
                    active_loan_items_count: loanItems.length,
                    fully_paid_items_count: paidItems.length,
                    total_loan_value: allLoanRelatedItems.reduce((sum, i) => sum + i.total_price, 0),
                    total_owed: loanItems.reduce((sum, i) => sum + Number(i.remaining), 0),
                    total_collected: allLoanRelatedItems.reduce((sum, i) => sum + Number(i.total_paid), 0)
                }
            }
        };
    }
}
