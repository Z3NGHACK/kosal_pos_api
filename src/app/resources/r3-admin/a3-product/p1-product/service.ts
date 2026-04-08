// ===========================================================================>> Core Library
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';

// ============================================================================>> Third Party Library
import { col, literal, Op, OrderItem, Sequelize, Transaction } from 'sequelize';

// ===========================================================================>> Costom Library
import OrderDetails from '@app/models/order/detail.model';
import Order from '@app/models/order/order.model';
import User from '@app/models/user/user.model';
import { FileService } from 'src/app/services/file.service';
import Product from 'src/app/models/product/product.model';
import ProductType from 'src/app/models/product/type.model';
import { CreateProductDto, UpdateProductDto } from './dto';
import { List } from './interface';
import { Fn, Col, Literal } from 'sequelize/types/utils';
import { of } from 'rxjs';
import SubTypeProduct from '@app/models/product/sub_type.model';
import Stock from '@app/models/product/stock.model';
import Shop from '@app/models/product/shop.model';
export type Orders = Fn | Col | Literal | OrderItem[];

// DTO for Transfer
export class TransferProductDto {
    product_id: number;
    from_shop_id: number;
    to_shop_id: number;
    quantity: number;
}
@Injectable()
export class ProductService {
    private sequelize: Sequelize;

    constructor(private readonly fileService: FileService) { };

    // Method to retrieve the setup data for product types
    async getSetupData(): Promise<any> {
        try {
            const productTypes = await ProductType.findAll({
                attributes: ['id', 'name'],
                include: [{
                    model: SubTypeProduct,
                    attributes: ['id', 'name'],
                    as: 'subTypes'
                }]
            });

            const users = await User.findAll({
                attributes: ['id', 'name'],
            });
            const sub_type = await SubTypeProduct.findAll({
                attributes: ['id', 'name', 'image']
            })

            return {
                productTypes,
                users,
                sub_type
            };
        } catch (error) {
            console.error('Error in setup method:', error);
            return {
                status: 'error',
                message: 'products/setup',
            };
        }
    }

