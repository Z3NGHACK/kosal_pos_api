import { DeliveryMethodEnum } from "@app/enums/delivery_method.enum";
import { OrderMethodEnum } from "@app/enums/order_method.enum";
import { OrderStatusEnum } from "@app/enums/order_status.enum";
import { PaymentMethodEnum } from "@app/enums/payment_method.enum";
import OrderDetails from "@app/models/order/detail.model";
import Order from "@app/models/order/order.model";
import Product from "@app/models/product/product.model";
import Role from "@app/models/user/role.model";
import User from "@app/models/user/user.model";
import UserRoles from "@app/models/user/user_roles.model";

export class OrderSeeder {
    public static async seed() {
        try {
            await OrderSeeder.clearExistingOrders();
            await OrderSeeder.seedOrders();
            await OrderSeeder.seedOrderDetails();
        } catch (error) {
            console.error('\x1b[31m\nError seeding data for orders:', error);
        }
    }

    private static async clearExistingOrders() {
        try {
            await OrderDetails.destroy({ where: {} });
            await Order.destroy({ where: {} });
            console.log('\x1b[32mExisting orders cleared successfully.');
        } catch (error) {
            console.error('Error clearing existing orders:', error);
            throw error;
        }
    }

    private static async seedOrders() {
        
        const DELIVERY_METHODS = [
            DeliveryMethodEnum.PICKUP,
            DeliveryMethodEnum.INSTANT,
            DeliveryMethodEnum.CAR,
            DeliveryMethodEnum.MOTOR
        ];
        
        const ORDER_METHODS = [
            OrderMethodEnum.WALK_IN,
            OrderMethodEnum.CALL,
            OrderMethodEnum.CHAT,
            OrderMethodEnum.ONLINE
        ];
        const PAYMENT_METHODS = [
            PaymentMethodEnum.CASH,
            PaymentMethodEnum.CASHONDELIVERY,
            PaymentMethodEnum.ONLINE,
            PaymentMethodEnum.BANKTRANSFER
        ];
        const CustomerFeedback = [
            'Fast Delivery', 'Good item quality and cheap price', 'Good service'
        ]

        const ordersData = [];

        // ─────────────────────────────────────
        //  Define time buckets with weights
        // ─────────────────────────────────────
        const timeBuckets = [
            // Recent - this week & this month
            { weight: 18, startDaysAgo: 7,   endDaysAgo: 0,   label: "last 7 days" },
            { weight: 22, startDaysAgo: 30,  endDaysAgo: 8,   label: "Feb 1–23" },
            // 2–3 months ago
            { weight: 25, startDaysAgo: 120, endDaysAgo: 31,  label: "Dec 2025 – Jan 2026" },
            // 4–6 months ago
            { weight: 20, startDaysAgo: 180, endDaysAgo: 121, label: "Sep–Nov 2025" },
        ];

        const now = new Date("2026-03-02T12:00:00+07:00"); // fixed reference date

        // Get users once (same as before)
        const users = await User.findAll({
            include: [{
                model: UserRoles,
                as: 'role',
                include: [{ model: Role, as: 'role' }]
            }]
        });

        // const cashiers = users.filter(u => u.role?.some(ur => ur.role?.slug === 'cashier'));
        // const customers = users.filter(u => u.role?.some(ur => ur.role?.slug === 'customer'));
        // const drivers  = users.filter(u => u.role?.some(ur => ur.role?.slug === 'driver'));

        // if (cashiers.length === 0) throw new Error('No cashiers found');

        // let orderCounter = 1;

        // for (const bucket of timeBuckets) {
        //     for (let i = 0; i < bucket.weight; i++) {
        //         const daysAgo = Math.floor(Math.random() * (bucket.endDaysAgo - bucket.startDaysAgo + 1))
        //                        + bucket.startDaysAgo;

        //         const orderedAt = new Date(now);
        //         orderedAt.setDate(now.getDate() - daysAgo);
        //         // Add some random hour/minute variation (optional but realistic)
        //         orderedAt.setHours(Math.floor(Math.random() * 14) + 8, Math.floor(Math.random() * 60), 0, 0);

        //         const receiptNumber = await this.generateReceiptNumber();

        //         const deliveryMethod = DELIVERY_METHODS[Math.floor(Math.random() * DELIVERY_METHODS.length)];
        //         const orderMethod   = ORDER_METHODS[Math.floor(Math.random() * ORDER_METHODS.length)];
        //         const paymentMethod = PAYMENT_METHODS[Math.floor(Math.random() * PAYMENT_METHODS.length)];
        //         const feedback      = CustomerFeedback[Math.floor(Math.random() * CustomerFeedback.length)];

        //         const status = this.getRandomOrderStatus();

        //         let customerAccept = false;
        //         let delivererAccept = false;
        //         if (status === OrderStatusEnum.COMPLETED) {
        //             customerAccept = delivererAccept = true;
        //         } else if (status === OrderStatusEnum.DELIVERED || status === OrderStatusEnum.CANCELLED) {
        //             delivererAccept = true;
        //         }

        //         const orderData: any = {
        //             receipt_number: receiptNumber + '',
        //             cashier_id: cashiers[Math.floor(Math.random() * cashiers.length)].id,
        //             total_price: 0, // will be updated later
        //             ordered_at: orderedAt,
        //             status,
        //             platform: Math.random() > 0.5 ? 'Web' : 'Mobile',
        //             delivery_methods: deliveryMethod,
        //             order_methods: orderMethod,
        //             payment_methods: paymentMethod,
        //             customer_accept: customerAccept,
        //             deliverer_accept: delivererAccept,
        //             customer_feedback: feedback,
        //         };

        //         if (customers.length > 0 && Math.random() > 0.2) {
        //             orderData.customer_id = customers[Math.floor(Math.random() * customers.length)].id;
        //         }

        //         if ([DeliveryMethodEnum.CAR, DeliveryMethodEnum.MOTOR].includes(deliveryMethod) && drivers.length > 0) {
        //             orderData.driver_id = drivers[Math.floor(Math.random() * drivers.length)].id;
        //         }

        //         ordersData.push(orderData);
        //         orderCounter++;
        //     }
        // }

        await Order.bulkCreate(ordersData);
        console.log(`\x1b[32mCreated ${ordersData.length} orders with varied dates.`);
    }

