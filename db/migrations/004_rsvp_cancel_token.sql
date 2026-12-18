-- "Can't go" without accounts: the device that RSVP'd keeps a random token; we store only its hash.
-- Whoever holds the token can remove that one RSVP. Re-RSVPing with the same email issues a new token.
ALTER TABLE rsvps ADD COLUMN cancel_token_hash text;
CREATE INDEX rsvps_event_id_idx ON rsvps (event_id); -- count per event without scanning every RSVP
