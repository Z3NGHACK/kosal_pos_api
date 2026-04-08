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
import { CreateCustomerDto, UpdateCustomerDto } from '../c1-order/DTO';
import LoanPayment from '@app/models/loan/loan.payment.model';
import Customer from '@app/models/user/customer.model';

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




    
    // 1. List All Customers (with loan summary)
    async listCustomers(filters?: {
        search?: string;
        has_active_loans?: boolean;
        is_active?: boolean;
    }) {
        try {
            const whereClause: any = {};

            if (filters?.search) {
                whereClause[Op.or] = [
                    { name: { [Op.like]: `%${filters.search}%` } },
                    { phone: { [Op.like]: `%${filters.search}%` } },
                    { id_number: { [Op.like]: `%${filters.search}%` } }
                ];
            }

            if (filters?.is_active !== undefined) {
                whereClause.is_active = filters.is_active;
            }

            const customers = await Customer.findAll({
                where: whereClause,
                include: [
                    {
                        model: Order,
                        where: { has_loan_items: true },
                        required: filters?.has_active_loans ? true : false,
                        include: [
                            {
                                model: OrderDetails,
                                where: filters?.has_active_loans ? { payment_status: 'LOAN' } : undefined,
                                required: false
                            }
                        ]
                    }
                ],
                order: [['created_at', 'DESC']]
            });

            // Calculate loan summary for each customer
            const customersWithSummary = customers.map(customer => {
                let totalOrders = 0;
                let activeLoans = 0;
                let totalOwed = 0;

                if (customer.orders) {
                    totalOrders = customer.orders.length;
                    
                    customer.orders.forEach(order => {
                        if (order.details) {
                            order.details.forEach(detail => {
                                if (detail.payment_status === 'LOAN') {
                                    activeLoans++;
                                    totalOwed += Number(detail.remaining_balance || 0);
                                }
                            });
                        }
                    });
                }

                return {
                    id: customer.id,
                    name: customer.name,
                    phone: customer.phone,
                    email: customer.email,
                    id_number: customer.id_number,
                    face_image: customer.face_image,
                    is_active: customer.is_active,
                    created_at: customer.created_at,
                    loan_summary: {
                        total_orders: totalOrders,
                        active_loans: activeLoans,
                        total_owed: totalOwed
                    }
                };
            });

            // Filter by has_active_loans if needed
            const filteredCustomers = filters?.has_active_loans
                ? customersWithSummary.filter(c => c.loan_summary.active_loans > 0)
                : customersWithSummary;

            return {
                status: 'success',
                data: filteredCustomers,
                count: filteredCustomers.length
            };

        } catch (error) {
            throw new BadRequestException(error.message);
        }
    }


    // 2. View Customer Detail (complete loan history)
    async viewCustomer(customerId: number) {
        try {
            const customer = await Customer.findByPk(customerId, {
                include: [
                    {
                        model: Order,
                        attributes: [
                            'id', 'receipt_number', 'total_price', 'ordered_at',
                            'has_loan_items'
                        ],
                        include: [
                            {
                                model: OrderDetails,
                                attributes: [
                                    'id', 'selling_price', 'qty', 'payment_status',
                                    'initial_payment', 'total_paid', 'remaining_balance',
                                    'commission_rate', 'fully_paid_at', 'created_at'
                                ],
                                include: [
                                    {
                                        model: Product,
                                        attributes: ['id', 'name', 'code', 'image']
                                    },
                                    {
                                        model: LoanPayment,
                                        attributes: ['id', 'amount', 'payment_date'],
                                        separate: true,
                                        order: [['payment_date', 'DESC']]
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
                    }
                ]
            });

            if (!customer) {
                throw new BadRequestException('Customer not found');
            }

            // Calculate summary
            let totalOrders = customer.orders?.length || 0;
            let totalActiveLoans = 0;
            let totalCompletedLoans = 0;
            let totalOwed = 0;
            let totalPaidAmount = 0;

            const orderDetails = customer.orders?.map(order => {
                const orderItems = order.details?.map(detail => {
                    const itemTotal = Number(detail.selling_price) * Number(detail.qty);
                    const isActive = detail.payment_status === 'LOAN';
                    
                    if (isActive) {
                        totalActiveLoans++;
                        totalOwed += Number(detail.remaining_balance || 0);
                    } else if (detail.fully_paid_at) {
                        totalCompletedLoans++;
                    }
                    
                    totalPaidAmount += Number(detail.total_paid || 0);

                    return {
                        id: detail.id,
                        product: detail.product,
                        quantity: detail.qty,
                        total_price: itemTotal,
                        initial_payment: detail.initial_payment,
                        total_paid: detail.total_paid,
                        remaining_balance: detail.remaining_balance,
                        payment_status: detail.payment_status,
                        commission_rate: detail.commission_rate,
                        fully_paid_at: detail.fully_paid_at,
                        payment_count: detail.loanPayments?.length || 0,
                        last_payment: detail.loanPayments?.[0] || null
                    };
                }) || [];

                return {
                    order_id: order.id,
                    receipt_number: order.receipt_number,
                    ordered_at: order.ordered_at,
                    total_price: order.total_price,
                    cashier: order.cashier,
                    items: orderItems
                };
            }) || [];

            return {
                status: 'success',
                data: {
                    customer: {
                        id: customer.id,
                        name: customer.name,
                        phone: customer.phone,
                        email: customer.email,
                        id_number: customer.id_number,
                        driving_license: customer.driving_license,
                        face_image: customer.face_image,
                        address: customer.address,
                        notes: customer.notes,
                        is_active: customer.is_active,
                        created_at: customer.created_at
                    },
                    summary: {
                        total_orders: totalOrders,
                        active_loans: totalActiveLoans,
                        completed_loans: totalCompletedLoans,
                        total_owed: totalOwed,
                        total_paid: totalPaidAmount
                    },
                    orders: orderDetails
                }
            };

        } catch (error) {
            throw new BadRequestException(error.message);
        }
    }


    // 3. Create Customer
    async createCustomer(body: CreateCustomerDto) {
        try {
            // Check if phone already exists
            // const existingCustomer = await Customer.findOne({
            //     where: { phone: body.phone }
            // });

            // if (existingCustomer) {
            //     throw new BadRequestException(
            //         `Customer with phone ${body.phone} already exists (ID: ${existingCustomer.id})`
            //     );
            // }

            // Check if ID number exists (if provided)
            if (body.id_number) {
                const existingId = await Customer.findOne({
                    where: { id_number: body.id_number }
                });

                if (existingId) {
                    throw new BadRequestException(
                        `Customer with ID number ${body.id_number} already exists`
                    );
                }
            }

            const customer = await Customer.create({
                name: body.name,
                phone: body.phone,
                email: body.email,
                id_number: body.id_number,
                driving_license: body.driving_license,
                face_image: body.face_image,
                address: body.address,
                notes: body.notes
            });

            return {
                status: 'success',
                message: 'Customer created successfully',
                data: customer
            };

        } catch (error) {
            throw new BadRequestException(error.message);
        }
    }

    // 4. Update Customer
    async updateCustomer(customerId: number, body: UpdateCustomerDto) {
        try {
            const customer = await Customer.findByPk(customerId);

            if (!customer) {
                throw new BadRequestException('Customer not found');
            }

            // Check phone uniqueness if updating
            if (body.phone && body.phone !== customer.phone) {
                const existingPhone = await Customer.findOne({
                    where: { 
                        phone: body.phone,
                        id: { [Op.ne]: customerId }
                    }
                });

                if (existingPhone) {
                    throw new BadRequestException(`Phone ${body.phone} is already used by another customer`);
                }
            }

            // Check ID number uniqueness if updating
            if (body.id_number && body.id_number !== customer.id_number) {
                const existingId = await Customer.findOne({
                    where: { 
                        id_number: body.id_number,
                        id: { [Op.ne]: customerId }
                    }
                });

                if (existingId) {
                    throw new BadRequestException(`ID number ${body.id_number} is already used by another customer`);
                }
            }

            await Customer.update(body, {
                where: { id: customerId }
            });

            const updatedCustomer = await Customer.findByPk(customerId);

            return {
                status: 'success',
                message: 'Customer updated successfully',
                data: updatedCustomer
            };

        } catch (error) {
            throw new BadRequestException(error.message);
        }
    }

}
