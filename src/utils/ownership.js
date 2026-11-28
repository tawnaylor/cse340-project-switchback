import * as Race from '../models/raceModel.js';
import * as Registration from '../models/registrationModel.js';
import { AppError } from './AppError.js';

const isAdmin = (req) => req.user.role === 'admin';

// A director can only touch races where director_id is their own id. Admins can touch all.
export async function getOwnedRace(req, id = req.params.id) {
  const race = await Race.findById(id);
  if (!race) throw new AppError('We could not find that race.', 404);
  if (!isAdmin(req) && race.director_id !== req.user.id) {
    throw new AppError('You can only manage your own races.', 403);
  }
  return race;
}

export async function getOwnedDistance(req, race) {
  const distance = await Race.findDistance(req.params.distanceId);
  if (!distance || distance.race_id !== race.id) throw new AppError('We could not find that distance.', 404);
  return distance;
}

export async function getOwnedRegistration(req) {
  const reg = await Registration.findById(req.params.id);
  if (!reg) throw new AppError('We could not find that registration.', 404);
  if (!isAdmin(req) && reg.director_id !== req.user.id) {
    throw new AppError('You can only manage registrations for your own races.', 403);
  }
  return reg;
}