    async getData(
        params?: {
            page: number;
            limit: number;
            key?: string;
            type?: number;
            sub_type?: number;
            creator?: number;
            startDate?: string;
            endDate?: string;
            sort_by?: string;
            order?: string;
        }
    ) {
        try {
            // Calculate offset for pagination
            const offset = (params?.page - 1) * params?.limit;

            const toCambodiaDate = (dateString: string, isEndOfDay = false): Date => {
                const date = new Date(dateString);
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
            const start = params?.startDate ? toCambodiaDate(params.startDate) : null;
            const end = params?.endDate ? toCambodiaDate(params.endDate, true) : null;

            // Construct the `where` clause
            const where: any = {
                ...(params?.key
                    ? {
                        [Op.or]: [
                            { code: { [Op.iLike]: `%${params?.key}%` } },
                            { name: { [Op.iLike]: `%${params?.key}%` } },
                        ],
                    }
                    : {}),
                ...(params.type ? { type_id: Number(params.type) } : {}),
                ...(params.sub_type ? { sub_type_id: Number(params.sub_type) } : {}),
                ...(params.creator ? { creator_id: Number(params.creator) } : {}),
                ...(start && end ? { created_at: { [Op.between]: [start, end] } } : {}),
            };

            if (params?.sub_type) {
                where["sub_type_id"] = params.sub_type;
            }

            if (params?.creator) {
                where["creator_id"] = params.creator;
            }

            const sort: Orders = [];
            let additionalWhere: any = {};

            // Retrieve products with associated product types and users
            const { rows, count } = await Product.findAndCountAll({
                attributes: [
                    'id',
                    'code',
                    'name',
                    'image',
                    'unit_price', // This is treated as the "original price" (e.g., standard or fixed price)
                    'created_at',
                    'total_item',
                    [
                        literal(`(
                        SELECT SUM(qty) 
                        FROM order_details AS od 
                        WHERE od.product_id = "Product"."id"
                        )`),
                        'total_sale',
                    ],
                    [
                        literal(`
                            (SELECT COALESCE(SUM(od.qty * od.selling_price), 0)
                            FROM order_details od 
                            WHERE od.product_id = "Product"."id")
                        `),
                        'total_revenue'
                    ],
                    [
                        literal(`
                            (SELECT COALESCE(SUM(od.qty), 0)
                            FROM order_details od 
                            WHERE od.product_id = "Product"."id")
                        `),
                        'total_qty_sold'
                    ],
                    [
                        literal(`
                            (SELECT s.unit_price
                            FROM stock s
                            WHERE s.product_id = "Product"."id" 
                            AND s.operation_type = 'IN'
                            ORDER BY s.operation_date DESC, s.id DESC
                            LIMIT 1)
                        `),
                        'last_restock_price'
                    ],
                    [
                        literal(`
                            (SELECT s.operation_date
                            FROM stock s
                            WHERE s.product_id = "Product"."id" 
                            AND s.operation_type = 'IN'
                            ORDER BY s.operation_date DESC, s.id DESC
                            LIMIT 1)
                        `),
                        'last_restock_date'
                    ],
                    // Total restock cost (still sum – good for knowing how much was spent overall)
                    [
                        literal(`
                            (SELECT COALESCE(SUM(s.quantity * s.unit_price), 0)
                            FROM stock s
                            WHERE s.product_id = "Product"."id" AND s.operation_type = 'IN')
                        `),
                        'total_restock_cost'
                    ],

                    // Total restock quantity (still sum)
                    [
                        literal(`
                            (SELECT COALESCE(SUM(s.quantity), 0)
                            FROM stock s
                            WHERE s.product_id = "Product"."id" AND s.operation_type = 'IN')
                        `),
                        'total_restock_qty'
                    ],

                    // Current stock value → now using last_restock_price * total_item
                    [
                        literal(`
                            "Product"."total_item" * 
                            COALESCE(
                                (SELECT s.unit_price
                                FROM stock s
                                WHERE s.product_id = "Product"."id" 
                                AND s.operation_type = 'IN'
                                ORDER BY s.operation_date DESC, s.id DESC
                                LIMIT 1),
                                0
                            )
                        `),
                        'current_stock_value'
                    ],

                    // estimated_cogs → total_qty_sold * last_restock_price
                    [
                        literal(`
                            (SELECT COALESCE(SUM(od.qty), 0) 
                            FROM order_details od 
                            WHERE od.product_id = "Product"."id")
                            *
                            COALESCE(
                                (SELECT s.unit_price
                                FROM stock s
                                WHERE s.product_id = "Product"."id" 
                                AND s.operation_type = 'IN'
                                ORDER BY s.operation_date DESC, s.id DESC
                                LIMIT 1),
                                0
                            )
                        `),
                        'estimated_cogs'
                    ],


                    // NEW: Average cost price from stock (price_from_stock, weighted average over all IN operations)
                    [
                        literal(`
                                (SELECT s.unit_price
                                FROM stock s
                                WHERE s.product_id = "Product"."id" 
                                AND s.operation_type = 'IN'
                                ORDER BY s.operation_date DESC, s.id DESC
                                LIMIT 1)
                        `),
                        'average_cost'
                    ],
                    // NEW: Average selling price (weighted average from order details)
                    [
                        literal(`
                            (SELECT COALESCE(SUM(od.qty * od.selling_price) / NULLIF(SUM(od.qty), 0), 0)
                            FROM order_details od
                            WHERE od.product_id = "Product"."id")
                        `),
                        'average_selling_price'
                    ],
                    // NEW: Estimated cost of goods sold (total_qty_sold * average_cost)
                    [
                        literal(`
                            (
                            (SELECT COALESCE(SUM(od.qty), 0)
                            FROM order_details od
                            WHERE od.product_id = "Product"."id")
                            *
                            (SELECT COALESCE(SUM(s.quantity * s.unit_price) / NULLIF(SUM(s.quantity), 0), 0)
                            FROM stock s
                            WHERE s.product_id = "Product"."id" AND s.operation_type = 'IN')
                            )
                        `),
                        'estimated_cogs'
                    ],
                    // NEW: Estimated profit (total_revenue - estimated_cogs)
                    [
                        literal(`
                            (
                            (SELECT COALESCE(SUM(od.qty * od.selling_price), 0)
                            FROM order_details od
                            WHERE od.product_id = "Product"."id")
                            -
                            (
                                (SELECT COALESCE(SUM(od.qty), 0)
                                FROM order_details od
                                WHERE od.product_id = "Product"."id")
                                *
                                (SELECT COALESCE(SUM(s.quantity * s.unit_price) / NULLIF(SUM(s.quantity), 0), 0)
                                FROM stock s
                                WHERE s.product_id = "Product"."id" AND s.operation_type = 'IN')
                            )
                            )
                        `),
                        'estimated_profit'
                    ],
                    // NEW: Current stock value (total_item * average_cost)
                    
                ],
                include: [
                    {
                        model: ProductType,
                        attributes: ['id', 'name'],
                    },
                    {
                        model: OrderDetails,
                        as: 'pod',
                        attributes: [],
                    },
                    {
                        model: User,
                        attributes: ['id', 'name', 'avatar'],
                    },
                ],
                where: { ...where, ...additionalWhere },
                distinct: true, // unique rows are counted
                offset: offset,
                order: sort,
                limit: params?.limit,
            });

            // Calculate the total pages based on the total count
            const totalPages = Math.ceil(count / params?.limit);

            // Format the response data
            const dataFormat: List = {
                status: 'success',
                data: rows,
                pagination: {
                    page: params?.page,
                    limit: params?.limit,
                    totalPage: totalPages,
                    total: count,
                },
            };

            return dataFormat;
        } catch (error) {
            console.error('Error in listing method:', error); // Log the error for debugging
            return {
                status: 'error',
                message: 'products/getData',
            };
        }
    }
    

    async view(product_id: number) {
        const where: any = {
            product_id: product_id,
        };

        const data = await Order.findAll({
            // attributes: ['id', 'receipt_number', 'total_price', 'platform', 'ordered_at'],
            include: [
                {
                    model: OrderDetails,
                    where: where,
                    // attributes: ['id', 'unit_price', 'qty'],
                    include: [
                        {
                            model: Product,
                            // attributes: ['id', 'name', 'code', 'image'],
                            include: [{ model: ProductType, attributes: ['name'] }],
                        },
                    ],
                },
                // { model: User, attributes: ['id', 'avatar', 'name'] },
            ],
            order: [['ordered_at', 'DESC']],
            limit: 10,
        });
        return { data: data };
    }


    async getRestockHistory(productId: number, limit = 20, offset = 0) {
        return await Stock.findAndCountAll({
            where: {
                product_id: productId,
                operation_type: { [Op.in]: ['IN', 'ADJUSTMENT'] }
            },
            attributes: [
                'id',
                'quantity',
                'unit_price',
                'total_price',
                'operation_date',
                'invoice_number',
                'notes',
                'created_at',
                'user_id',
                'shop_id',
                'operation_type',
                'status'  // Add status to show draft/confirmed
            ],
            include: [
                {
                    model: User,
                    attributes: ['id', 'name', 'avatar'],
                    as: 'user',
                },
                {
                    model: Shop,
                    as: 'shop',
                    attributes: ['id', 'name', 'address', 'phone'],
                },
            ],
            order: [['operation_date', 'DESC'], ['id', 'DESC']],
            limit,
            offset,
        });
    }
    // Method to create a new product
    // async create(body: CreateProductDto, creator_id: number): Promise<{ data: Product, message: string }> {
    //     // Check if the product code already exists
    //     const checkExistCode = await Product.findOne({
    //         where: { code: body.code }
    //     });
    //     if (checkExistCode) {
    //         throw new BadRequestException('This code already exists in the system.');
    //     }

    //     // Check if the product name already exists
    //     const checkExistName = await Product.findOne({
    //         where: { name: body.name }
    //     });
    //     if (checkExistName) {
    //         throw new BadRequestException('This name already exists in the system.');
    //     }

    //     const result = await this.fileService.uploadBase64Image('product', body.image);
    //     if (result.error) {
    //         throw new BadRequestException(result.error);
    //     }
    //     // Replace base64 string by file URI from FileService
    //     body.image = result.file.uri;

    //     // Create the new product
    //     const product = await Product.create({
    //         ...body,
    //         creator_id,
    //         barcode: Product.generateEAN13()
    //     });
    //     const data = await Product.findByPk(product.id, {
    //         attributes: ['id', 'code', 'name', 'image', 'unit_price', 'created_at',
    //             [literal(`(SELECT COUNT(*) FROM order_details AS od WHERE od.product_id = "Product"."id" )`),
    //                 'total_sale',],'sub_type_id'],
    //         include: [
    //             {
    //                 model: ProductType,
    //                 attributes: ['id', 'name']
    //             },
    //             {
    //                 model: SubTypeProduct,
    //                 attributes: ['id', 'name'],
    //                 include: [{
    //                     model: ProductType,
    //                     attributes: ['id', 'name']
    //                 }]
    //             },
    //             {
    //                 model: OrderDetails,
    //                 as: 'pod',
    //                 attributes: [],
    //             },
    //             {
    //                 model: User,
    //                 attributes: ['id', 'name', 'avatar'],
    //             }
    //         ],
    //     });
    //     return {
    //         data: data,
    //         message: 'Product has been created.'
    //     };
    // }



    // =============================================================================================>> Create Product
    // In your Product Service
    async create(body: CreateProductDto, creator_id: number, user_shop_id: number) {
        // 1. Check if code exists ONLY in this shop
        const checkExistCode = await Product.findOne({
            where: { 
                code: body.code,
                sub_type_id: user_shop_id // Check against current user's shop
            }
        });
        if (checkExistCode) {
            throw new BadRequestException('This code already exists in your shop.');
        }

        // 2. Create product linking to the Shop
        const product = await Product.create({
            ...body,
            sub_type_id: user_shop_id, // Assign product to the shop
            creator_id,
            barcode: Product.generateEAN13()
        });

        return { data: product, message: 'Product created.' };
    }

    async transferProduct(transferDto: any) {
        const { product_code, from_shop_id, to_shop_id, quantity } = transferDto;

        const transaction = await Product.sequelize.transaction();

        try {
            // 1. Find Product in Source Shop
            const sourceProduct = await Product.findOne({
                where: { 
                    code: product_code, 
                    sub_type_id: from_shop_id 
                },
                transaction,
                lock: transaction.LOCK.UPDATE
            });

            if (!sourceProduct) throw new BadRequestException('Product not found in source shop.');
            if ((sourceProduct.total_item || 0) < quantity) throw new BadRequestException('Insufficient stock.');

            // 2. Find or Create Product in Target Shop
            const [targetProduct, created] = await Product.findOrCreate({
                where: { 
                    code: product_code, 
                    sub_type_id: to_shop_id 
                },
                defaults: {
                    // Copy details from source to target if creating new
                    name: sourceProduct.name,
                    type_id: sourceProduct.type_id,
                    code: sourceProduct.code,
                    unit_price: sourceProduct.unit_price,
                    image: sourceProduct.image,
                    sub_type_id: to_shop_id,
                    total_item: 0,
                    discount: sourceProduct.discount,
                    barcode: sourceProduct.barcode,
                    creator_id: sourceProduct.creator_id // Or an Admin ID
                },
                transaction
            });

            // 3. Update Quantities
            const newSourceQty = (sourceProduct.total_item || 0) - quantity;
            const newTargetQty = (targetProduct.total_item || 0) + quantity;

            await sourceProduct.update({ total_item: newSourceQty }, { transaction });
            await targetProduct.update({ total_item: newTargetQty }, { transaction });

            // (Optional) Create a Stock log record here...

            await transaction.commit();
            return { message: created ? 'Product created in target shop and transferred.' : 'Transferred successfully.' };

        } catch (error) {
            await transaction.rollback();
            throw error;
        }
    }


    // Method to update an existing product
    async update(body: UpdateProductDto, id: number): Promise<{ data: Product, message: string }> {
        const product = await Product.findByPk(id);
        if (!product) {
            throw new BadRequestException('Product not found');
        }

        // Check for duplicate code/name
        const [checkExistCode, checkExistName] = await Promise.all([
            body.code ? Product.findOne({ where: { id: { [Op.not]: id }, code: body.code } }) : Promise.resolve(null),
            body.name ? Product.findOne({ where: { id: { [Op.not]: id }, name: body.name } }) : Promise.resolve(null)
        ]);

        if (checkExistCode) throw new BadRequestException('Code already exists');
        if (checkExistName) throw new BadRequestException('Name already exists');

        // Prepare update data
        const updateData: Partial<Product> = {
            ...body,
            image: undefined // Default to no image change
        };

        // Handle image update if provided
        if (body.image) {
            if (body.image.startsWith('data:image/')) {
                // New base64 image
                const result = await this.fileService.uploadBase64Image('product', body.image);
                if (result.error) throw new BadRequestException(result.error);
                updateData.image = result.file.uri;
            } else if (body.image.startsWith('upload/file/')) {
                // Existing file path - no change needed
                updateData.image = body.image;
            } else {
                throw new BadRequestException('Invalid image format');
            }
        }

        await product.update(updateData);

        const updatedProduct = await Product.findByPk(id, {
            attributes: ['id', 'code', 'name', 'image', 'unit_price', 'created_at',
                [literal(`(SELECT COUNT(*) FROM order_details WHERE product_id = "Product"."id")`), 'total_sale']],
            include: [
                { model: ProductType, attributes: ['id', 'name'] },
                { model: User, attributes: ['id', 'name', 'avatar'] }
            ]
        });

        return {
            data: updatedProduct,
            message: 'Product updated successfully'
        };
    }

    // Method to delete a product by ID
    async delete(id: number): Promise<{ message: string }> {
        try {
            // Attempt to delete the product
            const rowsAffected = await Product.destroy({
                where: {
                    id: id
                }
            });

            // Check if the product was found and deleted
            if (rowsAffected === 0) {
                throw new NotFoundException('Product not found.');
            }

            return { message: 'This product has been deleted successfully.' };
        } catch (error) {
            // Handle any errors during the delete operation
            throw new BadRequestException(error.message ?? 'Something went wrong! Please try again later.', 'Error Delete');
        }
    }



    // Add this method to your ShopService or StockService

    /**
     * Reverse/Correct stock entries when wrong quantity was entered
     * @param params - Correction parameters
     * @returns Success message with details
     */
    async correctStockQuantity(params: {
        productId: number;
        shopId: number;
        currentQuantity: number; // The actual quantity that should be in stock
        reason: string;
        userId: number;
        notes?: string;
    }) {
        const transaction = await this.sequelize.transaction();

        try {
            const { productId, shopId, currentQuantity, reason, userId, notes } = params;

            // 1. Get current stock calculation (only confirmed transactions)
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
                    product_id: productId,
                    shop_id: shopId
                },
                raw: true,
                transaction
            });

