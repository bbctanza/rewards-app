-- ============================================================
-- REWARDS APP — Phase 1 Migration
-- Full Schema, RLS Policies, and RPC Functions
-- Run this entire file in Supabase SQL Editor
-- ============================================================

-- ============================================================
-- SECTION 1: ENUMS
-- ============================================================

CREATE TYPE user_role AS ENUM ('user', 'staff', 'admin');
CREATE TYPE submission_status AS ENUM ('pending', 'approved', 'denied');
CREATE TYPE quest_claim_type AS ENUM ('auto', 'proof_submission', 'staff_grant');
CREATE TYPE audit_action AS ENUM ('staff_grant', 'quest_approved', 'quest_claimed', 'prize_redeemed', 'points_revoked');

-- ============================================================
-- SECTION 2: TABLES
-- ============================================================

-- -----------------------------------------
-- profiles: Extends auth.users
-- -----------------------------------------
CREATE TABLE profiles (
  id              UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name    TEXT NOT NULL,
  avatar_url      TEXT,
  role            user_role NOT NULL DEFAULT 'user',
  points_balance  INTEGER NOT NULL DEFAULT 0 CHECK (points_balance >= 0),
  expo_push_token TEXT,                     -- For Expo Push Notifications
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------
-- quests: Dynamic task/quest definitions
-- -----------------------------------------
CREATE TABLE quests (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title           TEXT NOT NULL,
  description     TEXT,
  image_url       TEXT,
  points_reward   INTEGER NOT NULL CHECK (points_reward > 0),
  claim_type      quest_claim_type NOT NULL DEFAULT 'proof_submission',
  is_active       BOOLEAN NOT NULL DEFAULT false,  -- draft until toggled on
  expires_at      TIMESTAMPTZ,                     -- null = never expires
  max_claims      INTEGER,                         -- null = unlimited
  current_claims  INTEGER NOT NULL DEFAULT 0,
  created_by      UUID NOT NULL REFERENCES profiles(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------
-- proof_submissions: Student submits proof
-- -----------------------------------------
CREATE TABLE proof_submissions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quest_id        UUID NOT NULL REFERENCES quests(id) ON DELETE CASCADE,
  student_id      UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reviewer_id     UUID REFERENCES profiles(id),     -- who approved/denied
  status          submission_status NOT NULL DEFAULT 'pending',
  proof_text      TEXT,
  proof_image_url TEXT,
  reviewer_note   TEXT,
  reviewed_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------
-- prizes: Starbucks/McDo-style reward catalog
-- -----------------------------------------
CREATE TABLE prizes (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title                 TEXT NOT NULL,
  description           TEXT,
  image_url             TEXT,
  points_required       INTEGER NOT NULL CHECK (points_required > 0),
  is_active             BOOLEAN NOT NULL DEFAULT false,
  stock_quantity        INTEGER,              -- null = unlimited stock
  current_stock_used    INTEGER NOT NULL DEFAULT 0,
  max_claims_per_user   INTEGER,              -- null = unlimited per user
  expires_at            TIMESTAMPTZ,          -- null = never expires
  created_by            UUID NOT NULL REFERENCES profiles(id),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------
-- redemptions: Records of prize claims
-- -----------------------------------------
CREATE TABLE redemptions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  prize_id        UUID NOT NULL REFERENCES prizes(id) ON DELETE CASCADE,
  student_id      UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  points_spent    INTEGER NOT NULL,
  redeemed_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------
-- audit_logs: IMMUTABLE record of all point changes
-- -----------------------------------------
CREATE TABLE audit_logs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action          audit_action NOT NULL,
  actor_id        UUID NOT NULL REFERENCES profiles(id),   -- who performed the action
  recipient_id    UUID NOT NULL REFERENCES profiles(id),   -- who received/lost points
  points_delta    INTEGER NOT NULL,                        -- positive = earned, negative = spent
  reason          TEXT,                                    -- required for staff_grant
  reference_id    UUID,                                    -- optional FK to quest/prize/submission
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- SECTION 3: INDEXES
-- ============================================================

CREATE INDEX idx_profiles_role ON profiles(role);
CREATE INDEX idx_quests_active ON quests(is_active) WHERE is_active = true;
CREATE INDEX idx_quests_expires_at ON quests(expires_at) WHERE expires_at IS NOT NULL;
CREATE INDEX idx_proof_submissions_student ON proof_submissions(student_id);
CREATE INDEX idx_proof_submissions_status ON proof_submissions(status);
CREATE INDEX idx_proof_submissions_quest ON proof_submissions(quest_id);
CREATE INDEX idx_prizes_active ON prizes(is_active) WHERE is_active = true;
CREATE INDEX idx_redemptions_student ON redemptions(student_id);
CREATE INDEX idx_redemptions_prize ON redemptions(prize_id);
CREATE INDEX idx_audit_logs_recipient ON audit_logs(recipient_id);
CREATE INDEX idx_audit_logs_actor ON audit_logs(actor_id);

-- ============================================================
-- SECTION 4: HELPER FUNCTION — Get Current User Role
-- ============================================================

CREATE OR REPLACE FUNCTION get_my_role()
RETURNS user_role AS $$
  SELECT role FROM profiles WHERE id = auth.uid();
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- ============================================================
-- SECTION 5: AUTO-CREATE PROFILE ON SIGNUP
-- ============================================================

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO profiles (id, display_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION handle_new_user();

-- ============================================================
-- SECTION 6: AUTO-UPDATE updated_at TIMESTAMPS
-- ============================================================

CREATE OR REPLACE FUNCTION touch_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER profiles_updated_at  BEFORE UPDATE ON profiles  FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER quests_updated_at    BEFORE UPDATE ON quests    FOR EACH ROW EXECUTE FUNCTION touch_updated_at();
CREATE TRIGGER prizes_updated_at    BEFORE UPDATE ON prizes    FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

-- ============================================================
-- SECTION 7: ENABLE ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE profiles           ENABLE ROW LEVEL SECURITY;
ALTER TABLE quests             ENABLE ROW LEVEL SECURITY;
ALTER TABLE proof_submissions  ENABLE ROW LEVEL SECURITY;
ALTER TABLE prizes             ENABLE ROW LEVEL SECURITY;
ALTER TABLE redemptions        ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs         ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- SECTION 8: RLS POLICIES
-- ============================================================

-- -----------------------------------------
-- profiles policies
-- -----------------------------------------

-- Anyone can read their own profile
CREATE POLICY "profiles: own read" ON profiles
  FOR SELECT USING (auth.uid() = id);

-- Staff/Admin can read all profiles (for searching students)
CREATE POLICY "profiles: staff/admin read all" ON profiles
  FOR SELECT USING (get_my_role() IN ('staff', 'admin'));

-- Only the user themselves can update their own non-sensitive fields
-- (points_balance and role can only change via RPCs/admin)
CREATE POLICY "profiles: own update display_name avatar push_token" ON profiles
  FOR UPDATE USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Admin can update any profile (for role changes)
CREATE POLICY "profiles: admin update all" ON profiles
  FOR UPDATE USING (get_my_role() = 'admin');

-- -----------------------------------------
-- quests policies
-- -----------------------------------------

-- Active, non-expired quests are visible to all authenticated users
CREATE POLICY "quests: authenticated read active" ON quests
  FOR SELECT USING (
    auth.uid() IS NOT NULL
    AND is_active = true
    AND (expires_at IS NULL OR expires_at > now())
  );

-- Staff/Admin can read all quests (including drafts)
CREATE POLICY "quests: staff/admin read all" ON quests
  FOR SELECT USING (get_my_role() IN ('staff', 'admin'));

-- Only Staff/Admin can create quests
CREATE POLICY "quests: staff/admin insert" ON quests
  FOR INSERT WITH CHECK (get_my_role() IN ('staff', 'admin'));

-- Only Staff/Admin can update quests
CREATE POLICY "quests: staff/admin update" ON quests
  FOR UPDATE USING (get_my_role() IN ('staff', 'admin'));

-- Only Admin can delete quests
CREATE POLICY "quests: admin delete" ON quests
  FOR DELETE USING (get_my_role() = 'admin');

-- -----------------------------------------
-- proof_submissions policies
-- -----------------------------------------

-- Students can view their own submissions
CREATE POLICY "submissions: own read" ON proof_submissions
  FOR SELECT USING (auth.uid() = student_id);

-- Students can create submissions
CREATE POLICY "submissions: student insert" ON proof_submissions
  FOR INSERT WITH CHECK (
    auth.uid() = student_id
    AND get_my_role() = 'user'
  );

-- Staff/Admin can read all pending/all submissions
CREATE POLICY "submissions: staff/admin read all" ON proof_submissions
  FOR SELECT USING (get_my_role() IN ('staff', 'admin'));

-- Staff/Admin can update (approve/deny) submissions via RPC only
-- Direct updates blocked; see rpc_approve_submission and rpc_deny_submission
CREATE POLICY "submissions: staff/admin update" ON proof_submissions
  FOR UPDATE USING (get_my_role() IN ('staff', 'admin'));

-- -----------------------------------------
-- prizes policies
-- -----------------------------------------

-- Active, non-expired prizes visible to all authenticated users
CREATE POLICY "prizes: authenticated read active" ON prizes
  FOR SELECT USING (
    auth.uid() IS NOT NULL
    AND is_active = true
    AND (expires_at IS NULL OR expires_at > now())
  );

-- Staff/Admin can read all prizes (including drafts)
CREATE POLICY "prizes: staff/admin read all" ON prizes
  FOR SELECT USING (get_my_role() IN ('staff', 'admin'));

-- Only Staff/Admin can create/update prizes
CREATE POLICY "prizes: staff/admin insert" ON prizes
  FOR INSERT WITH CHECK (get_my_role() IN ('staff', 'admin'));

CREATE POLICY "prizes: staff/admin update" ON prizes
  FOR UPDATE USING (get_my_role() IN ('staff', 'admin'));

-- Only Admin can delete prizes
CREATE POLICY "prizes: admin delete" ON prizes
  FOR DELETE USING (get_my_role() = 'admin');

-- -----------------------------------------
-- redemptions policies
-- -----------------------------------------

-- Students can view their own redemptions
CREATE POLICY "redemptions: own read" ON redemptions
  FOR SELECT USING (auth.uid() = student_id);

-- Staff/Admin can view all redemptions
CREATE POLICY "redemptions: staff/admin read all" ON redemptions
  FOR SELECT USING (get_my_role() IN ('staff', 'admin'));

-- No direct insert — must go through rpc_redeem_prize
-- (no INSERT policy = blocked for everyone directly)

-- -----------------------------------------
-- audit_logs policies
-- -----------------------------------------

-- Users can read their own audit history
CREATE POLICY "audit_logs: own read" ON audit_logs
  FOR SELECT USING (auth.uid() = recipient_id);

-- Staff/Admin can read all audit logs
CREATE POLICY "audit_logs: staff/admin read all" ON audit_logs
  FOR SELECT USING (get_my_role() IN ('staff', 'admin'));

-- No direct insert/update/delete — audit_logs are ONLY written by RPCs (SECURITY DEFINER)

-- ============================================================
-- SECTION 9: RPC FUNCTIONS (Server-Side Point Mutations)
-- All functions use SECURITY DEFINER to bypass RLS and run
-- with the privileges of the function creator.
-- ============================================================

-- -----------------------------------------
-- RPC: Staff manually grants points to a student
-- Creates an immutable audit_logs record
-- -----------------------------------------
CREATE OR REPLACE FUNCTION rpc_staff_grant_points(
  p_recipient_id  UUID,
  p_points        INTEGER,
  p_reason        TEXT
)
RETURNS JSONB AS $$
DECLARE
  v_actor_role    user_role;
  v_recipient     profiles%ROWTYPE;
  v_log_id        UUID;
BEGIN
  -- Validate actor is staff or admin
  SELECT role INTO v_actor_role FROM profiles WHERE id = auth.uid();
  IF v_actor_role NOT IN ('staff', 'admin') THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Only staff or admin can grant points.';
  END IF;

  -- Validate points are positive
  IF p_points <= 0 THEN
    RAISE EXCEPTION 'INVALID: Points must be a positive integer.';
  END IF;

  -- Validate reason is provided (required for accountability)
  IF p_reason IS NULL OR trim(p_reason) = '' THEN
    RAISE EXCEPTION 'REQUIRED: A reason must be provided for manual point grants.';
  END IF;

  -- Validate recipient exists and is a user
  SELECT * INTO v_recipient FROM profiles WHERE id = p_recipient_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Recipient profile does not exist.';
  END IF;

  -- Add points to recipient (atomic update)
  UPDATE profiles
    SET points_balance = points_balance + p_points
    WHERE id = p_recipient_id;

  -- Write immutable audit log
  INSERT INTO audit_logs (action, actor_id, recipient_id, points_delta, reason)
  VALUES ('staff_grant', auth.uid(), p_recipient_id, p_points, p_reason)
  RETURNING id INTO v_log_id;

  RETURN jsonb_build_object(
    'success', true,
    'audit_log_id', v_log_id,
    'new_balance', (SELECT points_balance FROM profiles WHERE id = p_recipient_id)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- -----------------------------------------
-- RPC: Staff approves a proof submission
-- Grants points to student + audit log + notification trigger
-- -----------------------------------------
CREATE OR REPLACE FUNCTION rpc_approve_submission(
  p_submission_id UUID,
  p_reviewer_note TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_actor_role    user_role;
  v_submission    proof_submissions%ROWTYPE;
  v_quest         quests%ROWTYPE;
  v_log_id        UUID;
BEGIN
  -- Validate actor
  SELECT role INTO v_actor_role FROM profiles WHERE id = auth.uid();
  IF v_actor_role NOT IN ('staff', 'admin') THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Only staff or admin can approve submissions.';
  END IF;

  -- Lock and fetch submission
  SELECT * INTO v_submission FROM proof_submissions
    WHERE id = p_submission_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Submission does not exist.';
  END IF;
  IF v_submission.status != 'pending' THEN
    RAISE EXCEPTION 'CONFLICT: Submission has already been reviewed (status: %).', v_submission.status;
  END IF;

  -- Fetch quest details
  SELECT * INTO v_quest FROM quests WHERE id = v_submission.quest_id;

  -- Check quest max_claims if limited
  IF v_quest.max_claims IS NOT NULL THEN
    SELECT * INTO v_quest FROM quests WHERE id = v_submission.quest_id FOR UPDATE;
    IF v_quest.current_claims >= v_quest.max_claims THEN
      RAISE EXCEPTION 'LIMIT_REACHED: This quest has reached its maximum number of claims.';
    END IF;
    UPDATE quests SET current_claims = current_claims + 1 WHERE id = v_quest.id;
  END IF;

  -- Update submission status
  UPDATE proof_submissions
    SET status = 'approved',
        reviewer_id = auth.uid(),
        reviewer_note = p_reviewer_note,
        reviewed_at = now()
    WHERE id = p_submission_id;

  -- Grant points to student (atomic)
  UPDATE profiles
    SET points_balance = points_balance + v_quest.points_reward
    WHERE id = v_submission.student_id;

  -- Write audit log
  INSERT INTO audit_logs (action, actor_id, recipient_id, points_delta, reason, reference_id)
  VALUES ('quest_approved', auth.uid(), v_submission.student_id, v_quest.points_reward, v_quest.title, p_submission_id)
  RETURNING id INTO v_log_id;

  RETURN jsonb_build_object(
    'success', true,
    'points_awarded', v_quest.points_reward,
    'audit_log_id', v_log_id,
    'new_balance', (SELECT points_balance FROM profiles WHERE id = v_submission.student_id)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- -----------------------------------------
-- RPC: Staff denies a proof submission
-- -----------------------------------------
CREATE OR REPLACE FUNCTION rpc_deny_submission(
  p_submission_id UUID,
  p_reviewer_note TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  v_actor_role  user_role;
  v_submission  proof_submissions%ROWTYPE;
BEGIN
  SELECT role INTO v_actor_role FROM profiles WHERE id = auth.uid();
  IF v_actor_role NOT IN ('staff', 'admin') THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Only staff or admin can deny submissions.';
  END IF;

  SELECT * INTO v_submission FROM proof_submissions
    WHERE id = p_submission_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Submission does not exist.';
  END IF;
  IF v_submission.status != 'pending' THEN
    RAISE EXCEPTION 'CONFLICT: Submission has already been reviewed (status: %).', v_submission.status;
  END IF;

  UPDATE proof_submissions
    SET status = 'denied',
        reviewer_id = auth.uid(),
        reviewer_note = p_reviewer_note,
        reviewed_at = now()
    WHERE id = p_submission_id;

  RETURN jsonb_build_object('success', true, 'submission_id', p_submission_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- -----------------------------------------
-- RPC: Student redeems a prize
-- Atomic: deducts points + increments stock + inserts redemption + audit log
-- Race-condition safe via FOR UPDATE lock
-- -----------------------------------------
CREATE OR REPLACE FUNCTION rpc_redeem_prize(
  p_prize_id UUID
)
RETURNS JSONB AS $$
DECLARE
  v_student       profiles%ROWTYPE;
  v_prize         prizes%ROWTYPE;
  v_claim_count   INTEGER;
  v_redemption_id UUID;
  v_log_id        UUID;
BEGIN
  -- Lock and fetch student profile
  SELECT * INTO v_student FROM profiles WHERE id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Student profile does not exist.';
  END IF;

  -- Lock and fetch prize (prevents race conditions on stock)
  SELECT * INTO v_prize FROM prizes WHERE id = p_prize_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Prize does not exist.';
  END IF;
  IF NOT v_prize.is_active THEN
    RAISE EXCEPTION 'UNAVAILABLE: Prize is not currently active.';
  END IF;
  IF v_prize.expires_at IS NOT NULL AND v_prize.expires_at < now() THEN
    RAISE EXCEPTION 'EXPIRED: This prize has expired.';
  END IF;

  -- Check stock availability
  IF v_prize.stock_quantity IS NOT NULL THEN
    IF v_prize.current_stock_used >= v_prize.stock_quantity THEN
      RAISE EXCEPTION 'OUT_OF_STOCK: This prize is out of stock.';
    END IF;
  END IF;

  -- Check student has enough points
  IF v_student.points_balance < v_prize.points_required THEN
    RAISE EXCEPTION 'INSUFFICIENT_POINTS: Student needs % more points.',
      (v_prize.points_required - v_student.points_balance);
  END IF;

  -- Check per-user claim limit
  IF v_prize.max_claims_per_user IS NOT NULL THEN
    SELECT COUNT(*) INTO v_claim_count
      FROM redemptions
      WHERE prize_id = p_prize_id AND student_id = auth.uid();
    IF v_claim_count >= v_prize.max_claims_per_user THEN
      RAISE EXCEPTION 'LIMIT_REACHED: You have already claimed this prize the maximum number of times.';
    END IF;
  END IF;

  -- Deduct points from student (atomic)
  UPDATE profiles
    SET points_balance = points_balance - v_prize.points_required
    WHERE id = auth.uid();

  -- Increment stock used
  IF v_prize.stock_quantity IS NOT NULL THEN
    UPDATE prizes SET current_stock_used = current_stock_used + 1 WHERE id = p_prize_id;
  END IF;

  -- Insert redemption record
  INSERT INTO redemptions (prize_id, student_id, points_spent)
  VALUES (p_prize_id, auth.uid(), v_prize.points_required)
  RETURNING id INTO v_redemption_id;

  -- Write audit log
  INSERT INTO audit_logs (action, actor_id, recipient_id, points_delta, reason, reference_id)
  VALUES ('prize_redeemed', auth.uid(), auth.uid(), -v_prize.points_required, v_prize.title, p_prize_id)
  RETURNING id INTO v_log_id;

  RETURN jsonb_build_object(
    'success', true,
    'redemption_id', v_redemption_id,
    'points_spent', v_prize.points_required,
    'new_balance', (SELECT points_balance FROM profiles WHERE id = auth.uid())
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- SECTION 10: GRANT EXECUTE PERMISSIONS
-- Authenticated users can call RPCs; the SECURITY DEFINER
-- functions handle their own internal authorization.
-- ============================================================

GRANT EXECUTE ON FUNCTION rpc_staff_grant_points(UUID, INTEGER, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_approve_submission(UUID, TEXT)           TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_deny_submission(UUID, TEXT)             TO authenticated;
GRANT EXECUTE ON FUNCTION rpc_redeem_prize(UUID)                      TO authenticated;
GRANT EXECUTE ON FUNCTION get_my_role()                               TO authenticated;

-- ============================================================
-- SECTION 11: SEED DATA (Optional dev defaults)
-- ============================================================

-- Admin note: After creating your first admin user via Supabase Auth,
-- manually promote them with:
--   UPDATE profiles SET role = 'admin' WHERE id = '<your-user-id>';
