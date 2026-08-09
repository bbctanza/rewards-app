-- Migration 005: Add RPC function to fulfill redemption claims
-- Purpose: Server-side function to mark redemptions as fulfilled by staff
-- Enforces staff/admin authorization and maintains audit logs

CREATE OR REPLACE FUNCTION rpc_fulfill_redemption(
  p_redemption_id UUID
)
RETURNS JSONB AS $$
DECLARE
  v_redemption   redemptions%ROWTYPE;
  v_user_role    user_role;
  v_result       JSONB;
BEGIN
  -- Check authorization: only staff and admin can fulfill redemptions
  v_user_role := get_my_role();
  IF v_user_role NOT IN ('staff', 'admin') THEN
    RAISE EXCEPTION 'FORBIDDEN: Only staff and admin can fulfill redemptions.';
  END IF;

  -- Lock and fetch the redemption record
  SELECT * INTO v_redemption FROM redemptions WHERE id = p_redemption_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Redemption record does not exist.';
  END IF;

  -- Check if already fulfilled
  IF v_redemption.status = 'fulfilled' THEN
    RAISE EXCEPTION 'ALREADY_FULFILLED: This redemption has already been fulfilled.';
  END IF;

  -- Update redemption status to fulfilled
  UPDATE redemptions
    SET status = 'fulfilled', fulfilled_at = now()
    WHERE id = p_redemption_id;

  -- Log this action in audit_logs
  INSERT INTO audit_logs (actor_id, recipient_id, points_delta, action, reason, created_at)
    VALUES (
      auth.uid(),
      v_redemption.student_id,
      0,  -- No points change, just status update
      'redemption_fulfilled',
      'Redemption ' || p_redemption_id || ' marked as fulfilled by staff',
      now()
    );

  -- Return success response
  v_result := jsonb_build_object(
    'success', true,
    'message', 'Redemption marked as fulfilled',
    'redemption_id', p_redemption_id,
    'status', 'fulfilled'
  );

  RETURN v_result;
EXCEPTION WHEN OTHERS THEN
  v_result := jsonb_build_object(
    'success', false,
    'error', SQLERRM
  );
  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permission to authenticated users
-- (Staff/admin check happens inside the function)
GRANT EXECUTE ON FUNCTION rpc_fulfill_redemption(UUID) TO authenticated;