            const actualCurrentQty = Number((stockSummary as any)?.current_qty || 0);
            
            // 2. Calculate the difference
            const difference = currentQuantity - actualCurrentQty;
            
            if (difference === 0) {
                throw new Error('No correction needed. Current quantity matches the target quantity.');
            }

            // 3. Generate correction ID for grouping
            const correctionId = this.generateCorrectionId();
            
            // 4. Create adjustment record (always confirmed)
            const adjustmentQuantity = Math.abs(difference);
            
            // Get product details for price
            const product = await Product.findByPk(productId, { transaction });
            if (!product) {
                throw new Error('Product not found');
            }
            
            const unitPrice = product.unit_price || 0;
            
            // Create adjustment stock record (confirmed immediately)
            const adjustmentRecord = await Stock.create({
                product_id: productId,
                shop_id: shopId,
                user_id: userId,
                quantity: adjustmentQuantity,
                unit_price: unitPrice,
                total_price: unitPrice * adjustmentQuantity,
                operation_type: 'ADJUSTMENT',
                operation_date: new Date(),
                invoice_number: correctionId,
                notes: `Stock correction: ${reason}. Original: ${actualCurrentQty}, Target: ${currentQuantity}. ${notes || ''}`,
                status: true // Adjustments are confirmed immediately
            }, { transaction });
            
