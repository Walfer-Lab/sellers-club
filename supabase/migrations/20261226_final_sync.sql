-- ============================================================================
-- MetricMart Sellers — Consolidated Final Production Schema Sync
-- Target Supabase project: vhdztucelmbajtxgsfgw
--
-- Safe to paste and run directly in the Supabase SQL Editor.
-- 100% idempotent: uses IF NOT EXISTS / ADD COLUMN IF NOT EXISTS and preserves
-- all existing tables, data, orders, wallets, payouts, and legacy columns.
-- ============================================================================

BEGIN;

-- ============================================================================
-- Shared trigger helper for updated_at columns
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_row_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_row_updated_at() FROM PUBLIC, anon, authenticated;

-- ============================================================================
-- 1. public.sellers — ensure storefront profile fields exist
--    Existing columns preserved: id, full_name, email, phone_no
-- ============================================================================
ALTER TABLE public.sellers
  ADD COLUMN IF NOT EXISTS store_handle text,
  ADD COLUMN IF NOT EXISTS bio text;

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

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'sellers_bio_length_check'
  ) THEN
    ALTER TABLE public.sellers
      ADD CONSTRAINT sellers_bio_length_check
      CHECK (bio IS NULL OR char_length(bio) <= 160);
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS sellers_store_handle_lower_uidx
  ON public.sellers (lower(store_handle))
  WHERE store_handle IS NOT NULL AND btrim(store_handle) <> '';

ALTER TABLE public.sellers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Sellers read own profile" ON public.sellers;
CREATE POLICY "Sellers read own profile"
  ON public.sellers
  FOR SELECT
  TO authenticated
  USING (id = auth.uid());

DROP POLICY IF EXISTS "Sellers update own profile" ON public.sellers;
CREATE POLICY "Sellers update own profile"
  ON public.sellers
  FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- ============================================================================
