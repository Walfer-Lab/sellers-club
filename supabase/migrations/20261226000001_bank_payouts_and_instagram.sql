-- Phase 1: Bank Payout Accounts & Instagram DM Sales Channel Schema
-- Target Supabase project: vhdztucelmbajtxgsfgw
-- Non-destructive migration: preserves existing sellers, wallets, withdrawal_requests, and UPI history.

BEGIN;

-- ============================================================
-- Shared trigger helper for updated_at columns
-- ============================================================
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

-- ============================================================
-- 1. seller_payout_accounts (encrypted bank + PAN details)
-- ============================================================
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

-- Column-level restriction: ciphertext columns and accepted_ip are never readable by browser clients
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

-- Writes are strictly performed server-side via service_role so sellers cannot
-- bypass encryption or self-assign verification_status / razorpay_fund_account_id.

-- ============================================================
-- 2. ig_accounts (connected Instagram Professional accounts)
-- ============================================================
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

-- Column-level restriction: encrypted OAuth access tokens are strictly server-only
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

-- ============================================================
-- 3. ig_automations (comment/media keyword -> DM rules)
-- ============================================================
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

-- ============================================================
-- 4. ig_dm_sessions (deduplicated DM & checkout sessions)
-- ============================================================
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

-- Session creation and status transitions are strictly performed server-side via service_role.

COMMIT;
