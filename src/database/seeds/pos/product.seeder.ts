import Product from "@app/models/product/product.model";
import ProductType from "@app/models/product/type.model";

export class ProductSeeder {
    public static async seed() {
        try {
            await ProductSeeder.seedProductTypes();
            await ProductSeeder.seedProducts();
        } catch (error) {
            console.error('\x1b[31m\nError seeding products:', error);
        }
    }

    private static async seedProductTypes() {
        try {
            await ProductType.bulkCreate(productSeederData.types);
            console.log('\x1b[32mProduct types inserted successfully.');
        } catch (error) {
            console.error('Error seeding product types:', error);
            throw error;
        }
    }

    private static async seedProducts() {
        try {
            await Product.bulkCreate(productSeederData.products);
            console.log('\x1b[32mProducts inserted successfully.');
        } catch (error) {
            console.error('Error seeding products:', error);
            throw error;
        }
    }
}

// Mock data for products and product types
const productSeederData = {
    types: [
        { name: 'Bakery', image: 'upload/file/c8c9c462-d1d4-40ac-8950-99ce4b93175a' }, 
        { name: 'Dessert', image: 'upload/file/9a5ff703-4c90-42e0-9918-6f1e47a55112' }  
    ],
    products: [
        // Bakery products (type_id: 1)
        {
            code: 'B004',
            type_id: 1,
            name: 'French Baguette',
            unit_price: 1.5,
            image: 'upload/file/f932817f-9acc-4ea3-89a2-104c81e18f91',
            creator_id: 4,
            barcode: Product.generateEAN13(),
            total_item: 40,
        },
        {
            code: 'B003',
            type_id: 1,
            name: 'Whole Wheat Bread',
            unit_price: 2,
            image: 'upload/file/90fd9d58-48dc-4abf-9543-d2ae03c61b99',
            creator_id: 4,
            barcode: Product.generateEAN13(),
            total_item: 35
        },
        {
            code: 'B002',
            type_id: 1,
            name: 'Croissant',
            unit_price: 3.2,
            image: 'upload/file/d12fe544-5892-4fb4-b20e-b6ba2a49ef1f',
            creator_id: 4,
            barcode: Product.generateEAN13(),
            total_item: 32
        },
        {
            code: 'B001',
            type_id: 1,
            name: 'Baguette Sandwich',
            unit_price: 4.1,
            image: 'upload/file/da6cfd40-4364-4ad2-9e30-1fefa70b00bc',
            creator_id: 4,
            barcode: Product.generateEAN13(),
            total_item: 28
        },
        
        // Dessert/cake products (type_id: 2)
        {
            code: 'A001',
            type_id: 2,
            name: 'Chocolate Cake',
            unit_price: 8.6,
            image: 'upload/file/67d21654-8524-42d9-a1d5-c694428fa462',
            creator_id: 4,
            barcode: Product.generateEAN13(),
            total_item: 0
        },
        {
            code: 'A002',
            type_id: 2,
            name: 'Cheesecake',
            unit_price: 5.5,
            image: 'upload/file/000361b4-c9b1-401f-b260-cc49b875af04',
            creator_id: 4,
            barcode: Product.generateEAN13(),
            total_item: 38
        },
        {
            code: 'A003',
            type_id: 2,
            name: 'Muffin',
            unit_price: 3.4,
            image: 'upload/file/ecf9b68d-9521-4b48-8bd6-ef89801504be',
            creator_id: 4,
            barcode: Product.generateEAN13(),
            total_item: 28
        },
        {
            code: 'A004',
            type_id: 2,
            name: 'Cupcake',
            unit_price: 3.6,
            image: 'upload/file/cb065009-de91-4511-a24e-159d67d5fb7f',
            creator_id: 4,
            barcode: Product.generateEAN13(),
            total_item: 37
        },
        {
            code: 'A005',
            type_id: 2,
            name: 'Donut',
            unit_price: 4.5,
            image: 'upload/file/ee5b6d3b-8f0f-49a2-9873-175d20cf75f0',
            creator_id: 4,
            barcode: Product.generateEAN13(),
            total_item: 50
        }
    ]
};
