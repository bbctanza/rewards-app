-- Migration 003: Add prize soft delete, archive, and restoration RPCs

-- 1. Add soft delete and scheduled archive deletion columns to prizes table
ALTER TABLE public.prizes ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.prizes ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ NULL;
ALTER TABLE public.prizes ADD COLUMN IF NOT EXISTS scheduled_deletion_at TIMESTAMPTZ NULL;

-- 2. RPC to soft delete a reward with audit logging
CREATE OR REPLACE FUNCTION rpc_soft_delete_prize(p_prize_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_actor_id UUID;
  v_prize public.prizes%ROWTYPE;
BEGIN
  v_actor_id := auth.uid();
  
  SELECT * INTO v_prize FROM public.prizes WHERE id = p_prize_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Reward not found';
  END IF;

  UPDATE public.prizes
  SET is_deleted = true,
      is_active = false
  WHERE id = p_prize_id;

  INSERT INTO public.audit_logs (
    actor_id,
    action,
    details
  ) VALUES (
    v_actor_id,
    'soft_delete_prize',
    jsonb_build_object(
      'prize_id', p_prize_id,
      'title', v_prize.title,
      'prize_snapshot', to_jsonb(v_prize)
    )
  );
END;
$$;

-- 3. RPC to archive a reward (sets 15-day auto deletion schedule) with audit logging
CREATE OR REPLACE FUNCTION rpc_archive_prize(p_prize_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_actor_id UUID;
  v_prize public.prizes%ROWTYPE;
BEGIN
  v_actor_id := auth.uid();
  
  SELECT * INTO v_prize FROM public.prizes WHERE id = p_prize_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Reward not found';
  END IF;

  UPDATE public.prizes
  SET is_active = false,
      archived_at = NOW(),
      scheduled_deletion_at = NOW() + INTERVAL '15 days'
  WHERE id = p_prize_id;

  INSERT INTO public.audit_logs (
    actor_id,
    action,
    details
  ) VALUES (
    v_actor_id,
    'archive_prize',
    jsonb_build_object(
      'prize_id', p_prize_id,
      'title', v_prize.title,
      'scheduled_deletion_at', NOW() + INTERVAL '15 days',
      'prize_snapshot', to_jsonb(v_prize)
    )
  );
END;
$$;

-- 4. RPC to restore a soft deleted or archived reward
CREATE OR REPLACE FUNCTION rpc_restore_prize(p_prize_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_actor_id UUID;
  v_prize public.prizes%ROWTYPE;
BEGIN
  v_actor_id := auth.uid();
  
  SELECT * INTO v_prize FROM public.prizes WHERE id = p_prize_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Reward not found';
  END IF;

  UPDATE public.prizes
  SET is_deleted = false,
      archived_at = NULL,
      scheduled_deletion_at = NULL,
      is_active = true
  WHERE id = p_prize_id;

  INSERT INTO public.audit_logs (
    actor_id,
    action,
    details
  ) VALUES (
    v_actor_id,
    'restore_prize',
    jsonb_build_object(
      'prize_id', p_prize_id,
      'title', v_prize.title
    )
  );
END;
$$;
