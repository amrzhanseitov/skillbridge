-- v0.0.2: companies invite students to a project, keep a private shortlist, and are capped on Talent views.

CREATE TABLE project_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  invited_by UUID REFERENCES users (id) ON DELETE SET NULL,
  message TEXT NOT NULL DEFAULT '' CHECK (char_length(message) <= 1000),
  -- 'expired' is derived at read time: status = 'pending' AND (expires_on < $today OR p.deadline < $today
  -- OR p.status <> 'open'), with $today from Node todayIsoDate(). It is never stored.
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled')),
  decline_reason TEXT CHECK (decline_reason IN ('busy', 'not_interested', 'skills_mismatch', 'other')),
  application_id UUID REFERENCES applications (id) ON DELETE SET NULL,
  -- Invite (or reopen) day + 14, computed by the service from todayIsoDate(); no SQL default on purpose.
  expires_on DATE NOT NULL,
  -- A cancelled or expired invitation can be reopened once (0 -> 1).
  reopen_count INT NOT NULL DEFAULT 0 CHECK (reopen_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  responded_at TIMESTAMPTZ,
  UNIQUE (project_id, student_id),
  CONSTRAINT project_invitations_reason_only_when_declined CHECK (decline_reason IS NULL OR status = 'declined')
);
CREATE INDEX project_invitations_student_idx ON project_invitations (student_id, created_at DESC);
CREATE INDEX project_invitations_project_idx ON project_invitations (project_id, status);

ALTER TABLE applications
  ADD COLUMN source TEXT NOT NULL DEFAULT 'marketplace'
    CONSTRAINT applications_source_check CHECK (source IN ('marketplace', 'invitation'));

-- Private to the company: never joined into student-facing or public payloads.
CREATE TABLE company_shortlist (
  company_id UUID NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  note TEXT NOT NULL DEFAULT '' CHECK (char_length(note) <= 2000),
  tags TEXT[] NOT NULL DEFAULT '{}' CHECK (cardinality(tags) <= 8),
  added_by UUID REFERENCES users (id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, student_id)
);

-- Talent result cards served to a company, for the 300-cards-per-rolling-24h cap on unverified companies.
-- One row per search page that returned cards; rows older than a day can be pruned.
CREATE TABLE talent_views (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
  cards INT NOT NULL CHECK (cards > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX talent_views_company_idx ON talent_views (company_id, created_at);
