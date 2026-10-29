-- Deploy: profile photos and company logos kept in the database (UPLOADS_STORAGE=database) on hosts whose disk is
-- read-only or wiped between deploys, such as Vercel. Served at /uploads/<folder>/<id>.<ext>, like files on disk.
CREATE TABLE uploaded_images (
  id UUID PRIMARY KEY,
  folder TEXT NOT NULL CONSTRAINT uploaded_images_folder_check CHECK (folder IN ('avatars', 'logos')),
  image_type TEXT NOT NULL CONSTRAINT uploaded_images_type_check CHECK (image_type IN ('png', 'jpeg', 'webp')),
  bytes BYTEA NOT NULL CONSTRAINT uploaded_images_size_check CHECK (octet_length(bytes) BETWEEN 1 AND 2097152),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
