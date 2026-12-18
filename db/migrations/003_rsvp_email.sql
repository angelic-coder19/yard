-- RSVP without accounts (demo): a student gives their campus email; one RSVP per email per event.
-- display_name was required for full accounts; an email-only RSVP has no name yet.
ALTER TABLE users ALTER COLUMN display_name DROP NOT NULL;

-- NULL = unverified. A future magic-link step sets this; nothing else changes.
ALTER TABLE rsvps ADD COLUMN verified_at timestamptz;
