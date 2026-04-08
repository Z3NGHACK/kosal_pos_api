// ===========================================================================>> Core Library
import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";

// ===========================================================================>> Third Party Library
import { literal, Op, Transaction } from "sequelize";

// ===========================================================================>> Custom Library
import OrderDetails from "@app/models/order/detail.model";
import Order from "@app/models/order/order.model";
import Product from "@app/models/product/product.model";
import ProductType from "@app/models/product/type.model";
import Role from "@app/models/user/role.model";
import StockRoles from "@app/models/user/user_roles.model";
import { FileService } from "src/app/services/file.service";
import { CreateStockDto, UpdateStockDto } from "./dto";
import Stock from "@app/models/product/stock.model";
import { InjectModel } from "@nestjs/sequelize";
import { Sequelize } from 'sequelize-typescript';
import sequelizeConfig from "@config/sequelize.config";
import User from "@app/models/user/user.model";
import SubTypeProduct from "@app/models/product/sub_type.model";
import Shop from "@app/models/product/shop.model";
@Injectable()
export class StockService {
    private sequelize: Sequelize;

    constructor(private readonly fileService: FileService) {
        this.sequelize = new Sequelize(sequelizeConfig)
    }
    async setUp(){
        const product = await Product.findAll({
            attributes: ['id', 'name', 'image'],
            include: [
                {
                    model: SubTypeProduct,
                    attributes: ['id', 'name']
                }
            ]
        })
        const shop = await Shop.findAll({})

        return {
            data:{
                product,
                shop
            }
        }
    }

    async getData(
        search?: string, 
        sortBy?: string, 
        sortOrder: 'asc' | 'desc' = 'desc',
        includeDeleted: boolean = false // false = only non-deleted, true = only deleted
    ) {
        const Op = require('sequelize').Op;

        let invoiceNumbersFromProductSearch: string[] = [];

        if (search) {
            // Find invoice_numbers where product name matches search
            const productMatches = await Stock.findAll({
                attributes: ['invoice_number'],
                where: {
                    invoice_number: { [Op.ne]: null } // Only include records with invoice numbers
                },
                include: [{
                    model: Product,
                    attributes: [],
                    where: {
                        name: { [Op.iLike]: `%${search}%` }
                    }
                }],
                group: ['invoice_number'],
                paranoid: !includeDeleted, // Exclude deleted when searching unless includeDeleted is true
                ...(includeDeleted && { where: { deletedAt: { [Op.ne]: null } } }) // Only deleted if includeDeleted is true
            });

            invoiceNumbersFromProductSearch = productMatches.map(item => item.invoice_number);
        }

        // Build where clause to filter invoices
        const invoiceWhere: any = {
            invoice_number: { [Op.ne]: null } // Only include records with invoice numbers
        };

        if (search) {
            invoiceWhere[Op.or] = [
                { invoice_number: { [Op.iLike]: `%${search}%` } },
                { invoice_number: { [Op.in]: invoiceNumbersFromProductSearch } }
            ];
        }

        // Add deletedAt filter if includeDeleted is true
        if (includeDeleted) {
            invoiceWhere.deletedAt = { [Op.ne]: null };
        }

        // Prepare invoice query options
        const invoiceOptions: any = {
            attributes: ['invoice_number', 'operation_type', 'operation_date', 'created_at', 'notes'],
            group: ['invoice_number', 'operation_type', 'operation_date', 'created_at', 'notes'],
            order: [],
            where: invoiceWhere,
            paranoid: !includeDeleted // Disable paranoid mode when we want deleted records
        };

        if (sortBy && sortBy !== 'total_price') {
            invoiceOptions.order.push([sortBy, sortOrder]);
        } else {
            invoiceOptions.order.push(['operation_date', 'DESC']);
        }

        // Fetch invoices
        const invoices = await Stock.findAll(invoiceOptions);

        // Fetch details for each invoice
        const result = await Promise.all(invoices.map(async (invoice) => {
            const itemOptions: any = {
                where: { 
                    invoice_number: invoice.invoice_number,
                    ...(includeDeleted && { deletedAt: { [Op.ne]: null } }) // Only deleted items if includeDeleted is true
                },
                include: [
                    {
                        model: Product,
                        attributes: ['id', 'name', 'code', 'image']
                    },
                    {
                        model: User,
                        attributes: ['id', 'name', 'avatar', 'email']
                    }
                ],
                paranoid: !includeDeleted // Disable paranoid mode for items if we want deleted records
            };

            const items = await Stock.findAll(itemOptions);

            if (items.length === 0) return null;

            return {
                invoice_number: invoice.invoice_number,
                operation_type: invoice.operation_type,
                date: this.formatRelativeTime(invoice.operation_date),
                created_at: invoice.created_at,
                notes: invoice.notes,
                items: items.map(item => ({
                    id: item.product_id,
                    name: item.product?.name,
                    code: item.product?.code,
                    image: item.product?.image,
                    quantity: item.quantity,
                    unit_price: item.unit_price,
                    total_price: item.quantity * item.unit_price,
                })),
                total_quantity: items.reduce((sum, item) => sum + item.quantity, 0),
                total_amount: items.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0),
                created_by: {
                    name: items[0]?.user?.name,
                    avatar: items[0]?.user?.avatar,
                    email: items[0]?.user?.email,
                    id: items[0]?.user?.id
                }
            };
        }));

