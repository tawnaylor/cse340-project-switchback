# Switchback

Switchback is a trail running shop and race calendar. Runners browse trail shoes and gear filtered by terrain, buy online, and register for trail races. Race directors run their own races and check in runners. The owner manages everything from an admin area. It is built for trail runners and the small business and race organizers that serve them.

**Live site:** [Render URL]

## Tech stack
Node.js, Express 5, EJS (with express-ejs-layouts), PostgreSQL, ESM modules, express-session with connect-pg-simple, bcryptjs, express-validator, helmet.

## Database schema
![ERD](docs/erd.png)

Export this from pgAdmin: right-click the database, choose "ERD For Database", then use the Download button. Save it as `docs/erd.png`.

## User roles
| Role | Can do |
| --- | --- |
| Admin (owner) | Everything: products and stock, order fulfillment, all races, users and roles, review moderation, contact inbox |
| Director (staff) | Create and manage only their own races, distances, and rosters. Check in runners and manage the waitlist |
| Runner (standard user) | Shop, review products, register for races, view their own orders and registrations, edit their account |

## Test accounts
Password for every account is `P@$$w0rd!`

| Role | Email |
| --- | --- |
| Admin | admin@switchback.test |
| Director | director@switchback.test |
| Runner | runner@switchback.test |

## Run locally
1. `npm install`
2. Copy `.env.example` to `.env` and fill in `DATABASE_URL` and `SESSION_SECRET`
3. `npm run db:reset` (creates tables, test accounts, and sample catalog)
4. `npm run dev`

## Known limitations
- Checkout does not take payment.
- Admin replies to contact messages are saved in the database, but no email is sent.
- Race cancellation cancels open registrations but does not send refunds or notifications.
- Race reviews and saved races exist in the schema but are not used in the interface.
- [Add anything else you find while testing]
