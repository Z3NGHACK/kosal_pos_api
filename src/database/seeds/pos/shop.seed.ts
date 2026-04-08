import Shop from "@app/models/product/shop.model";

export class ShopSeeder {
    public static async seed() {
        try {
            const shops = [
                { name: 'Shop Phnom Penh 1', address: 'Phnom Penh', phone: '012345678' },
                { name: 'Shop Phnom Penh 2', address: 'Phnom Penh', phone: '012345679' },
                // Add more if needed
            ];

            await Shop.bulkCreate(shops, { 
                ignoreDuplicates: true 
            });
            
            console.log('\x1b[32mShops seeded successfully.\x1b[0m');
        } catch (error) {
            console.error('\x1b[31mError seeding shops:\x1b[0m', error);
            throw error;
        }
    }
}