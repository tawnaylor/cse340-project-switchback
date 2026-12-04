import * as Product from '../models/productModel.js';
import { AppError } from '../utils/AppError.js';

const num = (v) => (v === '' || v == null || !Number.isFinite(Number(v)) ? null : Number(v));

function productFromBody(b) {
  return {
    name: b.name,
    brandId: Number.isInteger(b.brandId) ? b.brandId : null,
    categoryId: b.categoryId,
    description: b.description ?? '',
    priceCents: Math.round(b.price * 100),
    imageUrl: b.imageUrl || null,
    dropMm: num(b.dropMm),
    lugDepthMm: num(b.lugDepthMm),
    weightOz: num(b.weightOz),
  };
}

const editUrl = (id) => `/admin/products/${id}/edit`;

export async function list(req, res) {
  res.render('admin/products', { title: 'Products', products: await Product.adminList() });
}

export function showNew(req, res) {
  res.render('admin/product-form', { title: 'New product' });
}

export async function create(req, res) {
  const id = await Product.create(productFromBody(req.body), req.body.terrainIds ?? []);
  req.flash('success', 'Product created. Add sizes below.');
  res.redirect(editUrl(id));
}

export function showEdit(req, res) {
  res.render('admin/product-form', { title: 'Edit product' });
}

export async function update(req, res) {
  await Product.update(req.params.id, productFromBody(req.body), req.body.terrainIds ?? []);
  req.flash('success', 'Product updated.');
  res.redirect(editUrl(req.params.id));
}

export async function toggle(req, res) {
  const value = await Product.toggle(req.params.id, req.params.which);
  if (value === null) throw new AppError('We could not find that product.', 404);
  req.flash('success', req.params.which === 'active' ? (value ? 'Product is visible.' : 'Product hidden.') : (value ? 'Product is featured.' : 'Product unfeatured.'));
  res.redirect('/admin/products');
}

export async function remove(req, res) {
  const deleted = await Product.remove(req.params.id);
  if (!deleted) throw new AppError('We could not find that product.', 404);
  req.flash('success', 'Product deleted.');
  res.redirect('/admin/products');
}

async function ownVariant(req) {
  const variant = await Product.findVariant(req.params.variantId);
  if (!variant || variant.product_id !== req.params.id) throw new AppError('We could not find that size.', 404);
  return variant;
}

export async function addVariant(req, res) {
  try {
    await Product.addVariant(req.params.id, req.body.size, req.body.stock);
    req.flash('success', 'Size added.');
  } catch (err) {
    if (err.code !== '23505') throw err;
    req.flash('error', 'That size already exists for this product.');
  }
  res.redirect(editUrl(req.params.id));
}

export async function updateStock(req, res) {
  const variant = await ownVariant(req);
  await Product.setStock(variant.id, req.body.stock);
  req.flash('success', 'Stock updated.');
  res.redirect(editUrl(req.params.id));
}

export async function deleteVariant(req, res) {
  const variant = await ownVariant(req);
  await Product.deleteVariant(variant.id);
  req.flash('success', 'Size removed.');
  res.redirect(editUrl(req.params.id));
}
