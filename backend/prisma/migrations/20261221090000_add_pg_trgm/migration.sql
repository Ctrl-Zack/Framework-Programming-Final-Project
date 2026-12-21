-- Trigram matching for typo-tolerant search suggestions (B16, ADR-096).
-- Written by hand: the schema does not declare extensions, so Prisma leaves this one alone.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
