import Product from '@app/models/product/product.model';
import Shop from '@app/models/product/shop.model';
import Stock from '@app/models/product/stock.model';
import ProductType from '@app/models/product/type.model';
import User from '@app/models/user/user.model';
import { FileService } from '@app/services/file.service';
import sequelizeConfig from '@config/sequelize.config';
import { Sequelize, Op, Transaction, QueryTypes } from 'sequelize';


export interface ShopWithStats {
    id: number;
    name: string;
    address?: string;
    phone?: string;
    created_at: Date;
    updated_at: Date;
    total_products: number;          // Total products in catalog (all shops)
    total_instock_products: number;   // Products that have stock in this shop
    total_quantity: number;           // Total quantity of stock in this shop
}
// Define interface for shop detail response
export interface ShopDetailResponse {
    shop: {
        id: number;
        name: string;
        address?: string;
        phone?: string;
        created_at: Date;
        updated_at: Date;
    };
    productTypes: Array<{
        id: number;
        name: string;
        products: Array<{
            id: number;
            type_id: number;
            name: string;
            image?: string;
            unit_price?: number;
            code: string;
            barcode: string;
            total_item: number;
        }>;
    }>;
}

// Define interface for transfer request
export interface TransferProductRequest {
    productId: number;
    fromShopId: number;
    toShopId: number;
    quantity: number;
    userId: number;
    notes?: string;
}



export class ShopService {
    private sequelize: Sequelize;

    constructor(private readonly fileService: FileService) {
        this.sequelize = new Sequelize(sequelizeConfig);
    }

    async setUp() {
        return;
    }
    
    // ==================== 1. LIST ALL SHOPS (Admin) ====================
    async getAllShops(search?: string): Promise<{ data: ShopWithStats[] }> {
        try {
            const whereClause: any = {};

            if (search) {
                whereClause[Op.or] = [
                    { name: { [Op.iLike]: `%${search}%` } },
                    { address: { [Op.iLike]: `%${search}%` } },
                ];
            }

            const shops = await Shop.findAll({
                where: whereClause,
                attributes: ['id', 'name', 'address', 'phone', 'created_at', 'updated_at'],
                order: [['name', 'ASC']],
                raw: true
            });

            if (shops.length === 0) {
                return { data: [] };
            }

            // Get total count of all products - NO deleted_at filter since your model doesn't have it
            const totalProductsCount = await Product.count();
            
            console.log('Total products count:', totalProductsCount);

            const shopIds = shops.map(s => s.id);

            // Get stock summary for all shops in one query
            const stockSummaries = await Stock.findAll({
                attributes: [
                    'shop_id',
                    [Sequelize.fn('COUNT', Sequelize.fn('DISTINCT', Sequelize.col('product_id'))), 'distinct_products'],
                    [Sequelize.fn('SUM', 
                        Sequelize.literal(`CASE 
                            WHEN operation_type = 'IN' THEN quantity 
                            WHEN operation_type IN ('OUT', 'ADJUSTMENT', 'TRANSFER') THEN -quantity 
                            ELSE 0 
                        END`)), 'total_qty']
                ],
                where: {
                    shop_id: { [Op.in]: shopIds }
                },
                group: ['shop_id'],
                raw: true
            }) as any[];

            // Create a map of shop_id to its stats
            const statsMap = new Map();
            stockSummaries.forEach(summary => {
                statsMap.set(summary.shop_id, {
                    total_instock_products: Number(summary.distinct_products) || 0,
                    total_quantity: Number(summary.total_qty) || 0
                });
            });

            // Build the response
            const shopsWithStats: ShopWithStats[] = shops.map(shop => {
                const stats = statsMap.get(shop.id);
                return {
                    id: shop.id,
                    name: shop.name,
                    address: shop.address,
                    phone: shop.phone,
                    created_at: shop.created_at,
                    updated_at: shop.updated_at,
                    total_products: totalProductsCount,
                    total_instock_products: stats?.total_instock_products || 0,
                    total_quantity: stats?.total_quantity || 0
                };
            });

            return { data: shopsWithStats };
            
        } catch (error) {
            console.error('Error in getAllShops:', error);
            throw new Error(`Failed to fetch shops: ${error.message}`);
        }
    }


