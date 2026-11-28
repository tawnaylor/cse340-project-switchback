import { matchedData } from 'express-validator';
import * as Product from '../models/productModel.js';
import * as Terrain from '../models/terrainModel.js';
import * as Review from '../models/reviewModel.js';
import { AppError } from '../utils/AppError.js';
import { PRODUCT_SORTS } from '../config/constants.js';
import { buildPageUrl } from '../utils/pagination.js';

const PER_PAGE = 8;

// GET /products
export async function index(req, res) {
  const valid = matchedData(req, { locations: ['query'] });

  // Second line of defense: only accept the exact types we expect.
  const filters = {
    q: typeof valid.q === 'string' ? valid.q : '',
    category: typeof valid.category === 'string' ? valid.category : '',
    terrain: typeof valid.terrain === 'string' ? valid.terrain : '',
    brandId: Number.isInteger(valid.brand) ? valid.brand : null,
    sort: PRODUCT_SORTS.includes(valid.sort) ? valid.sort : 'newest',
    page: Number.isInteger(valid.page) ? valid.page : 1,
  };

  const [results, categories, brands, terrains] = await Promise.all([
    Product.search({ ...filters, perPage: PER_PAGE }),
    Product.listCategories(),
    Product.listBrands(),
    Terrain.listWithCounts(),
  ]);

  // The filters to keep in pagination links (page itself is added by pageUrl).
  const linkFilters = {
    q: filters.q,
    category: filters.category,
    terrain: filters.terrain,
    brand: filters.brandId ?? '',
    sort: filters.sort === 'newest' ? '' : filters.sort,
  };

  res.render('products/index', {
    title: 'Shop',
    ...results, // products, total, page, totalPages
    filters,
    categories,
    brands,
    terrains,
    pageUrl: buildPageUrl('/products', linkFilters),
  });
}

// GET /products/:id
export async function show(req, res) {
  const product = await Product.findById(req.params.id);
  const isAdmin = req.user?.role === 'admin';
  if (!product || (!product.is_active && !isAdmin)) {
    throw new AppError('We could not find that product.', 404);
  }

  const [variants, reviews] = await Promise.all([
    Product.getVariants(product.id),
    Review.listForProduct(product.id),
  ]);
  const myReview = req.user ? reviews.find((r) => r.user_id === req.user.id) ?? null : null;

  res.render('products/show', {
    title: product.name,
    product,
    variants,
    reviews,
    myReview,
    inStock: variants.some((v) => v.stock > 0),
  });
}
