-- Avatars for non-student users (e.g. company owners). Students keep theirs on student_profiles.
ALTER TABLE users ADD COLUMN avatar_url TEXT;
