import Product from "@app/models/product/product.model";
import Shop from "@app/models/product/shop.model";
import Stock from "@app/models/product/stock.model";
import SubTypeProduct from "@app/models/product/sub_type.model";
import ProductType from "@app/models/product/type.model";
import sequelizeConfig from "@config/sequelize.config";
import { Sequelize, Transaction } from 'sequelize';


export class ProductSeeder {
    public static async seed() {
        const sequelize = new Sequelize(sequelizeConfig);
        const transaction = await sequelize.transaction();

        try {
            console.log('Starting product seeding...');

            // 1. Seed Product Types
            const productTypes = await ProductType.bulkCreate(
                productSeederData.types.map(({ name, image }) => ({ 
                    name, 
                    image,
                    is_active: true 
                })),
                { 
                    transaction, 
                    returning: true,
                    ignoreDuplicates: true   
                }
            );

            // 2. Seed SHOPS
            const shops = await Shop.bulkCreate(
                productSeederData.shops.map(shop => ({
                    name: shop.name,
                    image: shop.image || 'upload/file/default.png',
                    address: 'Default Address',
                })), 
                { 
                    transaction, 
                    returning: true,
                    ignoreDuplicates: true
                }
            );

            // Map shop names -> IDs
            const shopNameToId: Record<string, number> = {};
            shops.forEach(shop => {
                shopNameToId[shop.name] = shop.id;
            });

            // 3. Prepare GLOBAL Products & Stock
            const uniqueProductsMap = new Map<string, any>(); // Key: Product Code
            const stockEntries: any[] = [];

            productSeederData.products.forEach(p => {
                if (!uniqueProductsMap.has(p.code)) {
                    const type = productTypes.find(pt => pt.name === p.type_name);
                    if (!type) {
                        console.warn(`⚠️ Type not found: ${p.type_name}`);
                        return;
                    }

                    const productDef = {
                        code: p.code,
                        name: p.name,
                        type_id: type.id,
                        image: p.image,
                        unit_price: p.unit_price,
                        discount: 0,
                        creator_id: p.creator_id || 1,
                        barcode: Product.generateEAN13(), 
                    };
                    uniqueProductsMap.set(p.code, productDef);
                }

                const shopId = shopNameToId[p.shop_name];
                if (!shopId) {
                    console.warn(`⚠️ Shop not found: ${p.shop_name}`);
                    return;
                }

                stockEntries.push({
                    product_code: p.code, 
                    shop_id: shopId,
                    quantity: p.total_item || 10,
                    unit_price: p.unit_price,
                    operation_type: 'IN',
                    operation_date: new Date(),
                });
            });

            // 4. Insert Unique Products
            const createdProducts = await Product.bulkCreate(Array.from(uniqueProductsMap.values()), { 
                transaction,
                ignoreDuplicates: true 
            });

            // Map product codes -> IDs
            const productCodeToId: Record<string, number> = {};
            createdProducts.forEach(p => productCodeToId[p.code] = p.id);

            // ==================================================================================>> FIX HERE
            // Define a specific interface for the creation object to satisfy TypeScript strict types
            interface IStockCreation {
                product_id: number;
                shop_id: number;
                quantity: number;
                unit_price: number;
                operation_type: 'IN' | 'OUT' | 'ADJUSTMENT' | 'TRANSFER';
                operation_date: Date;
                total_price: number;
            }

            const finalStockEntries: IStockCreation[] = stockEntries.map(entry => ({
                product_id: productCodeToId[entry.product_code],
                shop_id: entry.shop_id,
                quantity: entry.quantity,
                unit_price: entry.unit_price,
                operation_type: 'IN', // Now matches the Interface type
                operation_date: entry.operation_date,
                total_price: entry.quantity * entry.unit_price
            }));

            await Stock.bulkCreate(finalStockEntries, { 
                transaction,
                ignoreDuplicates: true
            });

            await transaction.commit();
            console.log('\x1b[32m✅ Product seeding completed! Unique Products + Stock per Shop seeded.\x1b[0m');
        } catch (error) {
            await transaction.rollback();
            console.error('\x1b[31m❌ Error seeding products:', error);
            throw error;
        }
    }
}

// ────────────────────────────────────────────────
//          Electronics Seed Data (2025–2026 realistic)
// ────────────────────────────────────────────────

// =============================================================================================>> Data
const productSeederData = {
    types: [
        { name: 'Smartphones', image: 'upload/file/ee5b6d3b-8f0f-49a2-9873-175d20cf75f0' },
        { name: 'Tablets',     image: 'upload/file/ee5b6d3b-8f0f-49a2-9873-175d20cf75f0' },
        { name: 'Laptops',     image: 'upload/file/ee5b6d3b-8f0f-49a2-9873-175d20cf75f0' },
        { name: 'Accessories', image: 'upload/file/ee5b6d3b-8f0f-49a2-9873-175d20cf75f0' },
    ],
    shops: [
        // { name: 'Shop Phnom Penh 1', image: 'upload/file/ee5b6d3b-8f0f-49a2-9873-175d20cf75f0' },
        // { name: 'Shop Phnom Penh 2', image: 'upload/file/ee5b6d3b-8f0f-49a2-9873-175d20cf75f0' },
        // { name: 'Shop Siem Reap',    image: 'upload/file/ee5b6d3b-8f0f-49a2-9873-175d20cf75f0' },
    ],
    products: [
        // Notice: SP001 is listed for two shops. The Seeder logic above handles this by creating 1 Product and 2 Stock rows.
        {
            code: 'SP001',
            type_name: 'Smartphones',
            shop_name: 'Shop Phnom Penh 1',
            name: 'iPhone 16 Pro Max 256GB Desert Titanium',
            unit_price: 1199.00,
            image: 'upload/file/ee5b6d3b-8f0f-49a2-9873-175d20cf75f0',
            creator_id: 1,
            total_item: 18,
        },
        {
            code: 'SP001', // SAME CODE - This represents the SAME physical product model
            type_name: 'Smartphones',
            shop_name: 'Shop Phnom Penh 2',
            name: 'iPhone 16 Pro Max 256GB Desert Titanium',
            unit_price: 1199.00,
            image: 'upload/file/ee5b6d3b-8f0f-49a2-9873-175d20cf75f0',
            creator_id: 1,
            total_item: 10,
        },
        {
            code: 'SP002',
            type_name: 'Smartphones',
            shop_name: 'Shop Phnom Penh 1',
            name: 'Galaxy S25 Ultra 512GB Titanium Black',
            unit_price: 1299.00,
            image: 'upload/file/ee5b6d3b-8f0f-49a2-9873-175d20cf75f0',
            creator_id: 1,
            total_item: 12,
        },
        {
            code: 'LP001',
            type_name: 'Laptops',
            shop_name: 'Shop Phnom Penh 2',
            name: 'MacBook Pro 16" M4 Pro 512GB',
            unit_price: 2499.00,
            image: 'upload/file/ee5b6d3b-8f0f-49a2-9873-175d20cf75f0',
            creator_id: 1,
            total_item: 7,
        },
        {
            code: 'AC001',
            type_name: 'Accessories',
            shop_name: 'Shop Siem Reap',
            name: 'AirPods Pro 3 (USB-C)',
            unit_price: 249.00,
            image: 'upload/file/ee5b6d3b-8f0f-49a2-9873-175d20cf75f0',
            creator_id: 1,
            total_item: 15,
        },
    ]
};