        // Filter out any null results and ensure we only have records with invoice numbers
        const filteredResult = result.filter(item => item !== null && item.invoice_number);
        
        return filteredResult;
    }



    private formatRelativeTime(date: Date) {
        const now = new Date();
        const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
        
        const intervals = {
            year: 31536000,
            month: 2592000,
            week: 604800,
            day: 86400,
            hour: 3600,
            minute: 60
        };
        
        for (const [unit, seconds] of Object.entries(intervals)) {
            const interval = Math.floor(diffInSeconds / seconds);
            if (interval >= 1) {
                return interval === 1 ? `1 ${unit}` : `${interval} ${unit}s`;
            }
        }
        
        return 'Just now';
    };

    async create(
        products: Array<{
            id: number;
            unit_price: number;
            quantity?: number;
            shop_id: number;
        }>,
        userId: number,
        operationType: 'IN' | 'OUT' | 'ADJUSTMENT' = 'IN',
        notes: string,
        isDraft: boolean = false  // New parameter for draft/pending status
    ) {
        const transaction = await this.sequelize.transaction();

        try {
            const invoiceNumber = this.generateInvoiceNumber();
            const operationDate = new Date();

            // For OUT operations, always create as draft unless explicitly confirmed
            const shouldBeDraft = operationType === 'OUT' ? true : isDraft;

            // Prepare Stock Entries
            const stockEntries = products.map((product) => ({
                product_id: product.id,
                shop_id: product.shop_id,
                user_id: userId,
                quantity: product.quantity || 1,
                unit_price: product.unit_price,
                operation_type: operationType,
                operation_date: operationDate,
                invoice_number: invoiceNumber,
                status: !shouldBeDraft, // If draft, status is false; if confirmed, status is true
                notes: shouldBeDraft ? `[DRAFT] ${notes}` : notes,
                created_at: operationDate,
                updated_at: operationDate
            }));

            await Stock.bulkCreate(stockEntries, { transaction });

            // Only update product stock if it's NOT a draft and operation is IN or ADJUSTMENT
            if (!shouldBeDraft && (operationType === 'IN' || operationType === 'ADJUSTMENT')) {
                for (const product of products) {
                    const quantity = product.quantity || 1;

                    // Calculate current stock for THIS product in THIS specific shop
                    const stockSummary = await Stock.findOne({
                        attributes: [
                            [Sequelize.fn('SUM', 
                                Sequelize.literal(`CASE 
                                    WHEN operation_type = 'IN' AND status = true THEN quantity 
                                    WHEN operation_type IN ('OUT', 'ADJUSTMENT') AND status = true THEN -quantity 
                                    ELSE 0 
                                END`)), 'current_qty']
                        ],
                        where: { 
                            product_id: product.id, 
                            shop_id: product.shop_id
                        },
                        group: ['product_id'],
                        raw: true,
                        transaction
                    });

                    const currentShopStock = stockSummary ? (stockSummary as any).current_qty : 0;

                    // Get global product total
                    const globalProduct = await Product.findOne({
                        where: { id: product.id },
                        attributes: ['total_item'],
                        transaction
                    });
                    
                    let newGlobalTotal = globalProduct?.total_item || 0;

                    if (operationType === 'IN') {
                        newGlobalTotal += quantity;
                    } else if (operationType === 'ADJUSTMENT') {
                        newGlobalTotal += quantity; // Adjustments can be positive or negative based on notes
                    }

                    // Update Global Product Counter
                    await Product.update(
                        { total_item: newGlobalTotal },
                        { 
                            where: { id: product.id },
                            transaction 
                        }
                    );
                }
            }

            await transaction.commit();
            
            return { 
                success: true, 
                invoice_number: invoiceNumber,
                isDraft: shouldBeDraft,
                message: shouldBeDraft ? 'Stock transaction saved as draft' : 'Stock transaction completed successfully'
            };
            
        } catch (error) {
            await transaction.rollback();
            throw new Error(`Failed to create stock entries: ${error.message}`);
        }
    }

    /**
     * Confirm a draft stock transaction (e.g., convert pending OUT to actual OUT)
     */
    async confirmDraftTransaction(invoiceNumber: string, userId: number) {
        
        if (!invoiceNumber) {
            throw new Error('Invoice number is required');
        }
        
        const transaction = await this.sequelize.transaction();

        try {
            // Find all draft stock records with this invoice number
            const draftStocks = await Stock.findAll({
                where: {
                    invoice_number: invoiceNumber,
                    status: false,
                    notes: { [Op.like]: '[DRAFT]%' }
                },
                transaction
            });

            if (draftStocks.length === 0) {
                throw new Error('No draft transactions found with this invoice number');
            }

            // Update status to confirmed (remove draft flag)
            await Stock.update(
                {
                    status: true,
                    notes: Sequelize.literal(`REPLACE(notes, '[DRAFT] ', '')`)
                },
                {
                    where: { invoice_number: invoiceNumber },
                    transaction
                }
            );

            // Update product stock quantities - ALWAYS ADD
            for (const draftStock of draftStocks) {
                const quantity = draftStock.quantity;

                // Get current product
                const product = await Product.findByPk(draftStock.product_id, {
                    transaction
                });
                
                if (!product) continue;
                
                // ALWAYS ADD quantity to product total (regardless of operation type)
                const newTotal = (product.total_item || 0) + quantity;

                console.log(`Updating product ${product.name}: ${product.total_item} -> ${newTotal} (Adding ${quantity})`);

                // Update product total
                await product.update(
                    { total_item: newTotal },
                    { transaction }
                );
            }

            await transaction.commit();
            
            return {
                success: true,
                message: 'Draft transaction confirmed successfully',
                invoice_number: invoiceNumber
            };
            
        } catch (error) {
            await transaction.rollback();
            console.error('Error confirming draft transaction:', error);
            throw new Error(`Failed to confirm draft transaction: ${error.message}`);
        }
    }


    
    /**
     * Cancel/delete a draft transaction
     */
    async cancelDraftTransaction(invoiceNumber: string) {
        console.log('Cancelling invoice:', invoiceNumber);
        
        if (!invoiceNumber) {
            throw new Error('Invoice number is required');
        }
        
        const transaction = await this.sequelize.transaction();

        try {
            const draftStocks = await Stock.findAll({
                where: {
                    invoice_number: invoiceNumber,
                    status: false,
                    notes: { [Op.like]: '[DRAFT]%' }
                },
                transaction
            });

            if (draftStocks.length === 0) {
                throw new Error('No draft transactions found with this invoice number');
            }

            // Delete the draft records (they never affected stock)
            await Stock.destroy({
                where: { invoice_number: invoiceNumber },
                transaction
            });

            await transaction.commit();
            
            return {
                success: true,
                message: 'Draft transaction cancelled successfully'
            };
            
        } catch (error) {
            await transaction.rollback();
            console.error('Error cancelling draft transaction:', error);
            throw new Error(`Failed to cancel draft transaction: ${error.message}`);
        }
    }



    async findOne(id: number) {
        const stock = await Stock.findByPk(id, {
            include: [
            { model: Product, attributes: ['id', 'name', 'code'] },
            { model: User, attributes: ['id', 'name'] }
            ]
        });

        if (!stock) {
            throw new NotFoundException(`Stock entry with ID ${id} not found`);
        }

        return {
            ...stock.toJSON(),
            total_price: stock.quantity * stock.unit_price
        };
    }

    async update(id: number, updateData: any) {
        const transaction = await this.sequelize.transaction();

        try {
            const stock = await Stock.findByPk(id, { transaction });
            if (!stock) {
            throw new NotFoundException(`Stock entry with ID ${id} not found`);
            }

            // Calculate new total price if quantity or price changes
            if (updateData.quantity || updateData.unit_price) {
            updateData.total_price = 
                (updateData.quantity || stock.quantity) * 
                (updateData.unit_price || stock.unit_price);
            }

            await stock.update(updateData, { transaction });
            await transaction.commit();

            return {
            success: true,
            message: 'Stock entry updated successfully',
            data: stock
            };
        } catch (error) {
            await transaction.rollback();
            throw error;
        }
    }

    async remove(invoice_number: string) {
        const transaction = await this.sequelize.transaction();

        try {
            // Find all stock entries with this invoice_number
            const stocks = await Stock.findAll({
                where: { invoice_number },
                transaction
            });

            if (!stocks || stocks.length === 0) {
                throw new NotFoundException(`Stock entries with invoice number ${invoice_number} not found`);
            }

            // Soft delete all matching entries
            await Promise.all(stocks.map(stock => stock.destroy({ transaction })));

            await transaction.commit();

            return {
                success: true,
                message: `All stock entries with invoice number ${invoice_number} soft-deleted successfully`,
                count: stocks.length
            };
        } catch (error) {
            await transaction.rollback();
            throw error;
        }
    }
    async recover(invoice_number: string) {
        const transaction = await this.sequelize.transaction();

        try {
            // Find all soft-deleted stock entries with this invoice_number
            const stocks = await Stock.findAll({
                where: { 
                    invoice_number,
                    deletedAt: { [Op.ne]: null } // Only find deleted records
                },
                paranoid: false, // Include soft-deleted records
                transaction
            });

            if (!stocks || stocks.length === 0) {
                throw new NotFoundException(
                    `No deleted stock entries found with invoice number ${invoice_number}`
                );
            }

            // Restore all matching entries
            await Promise.all(
                stocks.map(stock => stock.restore({ transaction }))
            );

            await transaction.commit();

            return {
                success: true,
                message: `Successfully restored ${stocks.length} stock entries with invoice number ${invoice_number}`,
                count: stocks.length
            };
        } catch (error) {
            await transaction.rollback();
            throw error;
        }
    }

    private generateInvoiceNumber(): string {
        const date = new Date();
        const prefix = 'STC';
        const year = date.getFullYear();
        const month = (date.getMonth() + 1).toString().padStart(2, '0');
        const day = date.getDate().toString().padStart(2, '0');
        const randomNum = Math.floor(1000 + Math.random() * 9000);
        return `${prefix}-${day}${month}${year}-${randomNum}`;
    }
    async duplicateStockByInvoice(
        originalInvoiceNumber: string,
        userId: number,
        newOperationType?: 'IN' | 'OUT' | 'ADJUSTMENT',
        newNotes?: string
    ) {
        const transaction = await this.sequelize.transaction();

        try {
            // 1. Find ALL stock entries with the original invoice number
            const originalEntries = await Stock.findAll({
                where: { invoice_number: originalInvoiceNumber },
                transaction
            });

            if (!originalEntries || originalEntries.length === 0) {
                throw new Error(`No stock entries found with invoice number ${originalInvoiceNumber}`);
            }

            // 2. Generate a new invoice number for the duplicated entries
            const newInvoiceNumber = this.generateInvoiceNumber();
            const operationDate = new Date();

            // 3. Create new entries for each found stock record
            const creationPromises = originalEntries.map(async (originalEntry) => {
                const newEntry = {
                    product_id: originalEntry.product_id,
                    user_id: userId,
                    quantity: originalEntry.quantity,
                    unit_price: originalEntry.unit_price,
                    operation_type: newOperationType || originalEntry.operation_type,
                    operation_date: operationDate,
                    invoice_number: newInvoiceNumber,
                    status: true,
                    stock_in: (newOperationType || originalEntry.operation_type) === 'IN' ? operationDate : null,
                    stock_out: (newOperationType || originalEntry.operation_type) === 'OUT' ? operationDate : null,
                    created_at: operationDate,
                    updated_at: operationDate,
                    notes: newNotes || originalEntry.notes
                };

                return Stock.create(newEntry, { transaction });
            });

            // 4. Execute all creations with timeout protection
            const timeoutPromise = new Promise((_, reject) => 
                setTimeout(() => reject(new Error('Database operation timed out')), 10000)
            );

            const createdStocks = await Promise.race([
                Promise.all(creationPromises),
                timeoutPromise
            ]);

            // 5. Update product quantities if operation type affects stock
            if (newOperationType === 'IN' || newOperationType === 'OUT') {
                for (const originalEntry of originalEntries) {
                    const currentProduct = await Product.findOne({
                        where: { id: originalEntry.product_id },
                        transaction
                    });

                    if (!currentProduct) {
                        throw new Error(`Product with id ${originalEntry.product_id} not found`);
                    }

                    let newTotal = currentProduct.total_item;
                    const quantity = originalEntry.quantity;

                    if (newOperationType === 'IN') {
                        newTotal += quantity;
                    } else if (newOperationType === 'OUT') {
                        newTotal -= quantity;
                        if (newTotal < 0) {
                            throw new Error(`Insufficient stock for product ${originalEntry.product_id}`);
                        }
                    }

                    await Product.update(
                        { total_item: newTotal },
                        { 
                            where: { id: originalEntry.product_id },
                            transaction 
                        }
                    );
                }
            }

            await transaction.commit();
            return { 
                success: true, 
                original_invoice: originalInvoiceNumber,
                new_invoice_number: newInvoiceNumber,
            };
        } catch (error) {
            await transaction.rollback();
            throw new Error(`Failed to duplicate stock entries: ${error.message}`);
        }
    }
}