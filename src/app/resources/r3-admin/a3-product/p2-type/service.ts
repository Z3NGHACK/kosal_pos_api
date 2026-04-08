// ===========================================================================>> Core Library
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

// ===========================================================================>> Third party Library
import { Op, Sequelize } from "sequelize";

// ===========================================================================>> Custom Library
import { FileService } from "@app/services/file.service";
import Product from "@app/models/product/product.model";
import ProductType from "@app/models/product/type.model";
import { CreateProductTypeDto, UpdateProductTypeDto } from "./dto";
import SubTypeProduct from "@app/models/product/sub_type.model";

@Injectable()
export class ProductTypeService {
  constructor(private readonly fileService: FileService) {}

  // ==========================================>> get data
  async getData(){

    try {

      const data = await ProductType.findAll({
        attributes: [  "id", "name",  "image", "created_at", [Sequelize.fn("COUNT", Sequelize.col("products.id")), "n_of_products"]],
        include: [
          {
            model: Product,
            attributes: [], // We don't need any product attributes, just the count
          },
        ],
        group: ["ProductType.id"], // Group by the ProductType id
        order: [["name", "ASC"]], // Order by name
      });

      return {
        data: data
      }; 

    } catch (error) {

      throw new BadRequestException('admin/product/type/getData', error);
    }

    
  }

  // ==========================================>> create
  async create(
    body: CreateProductTypeDto
  ): Promise<{ data: ProductType; message: string }> {
    const checkExistName = await ProductType.findOne({
      where: { name: body.name },
    });
    if (checkExistName) {
      throw new BadRequestException("Name already used!");
    }
    const result = await this.fileService.uploadBase64Image(
      "product",
      body.image
    );
    if (result.error) {
      throw new BadRequestException(result.error);
    }
    // Replace base64 string by file URI from FileService
    body.image = result.file.uri;

    const productType = await ProductType.create({
      name: body.name,
      image: body.image,
    });

    const dataFormat = {
      data: productType,
      message: "Product type has been created.",
    } as { data: ProductType; message: string };

    return dataFormat;
  }

  // ==========================================>> update
  async update(
    body: UpdateProductTypeDto,
    id: number
  ): Promise<{ data: ProductType; message: string }> {
    const checkExist = await ProductType.findByPk(id);
    if (!checkExist) {
      throw new BadRequestException("No data in system!");
    }

    // Check if image is provided and is a base64 string
    if (body.image && this.isBase64(body.image)) {
      const result = await this.fileService.uploadBase64Image(
        "product",
        body.image
      );
      if (result.error) {
        throw new BadRequestException(result.error);
      }
      body.image = result.file.uri;
    } else if (body.image === null || body.image === undefined) {
      // Keep existing image if not provided in update
      body.image = checkExist.image;
    }
    // If body.image is a string (existing URI), it will be used as-is

    const checkExistName = await ProductType.findOne({
      where: {
        id: { [Op.not]: id },
        name: body.name,
      },
    });
    if (checkExistName) {
      throw new BadRequestException("Name already used!");
    }

    await ProductType.update(body, {
      where: { id: id },
    });

    const dataFormat = {
      data: await ProductType.findByPk(id, {
        attributes: ["id", "name", "image", "updated_at"],
      }),
      message: "Product type has been updated successfully.",
    } as { data: ProductType; message: string };
    return dataFormat;
  }

  // Helper method to check if string is base64
  private isBase64(str: string): boolean {
    try {
      return btoa(atob(str)) === str;
    } catch (err) {
      return false;
    }
  }

  // ==========================================>> delete
  async delete(id: number): Promise<{ message: string }> {
    try {
      // Check if there are associated products
      const productsCount = await Product.count({
        where: {
          type_id: id,
        },
      });

      if (productsCount > 0) {
        throw new BadRequestException(
          "Cannot delete. Products are associated with this ProductType."
        );
      }

      // No associated products, proceed with deletion
      const rowsAffected = await ProductType.destroy({
        where: {
          id: id,
        },
      });

      if (rowsAffected === 0) {
        throw new NotFoundException("Products type not found.");
      }

      return { message: "Data has been deleted successfully." };
    } catch (error) {
      throw new BadRequestException(
        error.message ?? "Something went wrong!. Please try again later.",
        "Error Delete"
      );
    }
  }

  async getSubData() {
      try {
          const shops = await SubTypeProduct.findAll({
              attributes: ["id", "name", "image", "created_at", "updated_at"],
              include: [
                  {
                      model: Product,
                      attributes: ["id"],        // Only need count
                      required: false,
                      where: {                   // Optional: only count active products if you want
                          // is_active: true     // add this column later if needed
                      }
                  }
              ],
              order: [
                  ["name", "ASC"]               // Just sort by shop name
              ]
          });

          // Transform data to include product count per shop
          const result = shops.map(shop => {
              const plainShop = shop.get({ plain: true });

              return {
                  ...plainShop,
                  product_count: shop.products ? shop.products.length : 0,
                  // Removed product_type because shops are no longer linked to types
              };
          });

          // Optional: Get total statistics
          const totals = {
              total_products: await Product.count(),
              total_shops: await SubTypeProduct.count(),
              total_types: await ProductType.count()
          };

          return {
              data: result,
              meta: {
                  ...totals,
                  count: result.length
              }
          };

      } catch (error) {
          console.error('Error in getSubData:', error);
          throw new BadRequestException('Failed to fetch shop data', error.message);
      }
  }
  async createSub(data: {
    name: string;
    image?: string;
    product_type_id: number;
  }): Promise<any> {
    const result = await this.fileService.uploadBase64Image(
      "product",
      data.image
    );
    if (result.error) {
      throw new BadRequestException(result.error);
    }
    data.image = result.file.uri;
    const subType = await SubTypeProduct.create({
      name: data.name,
      image: data.image,
      // product_type_id: data.product_type_id
    });
    return subType;
  }
  async findSubById(id: number){
     const data = await SubTypeProduct.findByPk(id);
    return data;
  }
  // Update sub product type by ID
  async updateSub(id: number, data: Partial<{ name: string; image: string; product_type_id: number }>): Promise<SubTypeProduct | null> {
    const subType = await SubTypeProduct.findByPk(id);
    if (!subType) return null;
    if (data.image) {
      const result = await this.fileService.uploadBase64Image(
        "product",
        data.image
      );
      if (result.error) {
        throw new BadRequestException(result.error);
      }
      // Replace base64 string by file URI from FileService
      data.image = result.file.uri;
    } else {
      data.image = undefined;
    }

    await subType.update(data);
    return subType;
  }

  // Soft delete sub product type by ID
  async deleteSub(id: number): Promise<boolean> {
    const subType = await SubTypeProduct.findByPk(id);
    if (!subType) return false;

    await subType.destroy();
    return true;
  }


}
