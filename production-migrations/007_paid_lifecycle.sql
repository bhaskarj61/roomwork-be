-- Keep the existing four-minute diagnostic; add only the approved 15-minute offer.
ALTER TABLE production_interview_lifecycle DROP CONSTRAINT production_interview_lifecycle_max_duration_seconds_check;
ALTER TABLE production_interview_lifecycle ADD CONSTRAINT production_interview_lifecycle_max_duration_seconds_check CHECK (max_duration_seconds IN (240,900));
