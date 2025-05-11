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
        const ordersData = [];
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
        
        // Get users with their roles (properly included)
        const users = await User.findAll({
            include: [{
                model: UserRoles,
                as: 'role', // Make sure this matches your association alias
                include: [{
                    model: Role,
                    as: 'role' // Make sure this matches your association alias
                }]
            }]
        });
        const CustomerFeedback = [
            'Fast Delivery', 'Good item quality and cheap price', 'Good service'
        ]

        // Filter users by role
        const cashiers = users.filter(user => 
            user.role?.some(userRole => userRole.role?.slug === 'cashier')
        );
        const customers = users.filter(user => 
            user.role?.some(userRole => userRole.role?.slug === 'customer')
        );
        const drivers = users.filter(user => 
            user.role?.some(userRole => userRole.role?.slug === 'driver')
        );

        // Make sure we have at least one cashier
        if (cashiers.length === 0) {
            throw new Error('No users with cashier role found');
        }

        for (let i = 1; i <= 20; i++) {
            const receiptNumber = await OrderSeeder.generateReceiptNumber();
            const deliveryMethod = DELIVERY_METHODS[Math.floor(Math.random() * DELIVERY_METHODS.length)];
            const orderMethods = ORDER_METHODS[Math.floor(Math.random() * ORDER_METHODS.length)];
            const paymentMethods = PAYMENT_METHODS[Math.floor(Math.random() * PAYMENT_METHODS.length)];
            const customerFeedback = CustomerFeedback[Math.floor(Math.random() * CustomerFeedback.length)];

            // Get the status ONCE and use it for both logic and saving
            const status = this.getRandomOrderStatus();
            
            let customerAccept = false;
            let delivererAccept = false;
            
            if (status === OrderStatusEnum.COMPLETED ) {
                customerAccept = true;
                delivererAccept = true;
            } else if (status === OrderStatusEnum.CANCELLED || status === OrderStatusEnum.DELIVERED) {
                customerAccept = false;
                delivererAccept = true;
            } else if (status === OrderStatusEnum.ONGOING || status === OrderStatusEnum.REJECTED) {
                customerAccept = false;
                delivererAccept = false;
            }
            
            const orderData: any = {
                receipt_number: receiptNumber+'',
                cashier_id: cashiers[Math.floor(Math.random() * cashiers.length)].id,
                total_price: 0,
                ordered_at: new Date(),
                status: status, // Use the SAME status we used for the logic above
                platform: ['Web', 'Mobile'][Math.floor(Math.random() * 2)],
                delivery_methods: deliveryMethod,
                order_methods: orderMethods,
                payment_methods: paymentMethods,
                customer_accept: customerAccept,
                deliverer_accept: delivererAccept,
                customer_feedback: customerFeedback
            };


            // Only assign customer for 80% of orders (must have customer role)
            if (customers.length > 0) {  // Remove the random check
                orderData.customer_id = customers[Math.floor(Math.random() * customers.length)].id;
            }

            // Only assign driver for delivery orders (must have driver role)
            if (
                [DeliveryMethodEnum.CAR, DeliveryMethodEnum.MOTOR].includes(deliveryMethod) && 
                drivers.length > 0
            ) {
                orderData.driver_id = drivers[Math.floor(Math.random() * drivers.length)].id;
            }

            ordersData.push(orderData);
        }

        try {
            await Order.bulkCreate(ordersData);
            console.log('\x1b[32mOrders data inserted successfully.');
        } catch (error) {
            console.error('Error seeding orders:', error);
            throw error;
        }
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