-- ============================================================================
-- MetricMart Sellers — Unique 11-Character Auto-Generated Storefront Handles
-- Target Supabase project: vhdztucelmbajtxgsfgw
-- Safe, idempotent migration (preserves all existing non-empty handles & rows).
-- ============================================================================

BEGIN;

ALTER TABLE public.sellers
  ADD COLUMN IF NOT EXISTS store_handle text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'sellers_store_handle_format_check'
  ) THEN
    ALTER TABLE public.sellers
      ADD CONSTRAINT sellers_store_handle_format_check
      CHECK (
        store_handle IS NULL
        OR store_handle = ''
        OR store_handle ~ '^[a-z0-9][a-z0-9_-]{1,31}$'
      );
  END IF;
END $$;

-- Normalize any existing non-empty handles to lowercase trimmed values before indexing
UPDATE public.sellers
SET store_handle = lower(btrim(store_handle))
WHERE store_handle IS NOT NULL
  AND store_handle <> lower(btrim(store_handle));

-- Backfill NULL or empty store_handle values with unique random 11-char [a-z0-9] strings
DO $$
DECLARE
  rec RECORD;
  chars constant text := 'abcdefghijklmnopqrstuvwxyz0123456789';
  candidate text;
  idx integer;
  attempts integer;
BEGIN
  FOR rec IN
    SELECT id
    FROM public.sellers
    WHERE store_handle IS NULL OR btrim(store_handle) = ''
  LOOP
    attempts := 0;
    LOOP
      attempts := attempts + 1;
      IF attempts > 25 THEN
        RAISE EXCEPTION 'Could not generate a unique store_handle for seller %', rec.id;
      END IF;

      candidate := '';
      FOR idx IN 1..11 LOOP
        candidate := candidate || substr(chars, 1 + floor(random() * 36)::integer, 1);
      END LOOP;

      EXIT WHEN NOT EXISTS (
        SELECT 1
        FROM public.sellers s
        WHERE lower(s.store_handle) = candidate
      );
    END LOOP;

    UPDATE public.sellers
    SET store_handle = candidate
    WHERE id = rec.id;
  END LOOP;
END $$;

-- Enforce case-insensitive uniqueness on non-empty store handles
CREATE UNIQUE INDEX IF NOT EXISTS sellers_store_handle_lower_uidx
  ON public.sellers (lower(store_handle))
  WHERE store_handle IS NOT NULL AND btrim(store_handle) <> '';

NOTIFY pgrst, 'reload schema';

COMMIT;
