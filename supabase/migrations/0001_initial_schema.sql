-- CampusNav Initial Database Schema
-- Normalized PostgreSQL schema for Supabase with RLS and storage policies.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Utility trigger function for updated_at timestamps
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. Administrator allowlist table for strict RLS
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'super_admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.is_campus_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.admin_users
    WHERE user_id = auth.uid()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- 2. Campuses
CREATE TABLE IF NOT EXISTS public.campuses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  location_label TEXT NOT NULL DEFAULT 'Kusnur, Karnataka, India',
  boundary_geometry JSONB NOT NULL,
  is_boundary_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_campuses_updated_at
  BEFORE UPDATE ON public.campuses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Buildings
CREATE TABLE IF NOT EXISTS public.buildings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT,
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  floors INTEGER NOT NULL DEFAULT 1 CHECK (floors >= 1),
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_buildings_campus ON public.buildings(campus_id);
CREATE TRIGGER trg_buildings_updated_at
  BEFORE UPDATE ON public.buildings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Locations (departments, labs, entrances, facilities, rooms)
CREATE TABLE IF NOT EXISTS public.locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE CASCADE,
  building_id UUID REFERENCES public.buildings(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN (
    'college_entrance', 'main_building', 'academic_department', 'aiml_department',
    'computer_lab', 'classroom', 'library', 'administrative_office', 'principal_office',
    'seminar_hall', 'auditorium', 'canteen', 'parking', 'washroom', 'playground',
    'sports_facility', 'laboratory', 'staircase', 'lift', 'corridor', 'building_entrance',
    'faculty_office', 'other'
  )),
  floor TEXT NOT NULL DEFAULT 'Ground',
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  aliases TEXT[] NOT NULL DEFAULT '{}',
  opening_hours TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_locations_campus ON public.locations(campus_id);
CREATE INDEX IF NOT EXISTS idx_locations_building ON public.locations(building_id);
CREATE INDEX IF NOT EXISTS idx_locations_category ON public.locations(category);
CREATE TRIGGER trg_locations_updated_at
  BEFORE UPDATE ON public.locations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Navigation Nodes
CREATE TABLE IF NOT EXISTS public.navigation_nodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE CASCADE,
  location_id UUID REFERENCES public.locations(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  node_type TEXT NOT NULL CHECK (node_type IN (
    'main_entrance', 'road_junction', 'building_entrance', 'pathway_intersection',
    'department_entrance', 'staircase', 'lift', 'corridor_junction', 'checkpoint'
  )),
  floor TEXT NOT NULL DEFAULT 'Ground',
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_nav_nodes_campus ON public.navigation_nodes(campus_id);
CREATE INDEX IF NOT EXISTS idx_nav_nodes_location ON public.navigation_nodes(location_id);
CREATE TRIGGER trg_nav_nodes_updated_at
  BEFORE UPDATE ON public.navigation_nodes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. Navigation Edges (verified walkable connections)
CREATE TABLE IF NOT EXISTS public.navigation_edges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE CASCADE,
  source_node_id UUID NOT NULL REFERENCES public.navigation_nodes(id) ON DELETE CASCADE,
  target_node_id UUID NOT NULL REFERENCES public.navigation_nodes(id) ON DELETE CASCADE,
  distance DOUBLE PRECISION NOT NULL CHECK (distance > 0),
  geometry JSONB NOT NULL,
  walking_direction TEXT NOT NULL DEFAULT 'bidirectional' CHECK (walking_direction IN ('bidirectional', 'forward')),
  accessibility BOOLEAN NOT NULL DEFAULT TRUE,
  restrictions TEXT,
  has_stairs BOOLEAN NOT NULL DEFAULT FALSE,
  slope_info TEXT,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_distinct_nodes CHECK (source_node_id <> target_node_id)
);

