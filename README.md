# PLANOVA

Grow through every little plan.

A personal planner: Home, My Day, Tasks, Projects, Calendar, Habits, Goals, Notes, Life Planner and Settings.

## First run (Node 20.6+)
    npm install
    cp server/.env.example server/.env    # set JWT_SECRET to a long random string
    npm run deploy                        # creates server/prisma/dev.db
    npx prisma generate --schema server/prisma/schema.prisma
    npm run server     # terminal 1
    npm run web        # terminal 2, open http://localhost:5173

## Upgrading an existing copy
1. Stop the server and **copy `server/prisma/dev.db` somewhere safe**.
2. `npm install`
3. `npm run deploy` (use this, not `migrate dev`, which can offer to reset the database)
4. `npx prisma generate --schema server/prisma/schema.prisma`

The new migration only adds columns and a Note table.

- If deploy says a column such as `theme` already exists: `cd server && npx prisma migrate resolve --applied 20270101100741_preferences`, then deploy again.
- If it says the database schema is not empty (P3005), your database was made without migrations. Baseline it first: run `npx prisma migrate resolve --applied <name>` for each of the three `20270101…` folders, then deploy. Only do this if those tables and columns are already there.

## Tests and production
    npm test                      # needs server/.env and a deployed database
    npm run build && npm start    # one process on http://localhost:4000

For production set `NODE_ENV=production`, serve over HTTPS, and set `TRUST_PROXY=1` behind a reverse proxy.

## Layout
    server/src   index (auth), tasks (tasks, projects), account, life, manage, ai
    web/src      features/<section>, shell, ui, planner.tsx (shared task state)
    web/public/scenes   stills used in the page banners

web (React + Vite) -> /api -> server (Express + Zod) -> Prisma -> SQLite. Every query is scoped to the signed-in user.
`docker-compose.yml` starts PostgreSQL for a possible later move; the app does not use it.

## Limits
- Reminders and notifications arrive only while Planova is open.
- A repeating task creates its next copy when you complete the current one, so future repeats are not shown on the calendar in advance.
- The Assistant needs `OPENAI_API_KEY` in `server/.env`.
