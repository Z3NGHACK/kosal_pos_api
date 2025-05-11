// ===========================================================================>> Core Library
import { Routes } from '@nestjs/core';

// ===========================================================================>> Custom Library
import { OrderModule } from './c1-order/module';
import { SaleModule } from './c2-sale/module';
import { CustomerModule } from './c3-customer/module';
import { DeliverModule } from './c4-deliverer/module';

export const cashierRoutes: Routes = [
    {
        path: 'ordering',
        module: OrderModule
    },
    {
        path: 'sales',
        module: SaleModule
    },
    
    {
        path: 'customer',
        module: CustomerModule
    },
    {
        path: 'deliver',
        module: DeliverModule
    },
];