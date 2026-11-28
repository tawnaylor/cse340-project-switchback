import bcrypt from 'bcryptjs';
import * as Order from '../models/orderModel.js';
import * as User from '../models/userModel.js';
import * as Registration from '../models/registrationModel.js';
import { AppError } from '../utils/AppError.js';

export async function dashboard(req, res) {
  const [orders, registrations] = await Promise.all([
    Order.listForUser(req.user.id),
    Registration.listForUser(req.user.id),
  ]);
  res.render('account/dashboard', { title: 'My account', orders: orders.slice(0, 5), registrations });
}

// Someone else's order looks exactly like a missing one (404).
export async function showOrder(req, res) {
  const order = await Order.findById(req.params.id);
  if (!order || order.user_id !== req.user.id) throw new AppError('We could not find that order.', 404);
  const [items, history] = await Promise.all([Order.getItems(order.id), Order.getHistory(order.id)]);
  res.render('account/order', { title: `Order #${order.id}`, order, items, history });
}

export function settings(req, res) {
  res.render('account/settings', { title: 'Account settings' });
}

export async function updateName(req, res) {
  await User.updateName(req.user.id, req.body.firstName, req.body.lastName);
  req.flash('success', 'Name updated.');
  res.redirect('/account/settings');
}

export async function updatePassword(req, res) {
  const { currentPassword, newPassword } = req.body;
  const hash = await User.getPasswordHash(req.user.id);
  if (!hash || !(await bcrypt.compare(currentPassword, hash))) {
    req.flash('error', 'Your current password is incorrect.');
    return res.redirect('/account/settings');
  }
  await User.updatePassword(req.user.id, await bcrypt.hash(newPassword, 12));
  req.flash('success', 'Password changed.');
  res.redirect('/account/settings');
}
