-- 001_init: core Yard schema (demo sprint version; Angel re-types this on main in Commit 4)

CREATE TABLE schools (
  id          serial PRIMARY KEY,
  slug        text NOT NULL UNIQUE,              -- used in URLs: /api/schools/uapb/feed
  name        text NOT NULL,
  timezone    text NOT NULL DEFAULT 'America/Chicago',
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE organizations (
  id          serial PRIMARY KEY,
  school_id   integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, name)                       -- one row per org per campus
);

CREATE TABLE events (
  id               bigserial PRIMARY KEY,
  school_id        integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  organization_id  integer REFERENCES organizations(id) ON DELETE SET NULL,
  title            text NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  description      text,
  location         text,
  starts_at        timestamptz NOT NULL,
  ends_at          timestamptz CHECK (ends_at IS NULL OR ends_at >= starts_at),
  image_url        text,
  -- where the event came from
  source           text NOT NULL CHECK (source IN ('groupme', 'campus_calendar', 'seed', 'manual')),
  source_ref       text,          -- id in the source system (GroupMe message id, calendar event id)
  source_url       text,
  -- de-dupe across sources: hash of normalized title + start time (see lib/events.ts)
  content_hash     text NOT NULL,
  -- messy extras that don't fit a column (ADR 0001: JSONB for unstructured details)
  details          jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source, source_ref),                   -- re-importing the same source item is idempotent
  UNIQUE (school_id, content_hash)               -- same event posted twice (or in two chats) = one row
);

-- Feed query: WHERE school_id = $1 AND starts_at >= $2 ORDER BY starts_at LIMIT n
-- (Commit 7 on main measures this index with EXPLAIN ANALYZE)
CREATE INDEX events_school_starts_idx ON events (school_id, starts_at);

CREATE TABLE users (
  id            serial PRIMARY KEY,
  school_id     integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  email         text NOT NULL UNIQUE,
  display_name  text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE rsvps (
  id          bigserial PRIMARY KEY,
  user_id     integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_id    bigint  NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, event_id)                     -- one RSVP per user per event (ADR 0001)
);

INSERT INTO schools (slug, name, timezone)
VALUES ('uapb', 'University of Arkansas at Pine Bluff', 'America/Chicago');
