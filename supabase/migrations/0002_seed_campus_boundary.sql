-- CampusNav Seed Data (8-Point Boundary & Languages ONLY)
-- Contains the 8 supplied Shetty Institute of Technology (Kusnur, Karnataka 585105)
-- boundary coordinates and supported UI/voice languages.

INSERT INTO public.campuses (id, name, description, location_label, boundary_geometry, is_boundary_verified)
VALUES (
  '00000000-0000-0000-0000-000000000001',
  'Shetty Institute of Technology',
  'Campus boundary polygon defined by 8 user-supplied Kusnur coordinates.',
  'Shetty Inst Ave, Kusnur, Karnataka 585105, India',
  '{
    "type": "Feature",
    "properties": {
      "name": "Shetty Institute of Technology",
      "location": "Shetty Inst Ave, Kusnur, Karnataka 585105, India"
    },
    "geometry": {
      "type": "Polygon",
      "coordinates": [[
        [76.867461, 17.289885],
        [76.868486, 17.289941],
        [76.869445, 17.289884],
        [76.869735, 17.288638],
        [76.869640, 17.287889],
        [76.868921, 17.287823],
        [76.868213, 17.287761],
        [76.867843, 17.288552],
        [76.867461, 17.289885]
      ]]
    }
  }'::jsonb,
  TRUE
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  location_label = EXCLUDED.location_label,
  boundary_geometry = EXCLUDED.boundary_geometry,
  is_boundary_verified = EXCLUDED.is_boundary_verified;

INSERT INTO public.campus_languages (language_code, language_name, native_name, is_active)
VALUES
  ('en', 'English', 'English', TRUE),
  ('kn', 'Kannada', 'ಕನ್ನಡ', TRUE),
  ('hi', 'Hindi', 'हिन्दी', TRUE),
  ('ur', 'Urdu', 'اردو', TRUE)
ON CONFLICT (language_code) DO NOTHING;
