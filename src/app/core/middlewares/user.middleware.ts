import { RoleEnum } from '@app/enums/role.enum';
import { ForbiddenException, Injectable, NestMiddleware, UnauthorizedException } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';

@Injectable()
export class UserMiddleware implements NestMiddleware {
    use(req: Request, res: Response, next: NextFunction) {
        const userRoles = res.locals.userRoles as { id: RoleEnum; is_default: boolean }[] | undefined;

        if (!userRoles || userRoles.length === 0) {
            throw new UnauthorizedException('Unauthorized: No roles found.');
        }

        // Check if user has any of the allowed roles
        const allowedRoles = [RoleEnum.CASHIER, RoleEnum.CUSTOMER, RoleEnum.DELIVERER];
        const userRole = userRoles.find(role => allowedRoles.includes(role.id));

        if (userRole) {
            res.locals.roleId = userRole.id; // Store the specific role ID
            userRole.is_default = true;
            next();
        } else {
            throw new ForbiddenException('Access denied. You do not have the required permissions to access this route.');
        }
    }
}
