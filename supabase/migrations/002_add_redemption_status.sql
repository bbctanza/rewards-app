-- Migration 002: Add status column to redemptions (unclaimed, claimed, fulfilled)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'redemption_status') THEN
        CREATE TYPE redemption_status AS ENUM ('unclaimed', 'claimed', 'fulfilled');
    END IF;
END $$;

ALTER TABLE redemptions 
  ADD COLUMN IF NOT EXISTS status redemption_status NOT NULL DEFAULT 'claimed';

CREATE INDEX IF NOT EXISTS idx_redemptions_status ON redemptions(status);

-- Update RLS policy for staff/admin updates on redemptions
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies 
    WHERE tablename = 'redemptions' AND policyname = 'redemptions: staff/admin update status'
  ) THEN
    CREATE POLICY "redemptions: staff/admin update status" ON redemptions
      FOR UPDATE USING (get_my_role() IN ('staff', 'admin'));
  END IF;
END $$;
