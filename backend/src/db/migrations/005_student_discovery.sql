-- v0.0.2: students control who can see and find them. The defaults keep today's behaviour: every profile
-- stays public and nobody is discoverable until they opt in. Also adds the demo-account flag, the seed
-- marker table and the one-time "what's new" notices (the notices are a no-op on a fresh database).

-- Demo accounts share one documented password. Production Talent search hides demo students from real companies.
ALTER TABLE users ADD COLUMN is_demo BOOLEAN NOT NULL DEFAULT false;
UPDATE users SET is_demo = true WHERE lower(email) LIKE '%@skillbridge.dev';

ALTER TABLE student_profiles
  ADD COLUMN is_discoverable BOOLEAN NOT NULL DEFAULT false,
  -- First opt-in (the consent record); set once and never cleared.
  ADD COLUMN discoverable_at TIMESTAMPTZ,
  ADD COLUMN profile_visibility TEXT NOT NULL DEFAULT 'public'
    CONSTRAINT student_profiles_visibility_check CHECK (profile_visibility IN ('public', 'private')),
  ADD COLUMN show_gpa BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN weekly_hours INT
    CONSTRAINT student_profiles_weekly_hours_check CHECK (weekly_hours BETWEEN 1 AND 60),
  -- NULL = available now.
  ADD COLUMN available_from DATE,
  ADD CONSTRAINT student_profiles_private_not_discoverable CHECK (NOT (is_discoverable AND profile_visibility = 'private')),
  ADD CONSTRAINT student_profiles_discoverable_consent CHECK (NOT is_discoverable OR discoverable_at IS NOT NULL);

CREATE INDEX student_profiles_discoverable_idx ON student_profiles (is_discoverable) WHERE is_discoverable;
CREATE INDEX applications_completed_student_idx ON applications (student_id) WHERE status = 'completed';

-- A student can block a company: it can no longer find, shortlist, invite or message them.
CREATE TABLE company_blocks (
  student_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, company_id)
);
CREATE INDEX company_blocks_company_idx ON company_blocks (company_id);

-- One row per data-only seed step that already ran on this database (e.g. 'v002' demo extras).
CREATE TABLE seed_runs (
  name TEXT PRIMARY KEY,
  ran_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One-time notices to the people already here (none on a fresh database).
INSERT INTO notifications (user_id, message, link)
SELECT id,
       'New: let companies find you and invite you to projects. Turn it on in Edit profile → Visibility.',
       '/profile/edit#visibility'
FROM users
WHERE role = 'student';

INSERT INTO notifications (user_id, message, link)
SELECT c.owner_id,
       'New: Find Talent — search verified students and invite them to your projects',
       '/company/talent'
FROM companies c
JOIN users u ON u.id = c.owner_id AND u.role = 'company';
