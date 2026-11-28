import * as Review from '../models/reviewModel.js';
import * as Product from '../models/productModel.js';
import { AppError } from '../utils/AppError.js';

// Every review action goes through here, so ownership is checked each time.
async function loadOwned(req) {
  const review = await Review.findById(req.params.id);
  if (!review) throw new AppError('We could not find that review.', 404);
  if (review.user_id !== req.user.id) throw new AppError('You can only change your own reviews.', 403);
  return review;
}

export async function create(req, res) {
  const product = await Product.findById(req.params.id);
  if (!product || !product.is_active) throw new AppError('We could not find that product.', 404);

  const { rating, title, body } = req.body;
  try {
    await Review.create({ productId: product.id, userId: req.user.id, rating, title, body });
    req.flash('success', 'Thanks for your review!');
  } catch (err) {
    if (err.code !== '23505') throw err; // one review per product per user
    req.flash('error', 'You already reviewed this product. Edit your review instead.');
  }
  res.redirect(`/products/${product.id}#reviews`);
}

export async function showEdit(req, res) {
  const review = await loadOwned(req);
  res.render('reviews/edit', { title: 'Edit review', review });
}

export async function update(req, res) {
  const review = await loadOwned(req);
  const { rating, title, body } = req.body;
  await Review.update(review.id, { rating, title, body });
  req.flash('success', 'Review updated.');
  res.redirect(`/products/${review.product_id}#reviews`);
}

export async function remove(req, res) {
  const review = await loadOwned(req);
  await Review.remove(review.id);
  req.flash('success', 'Review deleted.');
  res.redirect(`/products/${review.product_id}#reviews`);
}
