import { LoanItem } from "@app/models/loan/loan.item.model";
import OrderDetails from "@app/models/order/detail.model";
import { TelegramService } from "@app/services/telegram.service";
import { Injectable, Logger } from "@nestjs/common";
import { Op } from "sequelize";
import { Cron, CronExpression } from '@nestjs/schedule';


@Injectable()
export class LoanTimerService {
    private readonly logger = new Logger(LoanTimerService.name);

    // Configuration
    // TEST: 2 minutes | PROD: 28 days
    private readonly REMINDER_INTERVAL_MS = 2 * 60 * 1000; 

    constructor(private readonly telegramService: TelegramService) {}

    // Run every minute to catch the 2-minute test window accurately
    // For production, you might change this to CronExpression.EVERY_DAY
    @Cron(CronExpression.EVERY_MINUTE) 
    async handleLoanReminders() {
        try {
            const now = new Date();

            // Find loans that are ACTIVE and due for a reminder
            const dueLoans = await LoanItem.findAll({
                where: {
                    status: 'ACTIVE',
                    next_reminder_date: {
                        [Op.lte]: now, // Less than or equal to now
                    }
                },
                include: [
                    {
                        model: OrderDetails,
                        as: 'orderDetail',
                        include: [
                            {
                                // Assuming you have a Product association on OrderDetails
                                // If not, adjust this include
                                association: 'product', 
                                attributes: ['id', 'name', 'code']
                            }
                        ]
                    },
                    {
                        // Assuming Customer association on LoanItem
                        association: 'customer',
                        attributes: ['id', 'name', 'phone', 'id_number']
                    }
                ]
            });

            if (dueLoans.length === 0) return;

            this.logger.log(`Found ${dueLoans.length} loans requiring alerts.`);

            for (const loan of dueLoans) {
                // 1. Send the Telegram Alert
                await this.sendAlertMessage(loan);

                // 2. Reset the timer for the NEXT cycle
                // Since the loan is still ACTIVE, we remind them again in the future
                const nextReminderDate = new Date(Date.now() + this.REMINDER_INTERVAL_MS);
                
                await loan.update({ next_reminder_date: nextReminderDate });
                
                this.logger.log(`Alert sent for Loan ID ${loan.id}. Next alert set for ${nextReminderDate}`);
            }

        } catch (error) {
            this.logger.error('Error in Loan Timer Service:', error);
        }
    }

    private async sendAlertMessage(loan: any) {
        const customer = loan.customer;
        const product = loan.orderDetail?.product;

        if (!customer || !product) {
            this.logger.warn(`Missing data for Loan ID ${loan.id}. Skipping alert.`);
            return;
        }

        // Formatting Helper
        const formatMoney = (amount: number) => {
            return new Intl.NumberFormat('en-US').format(amount);
        };

        const currentDateTime = new Date().toLocaleString('en-US', { 
            timeZone: 'Asia/Phnom_Penh',
            dateStyle: 'medium', 
            timeStyle: 'short' 
        });

        // Construct the HTML Message
        let htmlMessage = `<b>⚠️ LOAN PAYMENT REMINDER</b>\n`;
        htmlMessage += `━━━━━━━━━━━━━━━━━━\n`;
        
        // Customer Info
        htmlMessage += `<b>👤 Customer:</b> ${customer.name}\n`;
        htmlMessage += `<b>📞 Phone:</b> ${customer.phone}\n`;
        if (customer.id_number) {
            htmlMessage += `<b>🆔 ID Card:</b> ${customer.id_number}\n`;
        }

        htmlMessage += `\n<b>📦 ITEM DETAILS</b>\n`;
        htmlMessage += `<b>Product:</b> ${product.name}\n`;
        htmlMessage += `<b>Order Detail ID:</b> #${loan.order_detail_id}\n`;

        htmlMessage += `\n<b>💰 FINANCIAL STATUS</b>\n`;
        htmlMessage += `<b>Total Value:</b> $${formatMoney(loan.total_amount)}\n`;
        htmlMessage += `<b>Remaining Balance:</b> $${formatMoney(loan.remaining_amount)}\n`;
        
        htmlMessage += `\n<i>📅 Alert Date: ${currentDateTime}</i>\n`;
        htmlMessage += `<i>Please follow up with the customer regarding their outstanding payment.</i>`;

        // Send using your existing service
        await this.telegramService.sendHTMLMessage(htmlMessage);
    }
}