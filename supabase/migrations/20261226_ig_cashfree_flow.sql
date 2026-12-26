-- ============================================================================
-- MetricMart Sellers — Instagram Comment-to-DM Cashfree Flow Migration
-- Target Supabase project: vhdztucelmbajtxgsfgw
-- Safe, idempotent migration (preserves all existing rows and columns).
-- ============================================================================

BEGIN;

-- 1. ig_automations: add trigger_mode ('keywords' | 'any_comment')
ALTER TABLE public.ig_automations
  ADD COLUMN IF NOT EXISTS trigger_mode text NOT NULL DEFAULT 'keywords';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ig_automations_trigger_mode_check'
  ) THEN
    ALTER TABLE public.ig_automations
      ADD CONSTRAINT ig_automations_trigger_mode_check
      CHECK (trigger_mode IN ('keywords', 'any_comment'));
  END IF;
END $$;

ALTER TABLE public.ig_automations
  ALTER COLUMN trigger_keywords SET DEFAULT '{}';

ALTER TABLE public.ig_automations
  ALTER COLUMN cta_button_label SET DEFAULT 'Get Link';

-- 2. ig_dm_sessions: Cashfree Payment Link + signed download URL fields
ALTER TABLE public.ig_dm_sessions
  ADD COLUMN IF NOT EXISTS cashfree_link_id text,
  ADD COLUMN IF NOT EXISTS cashfree_link_url text,
  ADD COLUMN IF NOT EXISTS signed_download_url text;

CREATE INDEX IF NOT EXISTS ig_dm_sessions_cashfree_link_id_idx
  ON public.ig_dm_sessions (cashfree_link_id)
  WHERE cashfree_link_id IS NOT NULL;

-- Ensure unique deduplication index on comment_id exists
CREATE UNIQUE INDEX IF NOT EXISTS ig_dm_sessions_comment_id_uidx
  ON public.ig_dm_sessions (comment_id)
  WHERE comment_id IS NOT NULL;

-- 3. public.sales: optional channel column ('web' | 'instagram') for explicit order tagging
ALTER TABLE public.sales
  ADD COLUMN IF NOT EXISTS channel text NOT NULL DEFAULT 'web';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'sales_channel_check'
  ) THEN
    ALTER TABLE public.sales
      ADD CONSTRAINT sales_channel_check
      CHECK (channel IN ('web', 'instagram'));
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';

COMMIT;
