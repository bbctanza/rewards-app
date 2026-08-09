-- Migration 004: Add quest soft delete, archive, and restoration RPCs

ALTER TABLE public.quests ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.quests ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ NULL;
ALTER TABLE public.quests ADD COLUMN IF NOT EXISTS scheduled_deletion_at TIMESTAMPTZ NULL;

-- 1. RPC to soft delete a quest with audit logging
CREATE OR REPLACE FUNCTION rpc_soft_delete_quest(p_quest_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_actor_id UUID;
  v_quest public.quests%ROWTYPE;
BEGIN
  v_actor_id := auth.uid();
  
  SELECT * INTO v_quest FROM public.quests WHERE id = p_quest_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quest not found';
  END IF;

  UPDATE public.quests
  SET is_deleted = true,
      is_active = false
  WHERE id = p_quest_id;

  INSERT INTO public.audit_logs (
    actor_id,
    action,
    details
  ) VALUES (
    v_actor_id,
    'soft_delete_quest',
    jsonb_build_object(
      'quest_id', p_quest_id,
      'title', v_quest.title,
      'quest_snapshot', to_jsonb(v_quest)
    )
  );
END;
$$;

-- 2. RPC to archive a quest with audit logging
CREATE OR REPLACE FUNCTION rpc_archive_quest(p_quest_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_actor_id UUID;
  v_quest public.quests%ROWTYPE;
BEGIN
  v_actor_id := auth.uid();
  
  SELECT * INTO v_quest FROM public.quests WHERE id = p_quest_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quest not found';
  END IF;

  UPDATE public.quests
  SET is_active = false,
      archived_at = NOW(),
      scheduled_deletion_at = NOW() + INTERVAL '15 days'
  WHERE id = p_quest_id;

  INSERT INTO public.audit_logs (
    actor_id,
    action,
    details
  ) VALUES (
    v_actor_id,
    'archive_quest',
    jsonb_build_object(
      'quest_id', p_quest_id,
      'title', v_quest.title,
      'scheduled_deletion_at', NOW() + INTERVAL '15 days',
      'quest_snapshot', to_jsonb(v_quest)
    )
  );
END;
$$;

-- 3. RPC to restore a quest
CREATE OR REPLACE FUNCTION rpc_restore_quest(p_quest_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_actor_id UUID;
  v_quest public.quests%ROWTYPE;
BEGIN
  v_actor_id := auth.uid();
  
  SELECT * INTO v_quest FROM public.quests WHERE id = p_quest_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quest not found';
  END IF;

  UPDATE public.quests
  SET is_deleted = false,
      archived_at = NULL,
      scheduled_deletion_at = NULL,
      is_active = true
  WHERE id = p_quest_id;

  INSERT INTO public.audit_logs (
    actor_id,
    action,
    details
  ) VALUES (
    v_actor_id,
    'restore_quest',
    jsonb_build_object(
      'quest_id', p_quest_id,
      'title', v_quest.title
    )
  );
END;
$$;