CREATE INDEX IF NOT EXISTS idx_nav_edges_source ON public.navigation_edges(source_node_id);
CREATE INDEX IF NOT EXISTS idx_nav_edges_target ON public.navigation_edges(target_node_id);
CREATE TRIGGER trg_nav_edges_updated_at
  BEFORE UPDATE ON public.navigation_edges
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. Visual Assets (real photos, 360 panoramas, walking videos, maps)
CREATE TABLE IF NOT EXISTS public.visual_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE CASCADE,
  location_id UUID REFERENCES public.locations(id) ON DELETE SET NULL,
  start_location_id UUID REFERENCES public.locations(id) ON DELETE SET NULL,
  end_location_id UUID REFERENCES public.locations(id) ON DELETE SET NULL,
  asset_type TEXT NOT NULL CHECK (asset_type IN (
    'photo', 'panorama', 'video', 'satellite_screenshot', 'campus_map'
  )),
  filename TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  thumbnail_path TEXT,
  mime_type TEXT,
  file_size_bytes BIGINT,
  width INTEGER,
  height INTEGER,
  duration_seconds DOUBLE PRECISION,
  latitude DOUBLE PRECISION CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  heading DOUBLE PRECISION CHECK (heading IS NULL OR (heading >= 0 AND heading <= 360)),
  route_segment TEXT,
  description TEXT,
  processing_status TEXT NOT NULL DEFAULT 'pending_assignment' CHECK (processing_status IN (
    'pending_assignment', 'assigned', 'verified', 'rejected'
  )),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_visual_assets_location ON public.visual_assets(location_id);
CREATE INDEX IF NOT EXISTS idx_visual_assets_type ON public.visual_assets(asset_type);
CREATE TRIGGER trg_visual_assets_updated_at
  BEFORE UPDATE ON public.visual_assets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 8. Panorama Connections (Street View-style directional arrows)
CREATE TABLE IF NOT EXISTS public.panorama_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_asset_id UUID NOT NULL REFERENCES public.visual_assets(id) ON DELETE CASCADE,
  target_asset_id UUID NOT NULL REFERENCES public.visual_assets(id) ON DELETE CASCADE,
  direction DOUBLE PRECISION NOT NULL CHECK (direction >= 0 AND direction <= 360),
  pitch DOUBLE PRECISION NOT NULL DEFAULT 0,
  label TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_distinct_panoramas CHECK (source_asset_id <> target_asset_id)
);

CREATE INDEX IF NOT EXISTS idx_panorama_conn_source ON public.panorama_connections(source_asset_id);

-- 9. Multilingual Support
CREATE TABLE IF NOT EXISTS public.campus_languages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  language_code TEXT NOT NULL UNIQUE CHECK (language_code IN ('en', 'kn', 'hi', 'ur')),
  language_name TEXT NOT NULL,
  native_name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS public.location_translations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id UUID NOT NULL REFERENCES public.locations(id) ON DELETE CASCADE,
  language_code TEXT NOT NULL REFERENCES public.campus_languages(language_code) ON DELETE CASCADE,
  translated_name TEXT NOT NULL,
  translated_description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (location_id, language_code)
);