            // 5. Update global product total_item
            const globalProduct = await Product.findOne({
                where: { id: productId },
                attributes: ['total_item'],
                transaction
            });
            
            let newGlobalTotal = globalProduct?.total_item || 0;
            
            if (difference > 0) {
                // Need to add stock
                newGlobalTotal += adjustmentQuantity;
            } else {
                // Need to remove stock
                newGlobalTotal -= adjustmentQuantity;
            }
            
            await Product.update(
                { total_item: newGlobalTotal },
                { 
                    where: { id: productId },
                    transaction 
                }
            );
            
            await transaction.commit();
            
            return {
                success: true,
                data: {
                    productId,
                    shopId,
                    previousQuantity: actualCurrentQty,
                    newQuantity: currentQuantity,
                    adjustmentType: difference > 0 ? 'IN' : 'OUT',
                    adjustmentQuantity,
                    correctionId,
                    adjustmentRecord
                },
                message: `Successfully corrected stock from ${actualCurrentQty} to ${currentQuantity} (${difference > 0 ? 'added' : 'removed'} ${adjustmentQuantity} units)`
            };
            
        } catch (error) {
            await transaction.rollback();
            throw new Error(`Failed to correct stock: ${error.message}`);
        }
    }

    /**
     * Get stock correction history
     */
    async getCorrectionHistory(
        productId?: number,
        shopId?: number,
        startDate?: Date,
        endDate?: Date
    ) {
        try {
            const whereClause: any = {
                operation_type: 'ADJUSTMENT',
                notes: { [Op.like]: '%Stock correction:%' }
            };
            
            if (productId) {
                whereClause.product_id = productId;
            }
            
            if (shopId) {
                whereClause.shop_id = shopId;
            }
            
            if (startDate && endDate) {
                whereClause.operation_date = {
                    [Op.between]: [startDate, endDate]
                };
            } else if (startDate) {
                whereClause.operation_date = {
                    [Op.gte]: startDate
                };
            } else if (endDate) {
                whereClause.operation_date = {
                    [Op.lte]: endDate
                };
            }
            
            const corrections = await Stock.findAll({
                where: whereClause,
                include: [
                    {
                        model: Product,
                        attributes: ['id', 'name', 'code', 'barcode', 'unit_price']
                    },
                    {
                        model: Shop,
                        attributes: ['id', 'name', 'address']
                    },
                    {
                        model: User,
                        attributes: ['id', 'name', 'username', 'email']
                    }
                ],
                order: [['operation_date', 'DESC']]
            });
            
            return {
                data: corrections.map(correction => ({
                    id: correction.id,
                    product: correction.product,
                    shop: correction.shop,
                    quantity: correction.quantity,
                    operation_type: correction.operation_type,
                    date: correction.operation_date,
                    user: correction.user,
                    notes: correction.notes,
                    invoice_number: correction.invoice_number,
                    unit_price: correction.unit_price,
                    total_price: correction.total_price
                }))
            };
            
        } catch (error) {
            console.error('Error getting correction history:', error);
            throw new Error(`Failed to get correction history: ${error.message}`);
        }
    }

    /**
     * Generate correction ID
     */
    private generateCorrectionId(): string {
        const prefix = 'CORR';
        const timestamp = Date.now().toString();
        const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
        return `${prefix}_${timestamp}_${random}`;
    }
}
