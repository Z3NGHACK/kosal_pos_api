import { RoleEnum } from "@app/enums/role.enum";

import Role from "src/app/models/user/role.model";
import UserRoles from "src/app/models/user/user_roles.model";
import User from "src/app/models/user/user.model";

export class UserSeeder {

    public static seed = async () => {
        try {
            // Ensure shops exist first so we can link users to them
            // (In a real runner, order matters. Here we assume ShopSeeder ran or we do it inline)
            // For this snippet, we will modify the data to include shop_id if available.
            
            await UserSeeder.seedRoles();
            await UserSeeder.seedUsers();
            await UserSeeder.seedUserRoles();

        } catch (error) {
            console.error('\x1b[31m\nError seeding user:', error);
            throw error; // Re-throw to stop process
        }
    }

    private static async seedRoles() {
        try {
            await Role.bulkCreate(data.roles);
            console.log('\x1b[32mRoles data inserted successfully.');
        } catch (error) {
            console.error('\x1b[31m\nError seeding roles:', error);
            throw error;
        }
    }

    private static async seedUsers() {
        try {
            // NOTE: I added shop_id: 1 and 2 to users here to demonstrate the relationship.
            // You should fetch these IDs dynamically or hardcode known IDs after Shop seeder runs.
            await User.bulkCreate(data.users);
            console.log('\x1b[32mUsers data inserted successfully.');
        } catch (error) {
            console.error('Error seeding users:', error);
            throw error;
        }
    }

    private static async seedUserRoles() {
        try {
            await UserRoles.bulkCreate(data.user_roles);
            console.log('\x1b[32mUser Roles data inserted successfully.');
        } catch (error) {
            console.error('Error seeding user roles:', error);
            throw error;
        }
    }
}

const data = {
    roles: [
        { name: 'Admin', slug: 'admin' }, 
        { name: 'Cashier', slug: 'cashier' },
        { name: 'Customer', slug: 'customer' },
        { name: 'Driver', slug: 'driver' }
    ],
    users: [

        //ID: 1 - Admin (No specific shop, or assign to Main HQ)
        {
            name: 'Keo Kosal',
            phone: '0123456789',
            email: 'keokosal@gmail.com',
            password: '123456',
            avatar: 'upload/file/f4f415a4-caad-4483-ad3d-4a4c1cefb2b0',
            creator_id: 1,
            shop_id: 1, // Assigned to Shop 1 for example
            created_at: new Date(),
            updated_at: new Date(),
        },
        //ID: 2 - Cashier at Shop 1
        {
            name: 'Chea Senghak',
            phone: '011650802',
            email: 'cheasenghak@gmail.com',
            password: '123456',
            avatar: 'upload/file/86619a45-01cf-4d77-8132-539096bf799d',
            creator_id: 1,
            shop_id: 1,
            created_at: new Date(),
            updated_at: new Date(),
        },
        //ID: 3 - Cashier at Shop 2
        {
            name: 'Sok Sophan',
            phone: '085998299',
            email: 'soksophan@gmail.com',
            password: '123456',
            avatar: 'upload/file/f4f415a4-caad-4483-ad3d-4a4c1cefb2b0',
            creator_id: 1,
            shop_id: 2,
            created_at: new Date(),
            updated_at: new Date(),
        },
   ],
    user_roles: [
        { user_id: 1, role_id: 1, added_id: 1, created_at: new Date(), is_default: true}, // Admin
        { user_id: 2, role_id: 2, added_id: 1, created_at: new Date(), is_default: true}, // Cashier
        { user_id: 3, role_id: 2, added_id: 1, created_at: new Date(), is_default: true}, // Cashier
    ],
};



// import { RoleEnum } from "@app/enums/role.enum";

// import Role from "src/app/models/user/role.model";
// import UserRoles from "src/app/models/user/user_roles.model";
// import User from "src/app/models/user/user.model";

// export class UserSeeder {

//     public static seed = async () => {
//         try {
            
//             await UserSeeder.seedRoles();
//             await UserSeeder.seedUsers();
//             await UserSeeder.seedUserRoles();

//         } catch (error) {
//             // console.error('\x1b[31m\nError seeding data user:', error);
//         }
//     }

//     private static async seedRoles() {
//         try {
            
//             await Role.bulkCreate(data.roles);
//             console.log('\x1b[32mRoles data inserted successfully.');

//         } catch (error) {

//             console.error('\x1b[31m\nError seeding roles:', error);
//             throw error;

//         }
//     }

//     private static async seedUsers() {
//         try {
//             await User.bulkCreate(data.users);
//             console.log('\x1b[32mUsers data inserted successfully.');
//         } catch (error) {
//             console.error('Error seeding users:', error);
//             throw error;
//         }
//     }

//     private static async seedUserRoles() {
//         try {
//             await UserRoles.bulkCreate(data.user_roles);
//             console.log('\x1b[32mUser Roles data inserted successfully.');
//         } catch (error) {
//             console.error('Error seeding user roles:', error);
//             throw error;
//         }
//     }

// }

