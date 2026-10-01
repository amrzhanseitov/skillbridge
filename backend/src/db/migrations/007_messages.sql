-- v0.0.2: one conversation per application, per-side read state, message reports, and notification refs.

CREATE TABLE application_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
  sender_id UUID REFERENCES users (id) ON DELETE SET NULL,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('student', 'company')),
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX application_messages_thread_idx ON application_messages (application_id, created_at);

-- Read state per side ('company' covers any future seat of that company).
CREATE TABLE application_thread_reads (
  application_id UUID NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
  reader_role TEXT NOT NULL CHECK (reader_role IN ('student', 'company')),
  last_read_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (application_id, reader_role)
);

CREATE TABLE message_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id UUID NOT NULL REFERENCES application_messages (id) ON DELETE CASCADE,
  reporter_id UUID REFERENCES users (id) ON DELETE SET NULL,
  reason TEXT NOT NULL DEFAULT '' CHECK (char_length(reason) <= 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (message_id, reporter_id)
);

-- kind/ref_id let repeated notifications about one thing (e.g. kind 'message', ref = the application)
-- collapse into a single unread row. Existing rows get kind '' and no ref.
ALTER TABLE notifications
  ADD COLUMN kind TEXT NOT NULL DEFAULT '',
  ADD COLUMN ref_id UUID,
  ADD CONSTRAINT notifications_ref_needs_kind CHECK (ref_id IS NULL OR kind <> '');

-- At most one UNREAD row per (user, kind, ref). createOrBump relies on it:
--   INSERT ... ON CONFLICT (user_id, kind, ref_id) WHERE read_at IS NULL AND ref_id IS NOT NULL DO UPDATE ...
-- Any other insert with a ref_id must handle the conflict the same way.
CREATE UNIQUE INDEX notifications_unread_ref_idx ON notifications (user_id, kind, ref_id)
  WHERE read_at IS NULL AND ref_id IS NOT NULL;
