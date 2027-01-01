# Planova (Phase 1)

Updating an earlier copy: `npm install`, then `npm run migrate -- --name manage`.
Tests (database running): `npm test`. Installable build with offline reading: `npm run server` + `npm run preview`, open http://localhost:4173.

## Run (Node 20.6+, Docker)
    npm install
    npm run db
    cp server/.env.example server/.env    # set JWT_SECRET
    npm run migrate -- --name init
    npm run server     # terminal 1
    npm run web        # terminal 2, open http://localhost:5173

## Architecture
web (React + Vite) -> /api proxy -> server (Express + Zod) -> Prisma -> PostgreSQL
Access token stays in memory; the rotating refresh token is an httpOnly cookie.
Every task query is scoped to the signed-in user. A task with a date shows up in
Home, Tasks and Calendar from one record.

## Design tokens
web/src/styles.css: paper, card, ink, lavender, sage, pink. Fraunces + Nunito Sans.

## Not built yet
Phase 1 is covered.
Phase 2 still open: events, focus timer, daily notes and reflection, subtasks, more views, widgets.
Later: phases 3-7. Tables for them arrive with each phase's migration.

## Deploy (SQLite, one process)
Back up the database file first. In server/.env set DATABASE_URL=file:./dev.db (relative to server/prisma), a long random JWT_SECRET, NODE_ENV=production, and TRUST_PROXY=1 behind a reverse proxy. Serve over HTTPS.

    npm install && npx prisma generate --schema server/prisma/schema.prisma
    npm run deploy && npm run build && npm start
