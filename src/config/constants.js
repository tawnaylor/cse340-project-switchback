export const ROLES = ['admin', 'director', 'runner'];

// Where each role lands after logging in.
export const HOME_BY_ROLE = {
  admin: '/admin',
  director: '/director',
  runner: '/account',
};

export const SESSION_COOKIE_NAME = 'switchback.sid';

// Allowed values for ?sort= on the shop page.
export const PRODUCT_SORTS = ['newest', 'price-asc', 'price-desc', 'name'];

export const ORDER_STATUSES = ['placed', 'packed', 'shipped', 'delivered', 'cancelled'];

// Which status an order may move to next.
export const ORDER_TRANSITIONS = {
  placed: ['packed', 'cancelled'],
  packed: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

export const MAX_QTY = 10;

export const RACE_DIFFICULTIES = ['easy', 'moderate', 'hard', 'extreme'];

// What a director may set on a registration.
export const DIRECTOR_REG_STATUSES = ['confirmed', 'waitlisted', 'checked_in', 'finished', 'cancelled'];

export const RACE_STATUSES = ['draft', 'published', 'cancelled', 'completed'];
export const RACE_TRANSITIONS = {
  draft: ['published', 'cancelled'],
  published: ['draft', 'cancelled', 'completed'],
  cancelled: [],
  completed: [],
};