-- 2. public.products — pricing modes & draft/published status
--    Existing columns preserved: id, seller_id, title, description, category,
--    price, discount, asset_url (ZIP ref), image_urls (preview images JSONB),
--    properties (JSONB), is_live, views, created_at
-- ============================================================================
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS pricing_type text NOT NULL DEFAULT 'fixed',
  ADD COLUMN IF NOT EXISTS suggested_price numeric NULL,
  ADD COLUMN IF NOT EXISTS discount_percent integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'draft';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'products_pricing_type_check'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_pricing_type_check
      CHECK (pricing_type IN ('fixed', 'pay_what_you_want', 'free'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'products_suggested_price_check'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_suggested_price_check
      CHECK (suggested_price IS NULL OR suggested_price >= 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'products_discount_percent_check'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_discount_percent_check
      CHECK (discount_percent >= 0 AND discount_percent <= 99);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'products_status_check'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_status_check
      CHECK (status IN ('published', 'draft'));
  END IF;
END $$;

UPDATE public.products
SET
  status = CASE WHEN COALESCE(is_live, false) THEN 'published' ELSE 'draft' END,
  discount_percent = LEAST(99, GREATEST(0, COALESCE(discount, 0)::integer)),
  pricing_type = CASE WHEN COALESCE(price, 0) = 0 THEN 'free' ELSE 'fixed' END
WHERE (status = 'draft' AND COALESCE(is_live, false) = true)
   OR (pricing_type = 'fixed' AND COALESCE(price, 0) = 0)
   OR (discount_percent = 0 AND COALESCE(discount, 0) > 0);

-- ============================================================================
-- 3. public.seller_payout_accounts — encrypted bank & PAN payout details
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.seller_payout_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL UNIQUE REFERENCES public.sellers(id) ON DELETE CASCADE,
  account_holder_name text NOT NULL
    CHECK (char_length(btrim(account_holder_name)) BETWEEN 2 AND 120),
  account_number_encrypted text NOT NULL,
  account_last4 text NOT NULL
    CHECK (account_last4 ~ '^[0-9]{4}$'),
  ifsc_code text NOT NULL
    CHECK (ifsc_code ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  bank_name text NOT NULL
    CHECK (char_length(btrim(bank_name)) BETWEEN 2 AND 120),
  branch_name text
    CHECK (branch_name IS NULL OR char_length(btrim(branch_name)) <= 160),
  account_type text NOT NULL
    CHECK (account_type IN ('savings', 'current')),
  pan_encrypted text NOT NULL,
  pan_last4 text NOT NULL
    CHECK (pan_last4 ~ '^[A-Z0-9]{4}$'),
  gstin text
    CHECK (gstin IS NULL OR gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  razorpay_fund_account_id text,
  verification_status text NOT NULL DEFAULT 'unverified'
    CHECK (verification_status IN ('unverified', 'pending', 'verified', 'rejected')),
  terms_accepted_at timestamptz NOT NULL,
  terms_version text NOT NULL
    CHECK (char_length(btrim(terms_version)) BETWEEN 1 AND 32),
  accepted_ip text
    CHECK (accepted_ip IS NULL OR char_length(accepted_ip) <= 64),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS seller_payout_accounts_seller_id_idx
  ON public.seller_payout_accounts (seller_id);

CREATE INDEX IF NOT EXISTS seller_payout_accounts_created_at_idx
  ON public.seller_payout_accounts (created_at DESC);

DROP TRIGGER IF EXISTS trg_seller_payout_accounts_updated_at ON public.seller_payout_accounts;
CREATE TRIGGER trg_seller_payout_accounts_updated_at
  BEFORE UPDATE ON public.seller_payout_accounts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_row_updated_at();

ALTER TABLE public.seller_payout_accounts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.seller_payout_accounts FROM PUBLIC, anon, authenticated;
GRANT SELECT (
  id,
  seller_id,
  account_holder_name,
  account_last4,
  ifsc_code,
  bank_name,
  branch_name,
  account_type,
  pan_last4,
  gstin,
  razorpay_fund_account_id,
  verification_status,
  terms_accepted_at,
  terms_version,
  created_at,
  updated_at
) ON TABLE public.seller_payout_accounts TO authenticated;
GRANT ALL ON TABLE public.seller_payout_accounts TO service_role;

DROP POLICY IF EXISTS "Sellers read own payout account" ON public.seller_payout_accounts;
CREATE POLICY "Sellers read own payout account"
  ON public.seller_payout_accounts
  FOR SELECT
  TO authenticated
  USING (seller_id = auth.uid());

-- ============================================================================
-- 4. public.ig_accounts — connected Instagram Professional accounts
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.ig_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE CASCADE,
  ig_user_id text NOT NULL UNIQUE,
  username text NOT NULL
    CHECK (char_length(btrim(username)) BETWEEN 1 AND 64),
  profile_pic_url text,
  access_token_encrypted text NOT NULL,
  token_expires_at timestamptz,
  is_connected boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ig_accounts_id_seller_id_key UNIQUE (id, seller_id)
);

CREATE INDEX IF NOT EXISTS ig_accounts_seller_id_idx
  ON public.ig_accounts (seller_id);

CREATE INDEX IF NOT EXISTS ig_accounts_created_at_idx
  ON public.ig_accounts (created_at DESC);

DROP TRIGGER IF EXISTS trg_ig_accounts_updated_at ON public.ig_accounts;
CREATE TRIGGER trg_ig_accounts_updated_at
  BEFORE UPDATE ON public.ig_accounts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_row_updated_at();

ALTER TABLE public.ig_accounts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.ig_accounts FROM PUBLIC, anon, authenticated;
GRANT SELECT (
  id,
  seller_id,
  ig_user_id,
  username,
  profile_pic_url,
  token_expires_at,
  is_connected,
  created_at,
  updated_at
) ON TABLE public.ig_accounts TO authenticated;
GRANT ALL ON TABLE public.ig_accounts TO service_role;

DROP POLICY IF EXISTS "Sellers read own ig accounts" ON public.ig_accounts;
CREATE POLICY "Sellers read own ig accounts"
  ON public.ig_accounts
  FOR SELECT
  TO authenticated
  USING (seller_id = auth.uid());

-- ============================================================================
-- 5. public.ig_automations — Reel comment keyword -> DM rules
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.ig_automations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE CASCADE,
  ig_account_id uuid NOT NULL,
  media_id text NOT NULL,
  media_thumbnail_url text,
  media_caption text,
  trigger_keywords text[] NOT NULL DEFAULT '{}',
  product_id text NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  welcome_message text NOT NULL,
  cta_button_label text NOT NULL DEFAULT 'Get Payment Link'
    CHECK (char_length(btrim(cta_button_label)) BETWEEN 1 AND 20),
  public_reply_variants text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  trigger_count integer NOT NULL DEFAULT 0
    CHECK (trigger_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ig_automations_account_owner_fk
    FOREIGN KEY (ig_account_id, seller_id)
    REFERENCES public.ig_accounts(id, seller_id)
    ON DELETE CASCADE,
  CONSTRAINT ig_automations_id_seller_id_key UNIQUE (id, seller_id)
);

CREATE INDEX IF NOT EXISTS ig_automations_seller_id_idx
  ON public.ig_automations (seller_id);

CREATE INDEX IF NOT EXISTS ig_automations_media_id_idx
  ON public.ig_automations (media_id);

CREATE INDEX IF NOT EXISTS ig_automations_active_account_media_idx
  ON public.ig_automations (ig_account_id, media_id)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS ig_automations_created_at_idx
  ON public.ig_automations (created_at DESC);

ALTER TABLE public.ig_automations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.ig_automations FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ig_automations TO authenticated;
GRANT ALL ON TABLE public.ig_automations TO service_role;

DROP POLICY IF EXISTS "Sellers select own ig automations" ON public.ig_automations;
CREATE POLICY "Sellers select own ig automations"
  ON public.ig_automations
  FOR SELECT
  TO authenticated
  USING (seller_id = auth.uid());

DROP POLICY IF EXISTS "Sellers insert own ig automations" ON public.ig_automations;
CREATE POLICY "Sellers insert own ig automations"
  ON public.ig_automations
  FOR INSERT
  TO authenticated
  WITH CHECK (
    seller_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.products p
      WHERE p.id = product_id
        AND p.seller_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Sellers update own ig automations" ON public.ig_automations;
CREATE POLICY "Sellers update own ig automations"
  ON public.ig_automations
  FOR UPDATE
  TO authenticated
  USING (seller_id = auth.uid())
  WITH CHECK (
    seller_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.products p
      WHERE p.id = product_id
        AND p.seller_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Sellers delete own ig automations" ON public.ig_automations;
CREATE POLICY "Sellers delete own ig automations"
  ON public.ig_automations
  FOR DELETE
  TO authenticated
  USING (seller_id = auth.uid());

-- ============================================================================
-- 6. public.ig_dm_sessions — deduplicated DM & payment link sessions
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.ig_dm_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES public.sellers(id) ON DELETE CASCADE,
  ig_account_id uuid NOT NULL,
  automation_id uuid NOT NULL,
  customer_igsid text NOT NULL,
  comment_id text UNIQUE,
  product_id text REFERENCES public.products(id) ON DELETE SET NULL,
  window_expires_at timestamptz NOT NULL,
  razorpay_payment_link_id text,
  order_id text,
  status text NOT NULL DEFAULT 'welcome_sent'
    CHECK (status IN ('welcome_sent', 'link_sent', 'paid', 'delivered', 'window_expired')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ig_dm_sessions_account_owner_fk
    FOREIGN KEY (ig_account_id, seller_id)
    REFERENCES public.ig_accounts(id, seller_id)
    ON DELETE CASCADE,
  CONSTRAINT ig_dm_sessions_automation_owner_fk
    FOREIGN KEY (automation_id, seller_id)
    REFERENCES public.ig_automations(id, seller_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS ig_dm_sessions_seller_id_idx
  ON public.ig_dm_sessions (seller_id);

CREATE INDEX IF NOT EXISTS ig_dm_sessions_created_at_idx
  ON public.ig_dm_sessions (created_at DESC);

CREATE INDEX IF NOT EXISTS ig_dm_sessions_automation_created_idx
  ON public.ig_dm_sessions (automation_id, created_at DESC);

CREATE INDEX IF NOT EXISTS ig_dm_sessions_order_id_idx
  ON public.ig_dm_sessions (order_id)
  WHERE order_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS ig_dm_sessions_payment_link_id_idx
  ON public.ig_dm_sessions (razorpay_payment_link_id)
  WHERE razorpay_payment_link_id IS NOT NULL;

ALTER TABLE public.ig_dm_sessions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.ig_dm_sessions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.ig_dm_sessions TO authenticated;
GRANT ALL ON TABLE public.ig_dm_sessions TO service_role;

DROP POLICY IF EXISTS "Sellers read own ig dm sessions" ON public.ig_dm_sessions;
CREATE POLICY "Sellers read own ig dm sessions"
  ON public.ig_dm_sessions
  FOR SELECT
  TO authenticated
  USING (seller_id = auth.uid());

-- Refresh PostgREST schema cache
NOTIFY pgrst, 'reload schema';

COMMIT;
