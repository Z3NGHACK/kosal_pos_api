// ===========================================================================>> Core Library
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';

// ===========================================================================>> Third party Library
import { Op, Order as SeqOrder, col, Sequelize } from 'sequelize';
// ===========================================================================>> Costom Library

import User         from '@app/models/user/user.model';
import Order        from '@app/models/order/order.model';
import OrderDetails from '@app/models/order/detail.model';
import Product      from '@app/models/product/product.model';
import ProductType  from '@app/models/product/type.model';
import UserRoles from '@app/models/user/user_roles.model';
import { formatDistanceToNow } from 'date-fns';
import { OrderStatusEnum } from '@app/enums/order_status.enum';

@Injectable()
export class SaleService {

    public shortItems = [
        
        {
            value    : 'total_price', 
            name     : 'Total price'
        }
        ,{
            value    : 'ordered_at', 
            name     : 'Ordered at'
        },
    ];

    async getSetupData() {
        const cashiers = await User.findAll({
            attributes: ['id', 'name'],
        }); 

        
        return { 
            cashiers    : cashiers,
            shortItems  : this.shortItems,
            // platform    : this.platform
        };
    }

    // async getData(
    //     params?: {
    //         //=========================>> Pagination
    //         page?           : number,
    //         limit?          : number, 

    //         //=========================>> Search
    //         key?            : string,

    //         //=========================>> Sort
    //         sort?           : string,
    //         order?          : string,

    //         //=========================>> Filter
    //         cashier?        : number;
    //         platform?       : string;

    //         fromDate?       : string;
    //         toDate?         : string;
    //     }
    // ) {

    //     try {
    //         // return params; 

    //         // ===>> Calculate Pagination Page
    //         const offset = (params.page - 1) * params.limit;

    //         // ===>> Build the dynamic `where` clause
    //         const where: any = {};

    //         // ===>> Search by Key
    //         if(params?.key  && params.key != ''){
    //             where.receipt_number = { [Op.like]: `%${params?.key}%` };
    //         }

    //         // ===>> Filters
    //         // By Cashier
    //         if (params?.cashier) { 
    //             where.cashier_id = params.cashier; 
    //         }

    //         // By Platform
    //         if (params?.platform !== null && params.platform !== undefined && params.platform !== "") { 
    //             where.platform = params.platform; 
    //         }

    //         // By Date Range
    //         if(params?.fromDate && params?.toDate && params.toDate !== "undefined 23:59:59"){
    //             const fromDate = new Date(params.fromDate);
    //             const toDate = new Date(params.toDate);
    //             toDate.setHours(23, 59, 59, 999); // Set to the end of the day

    //             where.ordered_at = { 
    //                 [Op.between]: [fromDate, toDate]
    //             };
    //         }

    //         // ===>> Build Sort & Order
    //         const order     = [];
            
    //         // check if the params?.order is in the shortItems. 
    //         if(params?.order){
    //             this.shortItems.forEach(e =>{
    //                 if(e.value == params?.sort){
    //                     order.push([ col(params?.sort), params?.order ]); 
    //                 }
                    
    //             }); 
    //         }

    //         // Default order
    //         order.push([ col('id'), 'DESC' ]); 

    //         // ===>> Query Data from Database
    //         const { rows, count }  = await Order.findAndCountAll({
    //             attributes: [
    //                 'id', 
    //                 'receipt_number', 
    //                 'total_price', 
    //                 'platform', 
    //                 'ordered_at', 
    //                 'status',
    //                 'delivery_methods',
    //                 'order_methods'
    //             ],
    //             include: [
    //                 {
    //                     model: OrderDetails,
    //                     attributes: ['id', 'unit_price', 'qty'],
    //                     include: [
    //                         {
    //                             model: Product,
    //                             attributes: ['id', 'name', 'code', 'image'],
    //                             include: [
    //                                 {   model: ProductType, 
    //                                     attributes: ['name'] 
    //                                 }
    //                             ],
    //                         },
    //                     ],
    //                 },
    //                 { 
    //                 model: User, 
    //                     as: 'cashier',
    //                     attributes: ['id', 'avatar', 'name'] 
    //                 },
    //                 { 
    //                     model: User, 
    //                     as: 'customer',
    //                     attributes: ['id', 'avatar', 'name', 'phone'] 
    //                 },
    //                 { 
    //                     model: User, 
    //                     as: 'driver',
    //                     attributes: ['id', 'avatar', 'name', 'phone'] 
    //             },
    //             ],

    //             where       : where,
    //             distinct    : true,
    //             order       : order,
    //             limit       : params.limit,
    //             offset      : offset,
    //         });

    //         // Calculate total pages
    //         const totalPage = Math.ceil(count / params.limit);

    //         return  {
    //             params: params,
    //             data    : rows,

    //             pagination: {
    //                 page        : params.page,
    //                 limit       : params.limit,
    //                 totalPage   : totalPage,
    //                 total       : count,
    //             }, 
                
    //         };

    //     } catch (error) {

    //         console.error('admin/sale/getData', error);
    //         throw new BadRequestException(error.message);

    //     }
    // }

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
}
