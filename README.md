# CampusNav — Intelligent Campus Navigation Platform

Real-world, Google Maps-inspired campus navigation platform for the college campus in **Kusnur, Karnataka, India**.

## Current Implementation Status (Phases 1 & 2 + Database Schema)

- **Phase 1 — Project Foundation**: React, TypeScript, Vite, Tailwind CSS, React Router, environment configuration (`.env.example`), Google Maps-inspired desktop sidebar and mobile-first bottom sheet.
- **Phase 2 — Campus Map (MapLibre GL JS)**: Interactive map fitted to the four supplied Kusnur campus boundary coordinates with Turf.js, supporting Satellite / Hybrid / Streets layer switching, boundary overlay & corner popups, zoom/rotate/reset/GPS controls, and required attribution.
- **Database Schema**: Normalized Supabase PostgreSQL migrations in `supabase/migrations/` (`campuses`, `buildings`, `locations`, `navigation_nodes`, `navigation_edges`, `visual_assets`, `panorama_connections`, `campus_languages`, `location_translations`, `user_preferences`, `admin_users`, RLS policies, and storage buckets). Only the Kusnur campus boundary and 4 supported languages (`en`, `kn`, `hi`, `ur`) are seeded — no fabricated buildings or paths.
- **Asset Inspector & Navigation Core**: Local media inspection helper (`src/services/media.ts`), graph-based A* and Dijkstra algorithms (`src/algorithms/`), and multilingual turn-by-turn templates (`src/services/voice.ts`).

## Setup

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Add your licensed **MapTiler API key** (`VITE_MAPTILER_API_KEY`) for Satellite and Hybrid layers (without a key, the app safely falls back to OpenStreetMap street tiles with attribution).
3. Add your **Supabase** project URL and anon key (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) and apply SQL migrations from `supabase/migrations/`.
4. Start development server:
   ```bash
   npm install
   npm run dev
   ```
5. Run tests and production build:
   ```bash
   npm test
   npm run build
   ```
