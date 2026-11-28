import * as User from '../models/userModel.js';
import * as Race from '../models/raceModel.js';
import * as Review from '../models/reviewModel.js';
import * as Admin from '../models/adminModel.js';
import { AppError } from '../utils/AppError.js';

// Admins cannot demote, deactivate, or delete themselves, so the site always has an admin.
function blockSelf(req, action) {
  if (req.params.id === req.user.id) throw new AppError(`You cannot ${action} your own account.`, 400);
}

export async function dashboard(req, res) {
  const stats = await Admin.dashboardStats();
  res.render('admin/dashboard', { title: 'Admin dashboard', stats });
}

export async function users(req, res) {
  const [counts, list] = await Promise.all([User.countByRole(), User.listAll()]);
  res.render('admin/users', { title: 'Users', counts, users: list });
}

export async function updateUserRole(req, res) {
  blockSelf(req, 'change the role of');
  const updated = await User.updateRole(req.params.id, req.body.role);
  if (!updated) throw new AppError('That user does not exist.', 404);
  req.flash('success', 'Role updated.');
  res.redirect('/admin/users');
}

export async function toggleUserActive(req, res) {
  blockSelf(req, 'deactivate');
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError('That user does not exist.', 404);
  await User.setActive(user.id, !user.is_active);
  req.flash('success', user.is_active ? 'Account deactivated.' : 'Account reactivated.');
  res.redirect('/admin/users');
}

export async function deleteUser(req, res) {
  blockSelf(req, 'delete');
  if (!(await User.remove(req.params.id))) throw new AppError('That user does not exist.', 404);
  req.flash('success', 'Account deleted. Their orders and reviews were kept.');
  res.redirect('/admin/users');
}

export async function races(req, res) {
  const list = await Race.listManaged(req.user.id, true);
  res.render('admin/races', { title: 'All races', races: list });
}

export async function reviews(req, res) {
  res.render('admin/reviews', { title: 'Review moderation', reviews: await Review.listAll() });
}

export async function deleteReview(req, res) {
  await Review.remove(req.params.id);
  req.flash('success', 'Review deleted.');
  res.redirect('/admin/reviews');
}