        // ==================== 2. VIEW SHOP DETAIL ====================
    async getShopDetail(shopId: number, search?: string) {
        const shop = await Shop.findByPk(shopId, {
            attributes: ['id', 'name', 'address', 'phone', 'created_at', 'updated_at'],
            raw: true
        });

        if (!shop) {
            throw new Error('Shop not found');
        }

        const productWhere: any = {};
        if (search) {
            productWhere[Op.or] = [
                { name: { [Op.iLike]: `%${search}%` } },
                { code: { [Op.iLike]: `%${search}%` } },
                { barcode: { [Op.iLike]: `%${search}%` } },
            ];
        }

        // Get total count of all products in the system
        const totalProductsCount = await Product.count({
            where: { deleted_at: null }
        });

        // Get Product Types with Products
        const productTypes = await ProductType.findAll({
            attributes: ['id', 'name'],
            include: [
                {
                    model: Product,
                    attributes: ['id', 'type_id', 'name', 'image', 'unit_price', 'code', 'barcode'],
                    where: productWhere,
                    required: false,
                },
            ],
            order: [['name', 'ASC']],
        });

        // Calculate current stock quantity for this specific shop
        const allProductIds: number[] = [];
        productTypes.forEach((type: any) => {
            if (type.products && type.products.length) {
                type.products.forEach((product: any) => {
                    allProductIds.push(product.id);
                });
            }
        });

        let shopStockMap: Record<number, number> = {};
        let productsWithStockCount = 0;

        if (allProductIds.length > 0) {
            const stocks = await Stock.findAll({
                attributes: [
                    'product_id',
                    [Sequelize.fn('SUM', 
                        Sequelize.literal(`CASE 
                            WHEN operation_type = 'IN' THEN quantity 
                            WHEN operation_type IN ('OUT', 'ADJUSTMENT', 'TRANSFER') THEN -quantity 
                            ELSE 0 
                        END`)), 'current_qty']
                ],
                where: {
                    product_id: { [Op.in]: allProductIds },
                    shop_id: shopId
                },
                group: ['product_id'],
                raw: true
            });

            stocks.forEach((s: any) => {
                const qty = Number(s.current_qty || 0);
                shopStockMap[s.product_id] = qty;
                if (qty > 0) {
                    productsWithStockCount++;
                }
            });
        }

        // Format response
        const dataFormat = productTypes.map((type: any) => {
            const products = (type.products || []).map((product: any) => {
                const currentQty = shopStockMap[product.id] || 0;
                return {
                    id: product.id,
                    type_id: product.type_id,
                    name: product.name,
                    image: product.image,
                    unit_price: product.unit_price,
                    code: product.code,
                    barcode: product.barcode,
                    total_item: currentQty,
                    in_stock: currentQty > 0
                };
            });

            return {
                id: type.id,
                name: type.name,
                products: products
            };
        });

        // Calculate total quantity across all products
        const totalQuantity = Object.values(shopStockMap).reduce((sum, qty) => sum + qty, 0);

        return {
            shop: {
                ...shop,
                stats: {
                    total_products: totalProductsCount,
                    products_with_stock: productsWithStockCount,
                    products_without_stock: totalProductsCount - productsWithStockCount,
                    total_quantity: totalQuantity
                }
            },
            productTypes: dataFormat
        };
    }

    // ==================== 3. CREATE SHOP ====================
    async createShop(data: { name: string; address?: string; phone?: string }) {
        const shop = await Shop.create({
            name: data.name,
            address: data.address,
            phone: data.phone,
        });

        return { success: true, data: shop };
    }

