-- 002: TBA events, event categories, and school dates (DESIGN.md §10.1, §11)

-- An event with no date yet ("TBA") is allowed; it shows last on Upcoming.
ALTER TABLE events ALTER COLUMN starts_at DROP NOT NULL;

-- Category drives the hanging-hero cards and the category pill (list lives in config/categories.ts).
ALTER TABLE events ADD COLUMN category text;

-- School dates: official academic-calendar items. NOT events: no RSVP, no flyer, the date is the point.
CREATE TABLE school_dates (
  id            serial PRIMARY KEY,
  school_id     integer NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  title         text NOT NULL,
  starts_on     date NOT NULL,
  ends_on       date CHECK (ends_on IS NULL OR ends_on >= starts_on),
  category      text NOT NULL CHECK (category IN
                  ('registration','deadline','break','exams','classes','graduation','financial_aid','other')),
  note          text,
  source_url    text,
  source_label  text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, title, starts_on)        -- re-importing the calendar is idempotent
);
CREATE INDEX school_dates_school_starts_idx ON school_dates (school_id, starts_on);

-- Calendar items imported as events before this migration move to school_dates on the next sync.
DELETE FROM events WHERE source = 'campus_calendar';
