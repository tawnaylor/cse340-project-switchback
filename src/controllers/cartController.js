import * as Order from '../models/orderModel.js';
import { AppError } from '../utils/AppError.js';
import { MAX_QTY } from '../config/constants.js';

// Reads the session cart, re-prices it from the database, and drops anything gone or sold out.
async function buildLines(req) {
  const cart = req.session.cart ?? [];
  const rows = await Order.getVariantsForCart(cart.map((i) => i.variantId));
  const byId = new Map(rows.map((r) => [r.id, r]));

  const lines = [];
  for (const item of cart) {
    const v = byId.get(item.variantId);
    if (!v || !v.is_active) continue;
    const quantity = Math.min(item.quantity, v.stock);
    if (quantity < 1) continue;
    lines.push({ ...v, quantity, lineTotal: v.price_cents * quantity });
  }
  req.session.cart = lines.map((l) => ({ variantId: l.id, quantity: l.quantity }));
  return { lines, total: lines.reduce((sum, l) => sum + l.lineTotal, 0) };
}

export async function show(req, res) {
  const { lines, total } = await buildLines(req);
  res.render('cart/index', { title: 'Your cart', lines, total });
}

export async function add(req, res) {
  const { variantId, quantity } = req.body;
  const [v] = await Order.getVariantsForCart([variantId]);
  if (!v || !v.is_active) throw new AppError('That item is not available.', 404);
  if (v.stock < 1) {
    req.flash('error', 'That size is sold out.');
    return res.redirect(`/products/${v.product_id}`);
  }

  const cart = (req.session.cart ??= []);
  const existing = cart.find((i) => i.variantId === variantId);
  const wanted = Math.min((existing?.quantity ?? 0) + quantity, MAX_QTY, v.stock);
  if (existing) existing.quantity = wanted;
  else cart.push({ variantId, quantity: wanted });

  req.flash('success', `${v.name} added to your cart.`);
  res.redirect('/cart');
}

export function update(req, res) {
  const { variantId, quantity } = req.body;
  const cart = req.session.cart ?? [];
  const item = cart.find((i) => i.variantId === variantId);
  if (item) {
    if (quantity === 0) req.session.cart = cart.filter((i) => i !== item);
    else item.quantity = quantity;
  }
  res.redirect('/cart');
}

export function remove(req, res) {
  req.session.cart = (req.session.cart ?? []).filter((i) => i.variantId !== req.body.variantId);
  res.redirect('/cart');
}

export async function showCheckout(req, res) {
  const { lines, total } = await buildLines(req);
  if (!lines.length) return res.redirect('/cart');
  res.render('cart/checkout', {
    title: 'Checkout',
    lines,
    total,
    values: { shippingName: `${req.user.first_name} ${req.user.last_name}` },
  });
}

export async function placeOrder(req, res) {
  const cart = req.session.cart ?? [];
  if (!cart.length) throw new AppError('Your cart is empty.', 400);

  try {
    const orderId = await Order.create({
      userId: req.user.id,
      name: req.body.shippingName,
      address: req.body.shippingAddress,
      items: [...cart].sort((a, b) => a.variantId - b.variantId),
    });
    req.session.cart = [];
    req.flash('success', `Order #${orderId} placed. Thank you!`);
    res.redirect(`/account/orders/${orderId}`);
  } catch (err) {
    if (err.status === 409) {
      req.flash('error', err.message);
      return res.redirect('/cart');
    }
    throw err;
  }
}