    // ==================== 4. UPDATE SHOP ====================
    async updateShop(shopId: number, data: { name?: string; address?: string; phone?: string }) {
        const shop = await Shop.findByPk(shopId);

        if (!shop) {
            throw new Error('Shop not found');
        }

        await shop.update({
            name: data.name ?? shop.name,
            address: data.address ?? shop.address,
            phone: data.phone ?? shop.phone,
        });

        return { success: true, data: shop };
    }

    // ==================== 5. DELETE SHOP ====================
    async deleteShop(shopId: number) {
        const shop = await Shop.findByPk(shopId);

        if (!shop) {
            throw new Error('Shop not found');
        }

        // Prevent delete if shop still has stock or users
        const hasStock = await Stock.count({ where: { shop_id: shopId } });
        const hasUsers = await User.count({ where: { shop_id: shopId } });
        
        if (hasStock > 0) {
            throw new Error('Cannot delete shop that still has stock records');
        }
        if (hasUsers > 0) {
            throw new Error('Cannot delete shop that still has users');
        }

        await shop.destroy(); // soft delete

        return { success: true, message: 'Shop deleted successfully' };
    }

    // ==================== 6. TRANSFER PRODUCT BETWEEN SHOPS ====================
    async transferProduct(data: {
        productId: number;
        fromShopId: number;
        toShopId: number;
        quantity: number;
        userId: number;
        notes?: string;
    }) {
        const transaction = await this.sequelize.transaction();

        try {
            const { productId, fromShopId, toShopId, quantity, userId, notes } = data;

            if (quantity <= 0) {
                throw new Error('Quantity must be greater than 0');
            }

            if (fromShopId === toShopId) {
                throw new Error('Cannot transfer to the same shop');
            }

            // Check if source and destination shops exist
            const [fromShop, toShop] = await Promise.all([
                Shop.findByPk(fromShopId),
                Shop.findByPk(toShopId)
            ]);

            if (!fromShop) throw new Error('Source shop not found');
            if (!toShop) throw new Error('Destination shop not found');

            // Check if product exists
            const product = await Product.findByPk(productId);
            if (!product) throw new Error('Product not found');

            // Calculate current stock in source shop (only IN and OUT operations, not TRANSFER)
            const currentStockResult = await Stock.findAll({
                attributes: [
                    [Sequelize.fn('SUM', 
                        Sequelize.literal(`CASE 
                            WHEN operation_type = 'IN' THEN quantity 
                            WHEN operation_type = 'OUT' THEN -quantity 
                            WHEN operation_type = 'ADJUSTMENT' THEN -quantity
                            ELSE 0 
                        END`)), 'current_qty']
                ],
                where: {
                    product_id: productId,
                    shop_id: fromShopId
                },
                raw: true,
                transaction
            });

            const currentQty = Number((currentStockResult[0] as any)?.current_qty || 0);

            if (currentQty < quantity) {
                throw new Error(`Insufficient stock. Available: ${currentQty}, Requested: ${quantity}`);
            }

            // Get unit price from product
            const unitPrice = product.unit_price || 0;

            // Create OUT record for source shop (use OUT operation type, not TRANSFER)
            const outStock = await Stock.create({
                product_id: productId,
                shop_id: fromShopId,
                user_id: userId,
                quantity: quantity,
                unit_price: unitPrice,
                total_price: unitPrice * quantity,
                operation_type: 'OUT', // Use OUT instead of TRANSFER
                operation_date: new Date(),
                notes: notes || `Transfer to shop ${toShopId}`,
                status: true
            }, { transaction });

            // Create IN record for destination shop (use IN operation type, not TRANSFER)
            const inStock = await Stock.create({
                product_id: productId,
                shop_id: toShopId,
                user_id: userId,
                quantity: quantity,
                unit_price: unitPrice,
                total_price: unitPrice * quantity,
                operation_type: 'IN', // Use IN instead of TRANSFER
                operation_date: new Date(),
                notes: notes || `Transfer from shop ${fromShopId}`,
                status: true
            }, { transaction });

            await transaction.commit();

            return {
                success: true,
                data: {
                    fromShop: fromShopId,
                    toShop: toShopId,
                    product: product.name,
                    quantity: quantity,
                    fromStockRecord: outStock,
                    toStockRecord: inStock
                },
                message: `Successfully transferred ${quantity} units of ${product.name} from shop ${fromShopId} to shop ${toShopId}`
            };

        } catch (error) {
            await transaction.rollback();
            throw error;
        }
    }



