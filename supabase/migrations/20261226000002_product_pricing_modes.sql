-- Adds pricing mode and explicit draft/published status columns to public.products.
-- Keeps existing `price`, `discount`, and `is_live` columns intact for backward compatibility.

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS pricing_type TEXT NOT NULL DEFAULT 'fixed',
  ADD COLUMN IF NOT EXISTS suggested_price NUMERIC NULL,
  ADD COLUMN IF NOT EXISTS discount_percent INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'draft';

-- Ensure safe value constraints (idempotent via DO block)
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

-- Backfill existing rows from legacy columns without altering existing prices
UPDATE public.products
SET
  status = CASE WHEN COALESCE(is_live, false) THEN 'published' ELSE 'draft' END,
  discount_percent = LEAST(99, GREATEST(0, COALESCE(discount, 0)::INTEGER)),
  pricing_type = CASE WHEN COALESCE(price, 0) = 0 THEN 'free' ELSE 'fixed' END
WHERE status = 'draft' AND COALESCE(is_live, false) = true
   OR (pricing_type = 'fixed' AND COALESCE(price, 0) = 0)
   OR (discount_percent = 0 AND COALESCE(discount, 0) > 0);