-- 10. User Preferences
CREATE TABLE IF NOT EXISTS public.user_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  preferred_language TEXT NOT NULL DEFAULT 'en' REFERENCES public.campus_languages(language_code),
  voice_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  speech_speed DOUBLE PRECISION NOT NULL DEFAULT 1.0 CHECK (speech_speed BETWEEN 0.5 AND 2.0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- Row Level Security (RLS)
-- =====================================================================

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buildings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.navigation_nodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.navigation_edges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visual_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.panorama_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campus_languages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.location_translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;

-- Admin users: only admins can view
CREATE POLICY "Admins read admin_users"
  ON public.admin_users FOR SELECT
  USING (public.is_campus_admin());

-- Public read access for verified campus data; full admin write access
CREATE POLICY "Public read campuses"
  ON public.campuses FOR SELECT USING (TRUE);
CREATE POLICY "Admins manage campuses"
  ON public.campuses FOR ALL USING (public.is_campus_admin()) WITH CHECK (public.is_campus_admin());

CREATE POLICY "Public read verified buildings"
  ON public.buildings FOR SELECT USING (is_verified = TRUE OR public.is_campus_admin());
CREATE POLICY "Admins manage buildings"
  ON public.buildings FOR ALL USING (public.is_campus_admin()) WITH CHECK (public.is_campus_admin());

CREATE POLICY "Public read verified locations"
  ON public.locations FOR SELECT USING (is_verified = TRUE OR public.is_campus_admin());
CREATE POLICY "Admins manage locations"
  ON public.locations FOR ALL USING (public.is_campus_admin()) WITH CHECK (public.is_campus_admin());

CREATE POLICY "Public read verified navigation_nodes"
  ON public.navigation_nodes FOR SELECT USING (is_verified = TRUE OR public.is_campus_admin());
CREATE POLICY "Admins manage navigation_nodes"
  ON public.navigation_nodes FOR ALL USING (public.is_campus_admin()) WITH CHECK (public.is_campus_admin());

CREATE POLICY "Public read verified navigation_edges"
  ON public.navigation_edges FOR SELECT USING (is_verified = TRUE OR public.is_campus_admin());
CREATE POLICY "Admins manage navigation_edges"
  ON public.navigation_edges FOR ALL USING (public.is_campus_admin()) WITH CHECK (public.is_campus_admin());

CREATE POLICY "Public read verified visual_assets"
  ON public.visual_assets FOR SELECT USING (processing_status = 'verified' OR public.is_campus_admin());
CREATE POLICY "Admins manage visual_assets"
  ON public.visual_assets FOR ALL USING (public.is_campus_admin()) WITH CHECK (public.is_campus_admin());

CREATE POLICY "Public read panorama_connections"
  ON public.panorama_connections FOR SELECT USING (TRUE);
CREATE POLICY "Admins manage panorama_connections"
  ON public.panorama_connections FOR ALL USING (public.is_campus_admin()) WITH CHECK (public.is_campus_admin());

CREATE POLICY "Public read campus_languages"
  ON public.campus_languages FOR SELECT USING (TRUE);
CREATE POLICY "Admins manage campus_languages"
  ON public.campus_languages FOR ALL USING (public.is_campus_admin()) WITH CHECK (public.is_campus_admin());

CREATE POLICY "Public read location_translations"
  ON public.location_translations FOR SELECT USING (TRUE);
CREATE POLICY "Admins manage location_translations"
  ON public.location_translations FOR ALL USING (public.is_campus_admin()) WITH CHECK (public.is_campus_admin());

CREATE POLICY "Users manage own preferences"
  ON public.user_preferences FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- =====================================================================
-- Supabase Storage Buckets & Policies
-- =====================================================================

INSERT INTO storage.buckets (id, name, public)
VALUES
  ('campus-photos', 'campus-photos', TRUE),
  ('campus-videos', 'campus-videos', TRUE),
  ('campus-panoramas', 'campus-panoramas', TRUE),
  ('thumbnails', 'thumbnails', TRUE),
  ('campus-maps', 'campus-maps', FALSE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read campus media"
  ON storage.objects FOR SELECT
  USING (bucket_id IN ('campus-photos', 'campus-videos', 'campus-panoramas', 'thumbnails'));

CREATE POLICY "Admins manage all campus storage"
  ON storage.objects FOR ALL
  USING (
    bucket_id IN ('campus-photos', 'campus-videos', 'campus-panoramas', 'thumbnails', 'campus-maps')
    AND public.is_campus_admin()
  )
  WITH CHECK (
    bucket_id IN ('campus-photos', 'campus-videos', 'campus-panoramas', 'thumbnails', 'campus-maps')
    AND public.is_campus_admin()
  );
