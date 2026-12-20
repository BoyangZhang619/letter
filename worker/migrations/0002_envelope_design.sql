-- Outer decoration remains visible while letter content can stay encrypted.
ALTER TABLE letters ADD COLUMN envelope_design TEXT NOT NULL DEFAULT 'vermilion';
