-- v0.0.2 (Wave 2 schema): a verifiable certificate code on every review, served at /verify/:code.
-- 12 upper-case hex characters. The volatile default gives every existing and every new review its own code.
ALTER TABLE reviews ADD COLUMN certificate_code TEXT NOT NULL
  DEFAULT upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))
  CONSTRAINT reviews_certificate_code_check CHECK (certificate_code ~ '^[0-9A-F]{12}$');
CREATE UNIQUE INDEX reviews_certificate_code_idx ON reviews (certificate_code);
