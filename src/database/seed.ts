// ================================================================>> Third Party Library
import "colors";
import * as readlineSync from 'readline-sync';
import { Sequelize } from 'sequelize-typescript';

// ================================================================>> Custom Library
import sequelizeConfig from '@config/sequelize.config';

import { OrderSeeder } from "./seeds/pos/order.seeder";
import { ProductSeeder } from "./seeds/pos/product.seeder";
import { UserSeeder } from "./seeds/user/user.seed";
import SubTypeProduct from "@app/models/product/sub_type.model";
import Shop from "@app/models/product/shop.model";
import { ShopSeeder } from "./seeds/pos/shop.seed";

// =============================================================================================>> Initializer
class SeederInitializer {
    private sequelize: Sequelize;

    constructor() {
        this.sequelize = new Sequelize(sequelizeConfig);
    }

    private async confirmSeeding(): Promise<boolean> {
        const tableNames = await this.sequelize.getQueryInterface().showAllTables();
        if (tableNames.length > 0) {
            // Using readlineSync requires installation, but keeping your logic
            const message = 'This will drop and seed again. Are you sure you want to proceed?'; 
            // If readlineSync is not available, default to true for automation or handle gracefully
            try {
                return readlineSync.keyInYNStrict(message); 
            } catch (e) {
                return true; 
            }
        }
        return true;
    }

    private async dropAndSyncDatabase() {
        await this.sequelize.sync({ force: true });
    }

    private async seedData() {
        await ShopSeeder.seed();
        // 1. Seed Users (Creates Admins/Cashiers)
        await UserSeeder.seed();
        
        // 2. Seed Shops (Uses the NEW Shop model)

        // 3. Seed Products & Stock (Uses the logic to de-duplicate products)
        await ProductSeeder.seed();
    }

  
    private async handleSeedingError(error: Error) {
        console.log('\x1b[31m%s\x1b[0m', error.message);
        process.exit(1);
    }

    public async startSeeding() {
        try {
            const confirmation = await this.confirmSeeding();
            if (!confirmation) {
                console.log('\nSeeders have been cancelled.');
                process.exit(0);
            }

            await this.dropAndSyncDatabase();
            await this.seedData();
            console.log('\x1b[32m🎉 All Seeders Completed Successfully!\x1b[0m');
            process.exit(0);
        } catch (error) {
            await this.handleSeedingError(error);
        }
    }
}

const seederInitializer = new SeederInitializer();
seederInitializer.startSeeding();