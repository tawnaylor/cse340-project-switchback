import * as Product from '../models/productModel.js';
import * as Terrain from '../models/terrainModel.js';
import { AppError } from '../utils/AppError.js';

export async function loadProductForm(req, res, next) {
  const [brands, categories, terrains] = await Promise.all([
    Product.listBrands(), Product.listCategories(), Terrain.listAll(),
  ]);
  Object.assign(res.locals, { brands, categories, terrains, formAction: req.originalUrl, isEdit: Boolean(req.params.id) });

  if (req.params.id) {
    const product = await Product.findById(req.params.id);
    if (!product) throw new AppError('We could not find that product.', 404);
    res.locals.product = product;
    res.locals.variants = await Product.getVariants(product.id);
    res.locals.values = {
      name: product.name,
      brandId: product.brand_id,
      categoryId: product.category_id,
      description: product.description,
      price: (product.price_cents / 100).toFixed(2),
      imageUrl: product.image_url ?? '',
      dropMm: product.drop_mm ?? '',
      lugDepthMm: product.lug_depth_mm ?? '',
      weightOz: product.weight_oz ?? '',
      terrainIds: await Product.getTagIds(product.id),
    };
  }
  next();
}
