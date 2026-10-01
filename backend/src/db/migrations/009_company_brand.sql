-- v0.0.2 (Wave 2 schema, written now so it stays stable): public company page fields.
ALTER TABLE companies
  ADD COLUMN tagline TEXT NOT NULL DEFAULT '' CONSTRAINT companies_tagline_check CHECK (char_length(tagline) <= 140),
  ADD COLUMN headquarters TEXT NOT NULL DEFAULT ''
    CONSTRAINT companies_headquarters_check CHECK (char_length(headquarters) <= 80),
  ADD COLUMN team_size TEXT NOT NULL DEFAULT ''
    CONSTRAINT companies_team_size_check CHECK (team_size IN ('', '1-10', '11-50', '51-200', '201-1000', '1000+')),
  ADD COLUMN updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
