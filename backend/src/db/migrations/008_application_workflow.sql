-- v0.0.2: due dates, change requests, decision reasons and an event log for every application.

ALTER TABLE applications
  ADD COLUMN accepted_at TIMESTAMPTZ,
  ADD COLUMN due_date DATE,
  ADD COLUMN revision_count INT NOT NULL DEFAULT 0 CONSTRAINT applications_revision_count_check CHECK (revision_count >= 0),
  ADD COLUMN decision_reason TEXT NOT NULL DEFAULT ''
    CONSTRAINT applications_decision_reason_check CHECK (char_length(decision_reason) <= 500);

CREATE TABLE application_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
  actor_id UUID REFERENCES users (id) ON DELETE SET NULL,
  actor_role TEXT CHECK (actor_role IN ('student', 'company')),
  type TEXT NOT NULL CHECK (type IN ('applied', 'invitation_accepted', 'accepted', 'declined', 'withdrawn', 'left',
                                     'submitted', 'resubmitted', 'changes_requested', 'engagement_ended', 'reviewed')),
  note TEXT NOT NULL DEFAULT '' CHECK (char_length(note) <= 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX application_events_app_idx ON application_events (application_id, created_at DESC);

-- Best-effort backfill of existing rows (updated_at is left untouched, so list orders do not change).
-- An in_progress row's updated_at is the moment it was accepted. The date uses the database time zone.
UPDATE applications a
SET accepted_at = a.updated_at,
    due_date = a.updated_at::date + p.duration_weeks * 7
FROM projects p
WHERE p.id = a.project_id AND a.status = 'in_progress' AND a.accepted_at IS NULL;

-- Timelines for existing applications, from the timestamps that are known exactly:
-- applied = created_at, submitted = submissions.submitted_at, reviewed = reviews.created_at, accepted =
-- the in_progress acceptance above, and declined / withdrawn = updated_at (both are terminal states).
INSERT INTO application_events (application_id, actor_id, actor_role, type, created_at)
SELECT a.id, a.student_id, 'student', 'applied', a.created_at
FROM applications a;

INSERT INTO application_events (application_id, actor_id, actor_role, type, created_at)
SELECT a.id, c.owner_id, 'company', 'accepted', a.accepted_at
FROM applications a
JOIN projects p ON p.id = a.project_id
JOIN companies c ON c.id = p.company_id
WHERE a.status = 'in_progress' AND a.accepted_at IS NOT NULL;

INSERT INTO application_events (application_id, actor_id, actor_role, type, created_at)
SELECT s.application_id, a.student_id, 'student', 'submitted', s.submitted_at
FROM submissions s
JOIN applications a ON a.id = s.application_id;

INSERT INTO application_events (application_id, actor_id, actor_role, type, created_at)
SELECT r.application_id, c.owner_id, 'company', 'reviewed', r.created_at
FROM reviews r
JOIN applications a ON a.id = r.application_id
JOIN projects p ON p.id = a.project_id
JOIN companies c ON c.id = p.company_id;

INSERT INTO application_events (application_id, actor_id, actor_role, type, created_at)
SELECT a.id,
       CASE WHEN a.status = 'withdrawn' THEN a.student_id ELSE c.owner_id END,
       CASE WHEN a.status = 'withdrawn' THEN 'student' ELSE 'company' END,
       a.status,
       a.updated_at
FROM applications a
JOIN projects p ON p.id = a.project_id
JOIN companies c ON c.id = p.company_id
WHERE a.status IN ('declined', 'withdrawn');
