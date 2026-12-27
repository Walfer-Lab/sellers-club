-- ============================================================================
-- MetricMart Sellers — Detailed Instagram Channel Analytics Migration
-- Target Supabase project: vhdztucelmbajtxgsfgw
-- Safe, idempotent migration (preserves all existing rows and columns).
-- ============================================================================

BEGIN;

-- 1. Enrich public.ig_dm_sessions with username, comment text, media & step timestamps
ALTER TABLE public.ig_dm_sessions
  ADD COLUMN IF NOT EXISTS customer_username text,
  ADD COLUMN IF NOT EXISTS comment_text text,
  ADD COLUMN IF NOT EXISTS media_id text,
  ADD COLUMN IF NOT EXISTS cta_clicked_at timestamptz,
  ADD COLUMN IF NOT EXISTS paid_at timestamptz;

CREATE INDEX IF NOT EXISTS ig_dm_sessions_seller_created_idx
  ON public.ig_dm_sessions (seller_id, created_at DESC);

CREATE INDEX IF NOT EXISTS ig_dm_sessions_automation_status_idx
  ON public.ig_dm_sessions (automation_id, status);

-- 2. Track every incoming non-self Instagram comment (received vs triggered)
CREATE TABLE IF NOT EXISTS public.ig_comment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE CASCADE,
  ig_account_id uuid NOT NULL,
  automation_id uuid REFERENCES public.ig_automations(id) ON DELETE SET NULL,
  media_id text NOT NULL,
  comment_id text NOT NULL UNIQUE,
  commenter_igsid text NOT NULL,
  commenter_username text,
  comment_text text,
  outcome text NOT NULL
    CHECK (outcome IN ('triggered', 'no_automation', 'keyword_mismatch', 'duplicate', 'dm_failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ig_comment_events_account_owner_fk
    FOREIGN KEY (ig_account_id, seller_id)
    REFERENCES public.ig_accounts(id, seller_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS ig_comment_events_seller_created_idx
  ON public.ig_comment_events (seller_id, created_at DESC);

CREATE INDEX IF NOT EXISTS ig_comment_events_account_outcome_idx
  ON public.ig_comment_events (ig_account_id, outcome);

CREATE INDEX IF NOT EXISTS ig_comment_events_media_id_idx
  ON public.ig_comment_events (media_id);

ALTER TABLE public.ig_comment_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.ig_comment_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.ig_comment_events TO authenticated;
GRANT ALL ON TABLE public.ig_comment_events TO service_role;

DROP POLICY IF EXISTS "Sellers read own ig comment events" ON public.ig_comment_events;
CREATE POLICY "Sellers read own ig comment events"
  ON public.ig_comment_events
  FOR SELECT
  TO authenticated
  USING (seller_id = auth.uid());

NOTIFY pgrst, 'reload schema';

COMMIT;
