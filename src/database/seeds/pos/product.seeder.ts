import Product from "@app/models/product/product.model";
import SubTypeProduct from "@app/models/product/sub_type.model";
import ProductType from "@app/models/product/type.model";
import sequelizeConfig from "@config/sequelize.config";
import { Sequelize, Transaction } from 'sequelize';

export class ProductSeeder {
    public static async seed() {
        const sequelize = new Sequelize(sequelizeConfig);
        const transaction = await sequelize.transaction();

        try {
            // 1. Seed Product Types
            const productTypes = await ProductType.bulkCreate(
                productSeederData.types.map(({ name, image }) => ({ name, image })),
                { transaction, returning: true }
            );

            // 2. Seed Sub Types (build with correct product_type_id)
            const subTypesToInsert = productSeederData.sub_types.map(st => ({
                ...st,
                product_type_id: productTypes.find(pt => pt.name === (st.product_type_name || ""))?.id
            }));

            // If your sub_types don't have product_type_name, map by index or adjust as needed
            // Here, let's assume you add product_type_name to each sub_type in your seed data

            const subTypes = await SubTypeProduct.bulkCreate(subTypesToInsert, { transaction, returning: true });

            // 3. Map sub type names to IDs
            const subTypeNameToId: Record<string, number> = {};
            subTypes.forEach(st => { subTypeNameToId[st.name] = st.id; });

            // 4. Build products with correct type_id and sub_type_id
            const productsToInsert = productSeederData.products.map(p => ({
                ...p,
                type_id: productTypes.find(pt => pt.name === (p.type_name || ""))?.id,
                sub_type_id: subTypeNameToId[p.sub_type_name || ""]
            }));

            await Product.bulkCreate(productsToInsert, { transaction });
            await transaction.commit();
            console.log('\x1b[32mProduct seeding completed successfully.');
        } catch (error) {
            await transaction.rollback();
            console.error('\x1b[31m\nError seeding products:', error);
            throw error;
        }
    }
}

// Example seed data structure
const productSeederData = {
    types: [
        { name: 'Bakery', image: 'upload/file/c8c9c462-d1d4-40ac-8950-99ce4b93175a' },
        { name: 'Dessert', image: 'upload/file/9a5ff703-4c90-42e0-9918-6f1e47a55112' }
    ],
    sub_types: [
        { name: 'Japanese', product_type_name: 'Bakery', image: 'upload/file/c8c9c462-d1d4-40ac-8950-99ce4b93175a' },
        { name: 'French', product_type_name: 'Bakery', image: 'upload/file/9a5ff703-4c90-42e0-9918-6f1e47a55112' },
    ],
    products: [
        {
            code: 'B004',
            type_name: 'Bakery',
            name: 'French Baguette',
            unit_price: 1.5,
            image: 'upload/file/f932817f-9acc-4ea3-89a2-104c81e18f91',
            creator_id: 4,
            barcode: Product.generateEAN13(),
            total_item: 40,
            sub_type_name: 'French'
        },
        {
            code: 'B003',
            type_name: 'Bakery',
            name: 'Whole Wheat Bread',
            unit_price: 2,
            image: 'upload/file/90fd9d58-48dc-4abf-9543-d2ae03c61b99',
            creator_id: 4,
            barcode: Product.generateEAN13(),
            total_item: 35,
            sub_type_name: 'Japanese'
        },
        {
            code: 'B002',
            type_name: 'Bakery',
            name: 'Croissant',
            unit_price: 3.2,
            image: 'upload/file/d12fe544-5892-4fb4-b20e-b6ba2a49ef1f',
            creator_id: 4,
            barcode: Product.generateEAN13(),
            total_item: 32,
            sub_type_name: 'French'
        },
        {
            code: 'B001',
            type_name: 'Bakery',
            name: 'Baguette Sandwich',
            unit_price: 4.1,
            image: 'upload/file/da6cfd40-4364-4ad2-9e30-1fefa70b00bc',
            creator_id: 4,
            barcode: Product.generateEAN13(),
            total_item: 28,
            sub_type_name: 'French'
        },
        
        // Dessert/cake products (type_id: 2)
        {
            code: 'A001',
            type_name: 'Dessert',
            name: 'Chocolate Cake',
            unit_price: 8.6,
            image: 'upload/file/67d21654-8524-42d9-a1d5-c694428fa462',
            creator_id: 4,
            barcode: Product.generateEAN13(),
            total_item: 0,
            sub_type_name: 'Japanese'
        },
        {
            code: 'A002',
            type_name: 'Dessert',
            name: 'Cheesecake',
            unit_price: 5.5,
            image: 'upload/file/000361b4-c9b1-401f-b260-cc49b875af04',
            creator_id: 4,
            barcode: Product.generateEAN13(),
            total_item: 38,
            sub_type_name: 'French'
        },
        {
            code: 'A003',
            type_name: 'Dessert',
            name: 'Muffin',
            unit_price: 3.4,
            image: 'upload/file/ecf9b68d-9521-4b48-8bd6-ef89801504be',
            creator_id: 4,
            barcode: Product.generateEAN13(),
            total_item: 28,
            sub_type_name: 'French'
        },
        {
            code: 'A004',
            type_name: 'Dessert',
            name: 'Cupcake',
            unit_price: 3.6,
            image: 'upload/file/cb065009-de91-4511-a24e-159d67d5fb7f',
            creator_id: 4,
            barcode: Product.generateEAN13(),
            total_item: 37,
            sub_type_name: 'Japanese'
        },
        {
            code: 'A005',
            type_name: 'Dessert',
            name: 'Donut',
            unit_price: 4.5,
            image: 'upload/file/ee5b6d3b-8f0f-49a2-9873-175d20cf75f0',
            creator_id: 4,
            barcode: Product.generateEAN13(),
            total_item: 50,
            sub_type_name: 'French'
        }
    ]
};
