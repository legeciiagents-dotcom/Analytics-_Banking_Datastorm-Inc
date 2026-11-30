DROP TRIGGER IF EXISTS provenance_events_immutable_trigger ON provenance_events;
DROP TABLE IF EXISTS provenance_events;
DROP FUNCTION IF EXISTS provenance_events_immutable();
DROP TRIGGER IF EXISTS consents_guard_trigger ON consents;
DROP TABLE IF EXISTS consents;
DROP FUNCTION IF EXISTS consents_guard();