// // Mock-data
// const data = {
//     roles: [
//         { name: 'Admin', slug: 'admin' }, 
//         { name: 'Cashier', slug: 'cashier' },
//         { name: 'Customer', slug: 'customer' },
//         { name: 'Driver', slug: 'driver' }
//     ],
//     users: [
//         //ID: 1 - Roeun Sophat
//         {
//             name: 'Sok Sophan',
//             phone: '085998299',
//             email: 'soksophan@gmail.com',
//             password: '123456',
//             avatar: 'upload/file/f4f415a4-caad-4483-ad3d-4a4c1cefb2b0',
//             creator_id: 1,
//             created_at: new Date(),
//             updated_at: new Date(),
//         },
//         //ID: 2 - Choeng Kimlay
//         {
//             name: 'Choeng Kimlay',
//             phone: '0889566930',
//             email: 'choengkimlay@gmail.com',
//             password: '123456',
//             avatar: 'upload/file/93279d0a-ac8f-4703-a54c-62e413955526',
//             creator_id: 1,
//             created_at: new Date(),
//             updated_at: new Date(),
//         },
//         //ID: 3 - Leng Sokchhay
//         {
//             name: 'Leng Sokchhay',
//             phone: '012894154',
//             email: 'lengsokchhay@gmail.com',
//             password: '123456',
//             avatar: 'upload/file/6ec5a2fd-6cca-4334-8d1e-1ddc78544c1b',
//             creator_id: 1,
//             created_at: new Date(),
//             updated_at: new Date(),
//         },
//         //ID: 4 - Chea Senghak
//         {
//             name: 'Chea Senghak',
//             phone: '011650802',
//             email: 'cheasenghak@gmail.com',
//             password: '123456',
//             avatar: 'upload/file/86619a45-01cf-4d77-8132-539096bf799d',
//             creator_id: 1,
//             created_at: new Date(),
//             updated_at: new Date(),
//         },
//         //ID: 5 - Chuen Chihay
//         {
//             name: 'Chuen Chihay',
//             phone: '011111111',
//             email: 'chuenchihay@gmail.com',
//             password: '123456',
//             avatar: 'upload/file/9c7552b7-527d-4b10-b549-07d5e45fb3fd',
//             creator_id: 1,
//             created_at: new Date(),
//             updated_at: new Date(),
//             address: '548 Market Street, Suite 200 San Francisco, CA 94104 United States',
//             store_name: 'Donut king'
//         },
//         //ID: 6 - Hou Mengly
//         {
//             name: 'Hou Mengly',
//             phone: '022222222',
//             email: 'houmengly@gmail.com',
//             password: '123456',
//             avatar: 'upload/file/76e16353-38fd-4e8e-badc-7dbda8bcd8b8',
//             creator_id: 1,
//             created_at: new Date(),
//             updated_at: new Date(),
//             address: '1247 Willowbrook Avenue Los Angeles, CA 90001 United States',
//             store_name: 'Premium donut'
//         },
//         //ID: 7 - Eng Sokchheng
//         {
//             name: 'Hai Kimsreng',
//             phone: '033333333',
//             email: 'haikimsreng@gmail.com',
//             password: '123456',
//             avatar: 'upload/file/2163d4c9-6f8f-4932-bc97-10699fa23a9d',
//             creator_id: 1,
//             created_at: new Date(),
//             updated_at: new Date(),
//         },
//         //ID: 8 - Chan Suvannet
//         {
//             name: 'Chan Suvannet',
//             phone: '044444444',
//             email: 'chansuvannet@gmail.com',
//             password: '123456',
//             avatar: 'upload/file/da863cda-871c-4bcd-9fc9-911f62f16d12',
//             creator_id: 1,
//             created_at: new Date(),
//             updated_at: new Date(),
//         },
//         //ID: 9 - Mr Sam khann
//         {
//             name: 'Sam Khann',
//             phone: '055555555',
//             email: 'mr.samkhann@gmail.com',
//             password: '123456',
//             avatar: 'upload/file/31f0e99e-c3bd-4107-a2f0-a8c910574ad1',
//             creator_id: 1,
//             created_at: new Date(),
//             updated_at: new Date(),
//         },
//         //ID: 10 - Phannarak
//         {
//             name: 'Phannarak',
//             phone: '066666666',
//             email: 'phannarak@gmail.com',
//             password: '123456',
//             avatar: 'upload/file/d2b3c9d0-8019-4fe3-9ff0-8c36ca08ee15',
//             creator_id: 1,
//             created_at: new Date(),
//             updated_at: new Date(),
//         },
//     ],
//     user_roles: [
//         { user_id   : 1, role_id: RoleEnum.ADMIN,       added_id: 1, created_at: new Date(), is_default: true },
//         { user_id   : 1, role_id: RoleEnum.CASHIER,     added_id: 1, created_at: new Date()},
//         { user_id   : 2, role_id: RoleEnum.CASHIER,     added_id: 1, created_at: new Date(), is_default: true },
//         { user_id   : 3, role_id: RoleEnum.CASHIER,     added_id: 1, created_at: new Date(), is_default: true },

//         { user_id   : 4, role_id: RoleEnum.CASHIER,     added_id: 1, created_at: new Date()},
//         { user_id   : 4, role_id: RoleEnum.ADMIN,       added_id: 1, created_at: new Date(), is_default: true },

//         { user_id   : 5, role_id: RoleEnum.CUSTOMER,    added_id: 4, created_at: new Date(), is_default: true},
//         { user_id   : 6, role_id: RoleEnum.CUSTOMER,    added_id: 4, created_at: new Date(), is_default: true },
//         { user_id   : 7, role_id: RoleEnum.DELIVERER,      added_id: 4, created_at: new Date(), is_default: true },
//         { user_id   : 8, role_id: RoleEnum.DELIVERER,      added_id: 4, created_at: new Date(), is_default: true },

//         { user_id   : 9, role_id: RoleEnum.ADMIN,       added_id: 1, created_at: new Date(), is_default: true },
//         { user_id   : 9, role_id: RoleEnum.CASHIER,     added_id: 1, created_at: new Date()},

//         { user_id   : 10, role_id: RoleEnum.ADMIN,       added_id: 1, created_at: new Date(), is_default: true },
//         { user_id   : 10, role_id: RoleEnum.CASHIER,     added_id: 1, created_at: new Date()},

//     ],
// };