    private static getRandomOrderStatus(): OrderStatusEnum {
        const statuses = [
            // OrderStatusEnum.COMPLETED,
            OrderStatusEnum.DELIVERED,
            OrderStatusEnum.CANCELLED,
            OrderStatusEnum.REJECTED,
            OrderStatusEnum.ONGOING,
        ];
        return statuses[Math.floor(Math.random() * statuses.length)];
    }

    private static async seedOrderDetails() {
        try {
            const orders = await Order.findAll();
            for (const order of orders) {
                const orderDetails = await OrderSeeder.createOrderDetails(order.id);
                const totalPrice = orderDetails.reduce((total, detail) => 
                    total + (detail.unit_price || 0) * (detail.qty || 0), 0);

                await OrderDetails.bulkCreate(orderDetails);
                await order.update({ total_price: totalPrice });
            }
            console.log('\x1b[32mOrder details inserted successfully.');
        } catch (error) {
            console.error('Error seeding order details:', error);
            throw error;
        }
    }

    private static async createOrderDetails(orderId: number) {
        const details = [];
        const nOfDetails = Math.floor(Math.random() * (7 - 2 + 1) + 2);
        const products = await Product.findAll();
        const productIds = products.map(product => product.id);

        for (let i = 0; i < nOfDetails; i++) {
            const randomProductId = productIds[Math.floor(Math.random() * productIds.length)];
            const product = products.find(p => p.id === randomProductId);

            if (!product) {
                console.error(`Product with id ${randomProductId} not found.`);
                continue;
            }

            const qty = Math.floor(Math.random() * 10) + 1;

            details.push({
                order_id: orderId,
                product_id: product.id,
                unit_price: product.unit_price,
                qty: qty,
            });
        }

        return details;
    }

    private static async generateReceiptNumber() {
        const number = Math.floor(Math.random() * (999999 - 100000 + 1)) + 100000;
        const existingOrder = await Order.findOne({ where: { receipt_number: number+'' } });

        if (existingOrder) {
            return this.generateReceiptNumber();
        }

        return number;
    }
}