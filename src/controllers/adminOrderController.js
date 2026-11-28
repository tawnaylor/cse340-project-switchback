import { matchedData } from 'express-validator';
import * as Order from '../models/orderModel.js';
import * as User from '../models/userModel.js';
import { ORDER_STATUSES, ORDER_TRANSITIONS } from '../config/constants.js';
import { AppError } from '../utils/AppError.js';

export async function list(req, res) {
  const { status } = matchedData(req, { locations: ['query'] });
  const filter = ORDER_STATUSES.includes(status) ? status : '';
  res.render('admin/orders', { title: 'Orders', orders: await Order.listAll(filter), filter, statuses: ORDER_STATUSES });
}

export async function show(req, res) {
  const order = await Order.findById(req.params.id);
  if (!order) throw new AppError('We could not find that order.', 404);
  const [items, history, customer] = await Promise.all([
    Order.getItems(order.id),
    Order.getHistory(order.id),
    order.user_id ? User.findById(order.user_id) : null,
  ]);
  res.render('admin/order', { title: `Order #${order.id}`, order, items, history, customer, next: ORDER_TRANSITIONS[order.status] });
}

export async function changeStatus(req, res) {
  await Order.updateStatus(req.params.id, req.body.status, req.user.id, req.body.note || null);
  req.flash('success', 'Order status updated.');
  res.redirect(`/admin/orders/${req.params.id}`);
}
