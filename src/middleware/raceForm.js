import * as Terrain from '../models/terrainModel.js';
import * as User from '../models/userModel.js';
import * as Race from '../models/raceModel.js';
import { getOwnedRace } from '../utils/ownership.js';

export async function loadRaceForm(req, res, next) {
  res.locals.terrains = await Terrain.listAll();
  res.locals.directors = req.user.role === 'admin' ? await User.listByRoles(['director', 'admin']) : [];
  res.locals.formAction = req.originalUrl;
  res.locals.isEdit = Boolean(req.params.id);

  if (req.params.id) {
    const race = await getOwnedRace(req);
    const tags = await Race.getTerrainTags(race.id);
    res.locals.race = race;
    res.locals.distances = await Race.getDistances(race.id);
    // Form defaults. On a failed save, validate() passes the typed values instead.
    res.locals.values = {
      name: race.name,
      description: race.description,
      raceDate: race.race_date_input,
      startTime: race.start_time_input ?? '',
      locationName: race.location_name,
      city: race.city,
      state: race.state,
      difficulty: race.difficulty,
      elevationGainFt: race.elevation_gain_ft ?? '',
      registrationDeadline: race.deadline_input ?? '',
      directorId: race.director_id,
      terrainIds: tags.map((t) => t.id),
    };
  }
  next();
}