    // ==================== 7. GET TRANSFER HISTORY (Fixed with correct table names) ====================
async getTransferHistory(
    shopId?: number,
    productId?: number,
    startDate?: Date,
    endDate?: Date
) {
    try {
        let sql = `
            SELECT 
                s.id,
                s.product_id,
                s.shop_id as from_shop_id,
                s.quantity,
                s.operation_date,
                s.user_id,
                s.notes,
                p.id as product_id,
                p.name as product_name,
                p.code as product_code,
                p.barcode as product_barcode,
                from_shop.id as from_shop_id_val,
                from_shop.name as from_shop_name,
                from_shop.address as from_shop_address,
                u.id as user_id_val,
                u.name as user_name,
                u.email as user_email
            FROM stock s
            INNER JOIN product p ON s.product_id = p.id
            INNER JOIN shops from_shop ON s.shop_id = from_shop.id
            LEFT JOIN "user" u ON s.user_id = u.id
            WHERE s.operation_type = 'OUT'
            AND s.notes LIKE '%Transfer to shop%'
        `;
        
        const replacements: any = {};
        
        if (productId) {
            sql += ` AND s.product_id = :productId`;
            replacements.productId = productId;
        }
        
        if (startDate && endDate) {
            sql += ` AND s.operation_date BETWEEN :startDate AND :endDate`;
            replacements.startDate = startDate;
            replacements.endDate = endDate;
        } else if (startDate) {
            sql += ` AND s.operation_date >= :startDate`;
            replacements.startDate = startDate;
        } else if (endDate) {
            sql += ` AND s.operation_date <= :endDate`;
            replacements.endDate = endDate;
        }
        
        sql += ` ORDER BY s.operation_date DESC`;
        
        const transfers = await this.sequelize.query(sql, {
            replacements,
            type: QueryTypes.SELECT
        }) as any[];
        
        // Format transfers and get destination shop info
        const formattedTransfers = [];
        
        for (const transfer of transfers) {
            // Extract destination shop ID from notes
            const toShopMatch = transfer.notes?.match(/Transfer to shop (\d+)/);
            const toShopId = toShopMatch ? parseInt(toShopMatch[1]) : null;
            
            let toShop = null;
            if (toShopId) {
                const toShopResult = await Shop.findByPk(toShopId, {
                    attributes: ['id', 'name', 'address'],
                    raw: true
                });
                toShop = toShopResult;
            }
            
            formattedTransfers.push({
                id: transfer.id,
                product: {
                    id: transfer.product_id,
                    name: transfer.product_name,
                    code: transfer.product_code,
                    barcode: transfer.product_barcode
                },
                quantity: transfer.quantity,
                date: transfer.operation_date,
                fromShop: {
                    id: transfer.from_shop_id,
                    name: transfer.from_shop_name,
                    address: transfer.from_shop_address
                },
                toShop: toShop,
                user: transfer.user_id_val ? {
                    id: transfer.user_id_val,
                    name: transfer.user_name,
                    email: transfer.user_email
                } : null,
                notes: transfer.notes,
                operation_type: 'OUT'
            });
        }
        
        // If shopId filter is provided, filter by either fromShop or toShop
        let filteredTransfers = formattedTransfers;
        if (shopId) {
            filteredTransfers = formattedTransfers.filter(transfer => {
                return transfer.fromShop?.id === shopId || transfer.toShop?.id === shopId;
            });
        }
        
        return {
            data: filteredTransfers
        };
        
    } catch (error) {
        console.error('Error in getTransferHistory:', error);
        throw new Error(`Failed to get transfer history: ${error.message}`);
    }
}
    
}