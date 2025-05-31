// ===========================================================================>> Core Library
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';

// ============================================================================>> Third Party Library
import { col, literal, Op, OrderItem } from 'sequelize';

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
export type Orders = Fn | Col | Literal | OrderItem[];

@Injectable()
export class ProductService {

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


            if(params?.sub_type){
                where["sub_type_id"] = params.sub_type;
            }

            
            if(params?.creator){
                where["creator_id"] = params.creator;
            }
    
            // const sortFieldProcessed = params?.sort_by || 'id'; // Default sorting by 'id'
            // const sortOrderProcessed = ['ASC', 'DESC'].includes((params?.order || 'DESC').toUpperCase())
            //     ? params?.order.toUpperCase()
            //     : 'DESC';
    
            const sort: Orders = [];
            let additionalWhere: any = {};
    
            // switch (sortFieldProcessed) {
            //     // case 'type_id':
            //     //     sort.push([col('type_id'), sortOrderProcessed]);
            //     //     break;
            //     case 'name':
            //         sort.push([col('name'), sortOrderProcessed]);
            //         break;
            //     case 'unit_price':
            //         sort.push([col('unit_price'), sortOrderProcessed]);
            //         break;
            //     case 'total_sale':
            //         sort.push([literal('"total_sale"'), sortOrderProcessed]);
            //         break;
            //     default:
            //         sort.push([sortFieldProcessed, sortOrderProcessed]);
            //         break;
            // }
    
            // Retrieve products with associated product types and users
            const { rows, count } = await Product.findAndCountAll({
                attributes: [
                    'id',
                    'code',
                    'name',
                    'image',
                    'unit_price',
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
                distinct: true, //  unique rows are counted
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
            attributes: ['id', 'receipt_number', 'total_price', 'platform', 'ordered_at'],
            include: [
                {
                    model: OrderDetails,
                    where: where,
                    attributes: ['id', 'unit_price', 'qty'],
                    include: [
                        {
                            model: Product,
                            attributes: ['id', 'name', 'code', 'image'],
                            include: [{ model: ProductType, attributes: ['name'] }],
                        },
                    ],
                },
                { model: User, attributes: ['id', 'avatar', 'name'] },
            ],
            order: [['ordered_at', 'DESC']],
            limit: 10,
        });
        return { data: data };
    }

    // Method to create a new product
    async create(body: CreateProductDto, creator_id: number): Promise<{ data: Product, message: string }> {
        // Check if the product code already exists
        const checkExistCode = await Product.findOne({
            where: { code: body.code }
        });
        if (checkExistCode) {
            throw new BadRequestException('This code already exists in the system.');
        }

        // Check if the product name already exists
        const checkExistName = await Product.findOne({
            where: { name: body.name }
        });
        if (checkExistName) {
            throw new BadRequestException('This name already exists in the system.');
        }

        const result = await this.fileService.uploadBase64Image('product', body.image);
        if (result.error) {
            throw new BadRequestException(result.error);
        }
        // Replace base64 string by file URI from FileService
        body.image = result.file.uri;

        // Create the new product
        const product = await Product.create({
            ...body,
            creator_id,
            barcode: Product.generateEAN13()
        });
        const data = await Product.findByPk(product.id, {
            attributes: ['id', 'code', 'name', 'image', 'unit_price', 'created_at',
                [literal(`(SELECT COUNT(*) FROM order_details AS od WHERE od.product_id = "Product"."id" )`),
                    'total_sale',],'sub_type_id'],
            include: [
                {
                    model: ProductType,
                    attributes: ['id', 'name']
                },
                {
                    model: SubTypeProduct,
                    attributes: ['id', 'name'],
                    include: [{
                        model: ProductType,
                        attributes: ['id', 'name']
                    }]
                },
                {
                    model: OrderDetails,
                    as: 'pod',
                    attributes: [],
                },
                {
                    model: User,
                    attributes: ['id', 'name', 'avatar'],
                }
            ],
        });
        return {
            data: data,
            message: 'Product has been created.'
        };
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

}
