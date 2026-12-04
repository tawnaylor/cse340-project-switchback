import * as Race from '../models/raceModel.js';
import * as Registration from '../models/registrationModel.js';
import { getOwnedRace, getOwnedDistance, getOwnedRegistration } from '../utils/ownership.js';
import { DIRECTOR_REG_STATUSES } from '../config/constants.js';

const isAdmin = (req) => req.user.role === 'admin';

function raceFromBody(b) {
  return {
    name: b.name,
    description: b.description ?? '',
    raceDate: b.raceDate,
    startTime: b.startTime || null,
    locationName: b.locationName,
    city: b.city,
    state: b.state,
    difficulty: b.difficulty,
    elevationGainFt: Number.isInteger(b.elevationGainFt) ? b.elevationGainFt : null,
    registrationDeadline: b.registrationDeadline || null,
  };
}

function distanceFromBody(b) {
  return {
    label: b.label,
    distanceKm: b.distanceKm,
    priceCents: Math.round(b.price * 100),
    capacity: b.capacity,
    cutoffHours: Number.isFinite(b.cutoffHours) ? b.cutoffHours : null,
  };
}

const editUrl = (id) => `/director/races/${id}/edit`;

export async function dashboard(req, res) {
  const races = await Race.listManaged(req.user.id, isAdmin(req));
  res.render('director/dashboard', { title: 'Race director dashboard', races });
}

export function showNew(req, res) {
  res.render('director/race-form', { title: 'New race' });
}

export async function create(req, res) {
  const directorId = isAdmin(req) && Number.isInteger(req.body.directorId) ? req.body.directorId : req.user.id;
  const id = await Race.create({ ...raceFromBody(req.body), directorId }, req.body.terrainIds ?? []);
  req.flash('success', 'Race saved as a draft. Add distances, then publish it.');
  res.redirect(editUrl(id));
}

export function showEdit(req, res) {
  res.render('director/race-form', { title: 'Edit race' });
}

export async function update(req, res) {
  const race = await getOwnedRace(req);
  const directorId = isAdmin(req) && Number.isInteger(req.body.directorId) ? req.body.directorId : null;
  await Race.update(race.id, raceFromBody(req.body), req.body.terrainIds ?? [], directorId);
  req.flash('success', 'Race updated.');
  res.redirect(editUrl(race.id));
}

export async function changeStatus(req, res) {
  const race = await getOwnedRace(req);
  await Race.setStatus(race.id, req.body.status, req.user.id);
  req.flash('success', `Race is now ${req.body.status}.`);
  res.redirect(editUrl(race.id));
}

// Distance actions flash duplicate-label errors instead of crashing.
async function distanceAction(req, res, action, message) {
  const race = await getOwnedRace(req);
  try {
    await action(race);
    req.flash('success', message);
  } catch (err) {
    if (err.code !== '23505') throw err;
    req.flash('error', 'That race already has a distance with that label.');
  }
  res.redirect(editUrl(race.id));
}

export function addDistance(req, res) {
  return distanceAction(req, res, (race) => Race.addDistance(race.id, distanceFromBody(req.body)), 'Distance added.');
}

export function updateDistance(req, res) {
  return distanceAction(
    req,
    res,
    async (race) => {
      const distance = await getOwnedDistance(req, race);
      await Race.updateDistance(distance.id, distanceFromBody(req.body));
    },
    'Distance updated.'
  );
}

export function deleteDistance(req, res) {
  return distanceAction(
    req,
    res,
    async (race) => {
      const distance = await getOwnedDistance(req, race);
      await Race.deleteDistance(distance.id);
    },
    'Distance deleted.'
  );
}

export async function remove(req, res) {
  const race = await getOwnedRace(req);
  await Race.remove(race.id);
  req.flash('success', 'Race deleted.');
  res.redirect(isAdmin(req) ? '/admin/races' : '/director');
}

export async function roster(req, res) {
  const race = await getOwnedRace(req);
  const registrations = await Registration.rosterForRace(race.id);
  res.render('director/roster', { title: `Roster: ${race.name}`, race, registrations, statuses: DIRECTOR_REG_STATUSES });
}

export async function updateRegistration(req, res) {
  const reg = await getOwnedRegistration(req);
  await Registration.setStatus(reg.id, req.body.status, req.user.id, 'Updated by race staff');
  req.flash('success', 'Registration updated.');
  res.redirect(`/director/races/${reg.race_id}/roster`);
}
