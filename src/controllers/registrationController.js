import * as Registration from '../models/registrationModel.js';
import { AppError } from '../utils/AppError.js';

export async function create(req, res) {
  const { distanceId, emergencyName, emergencyPhone } = req.body;
  const { status } = await Registration.register({
    userId: req.user.id,
    raceId: req.params.id,
    distanceId,
    emergencyName,
    emergencyPhone,
  });
  req.flash('success', status === 'waitlisted' ? 'That distance is full, so you are on the waitlist.' : 'You are registered!');
  res.redirect('/account');
}

export async function cancel(req, res) {
  const reg = await Registration.findById(req.params.id);
  if (!reg || reg.user_id !== req.user.id) throw new AppError('We could not find that registration.', 404);
  if (!['pending', 'confirmed', 'waitlisted'].includes(reg.status)) {
    throw new AppError('This registration can no longer be cancelled.', 409);
  }
  await Registration.setStatus(reg.id, 'cancelled', req.user.id, 'Cancelled by runner');
  req.flash('success', 'Registration cancelled.');
  res.redirect('/account');
}
