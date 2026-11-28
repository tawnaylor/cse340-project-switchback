import { matchedData } from 'express-validator';
import * as Race from '../models/raceModel.js';
import * as Product from '../models/productModel.js';
import * as Terrain from '../models/terrainModel.js';
import * as Registration from '../models/registrationModel.js';
import { RACE_DIFFICULTIES } from '../config/constants.js';
import { buildPageUrl } from '../utils/pagination.js';
import { AppError } from '../utils/AppError.js';

const PER_PAGE = 6;

export async function index(req, res) {
  const valid = matchedData(req, { locations: ['query'] });
  const filters = {
    q: typeof valid.q === 'string' ? valid.q : '',
    terrain: typeof valid.terrain === 'string' ? valid.terrain : '',
    difficulty: RACE_DIFFICULTIES.includes(valid.difficulty) ? valid.difficulty : '',
    page: Number.isInteger(valid.page) ? valid.page : 1,
  };

  const [results, terrains] = await Promise.all([
    Race.search({ ...filters, perPage: PER_PAGE }),
    Terrain.listAll(),
  ]);

  res.render('races/index', {
    title: 'Races',
    ...results,
    filters,
    terrains,
    difficulties: RACE_DIFFICULTIES,
    pageUrl: buildPageUrl('/races', { q: filters.q, terrain: filters.terrain, difficulty: filters.difficulty }),
  });
}

export async function show(req, res) {
  const race = await Race.findById(req.params.id);
  const canSeeDraft = req.user && race && (req.user.role === 'admin' || race.director_id === req.user.id);
  if (!race || (race.status === 'draft' && !canSeeDraft)) throw new AppError('We could not find that race.', 404);

  const [distances, tags] = await Promise.all([Race.getDistances(race.id), Race.getTerrainTags(race.id)]);
  const gear = await Product.forTerrainIds(tags.map((t) => t.id), 4);

  let myRegistrations = [];
  if (req.user) {
    myRegistrations = (await Registration.listForUser(req.user.id)).filter((r) => r.race_id === race.id);
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const registrationOpen =
    race.status === 'published' && new Date(race.registration_deadline ?? race.race_date) >= today;
  const activeRegistration = myRegistrations.find((r) => r.status !== 'cancelled') ?? null;

  res.render('races/show', {
    title: race.name,
    race,
    distances,
    tags,
    gear,
    registrationOpen,
    activeRegistration,
  });
}
