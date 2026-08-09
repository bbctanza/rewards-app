-- Migration 005: Add max_completions_per_user column to quests table
ALTER TABLE public.quests
  ADD COLUMN IF NOT EXISTS max_completions_per_user INTEGER NULL;

COMMENT ON COLUMN public.quests.max_completions_per_user IS
  'Maximum number of times a single user can complete this quest. NULL = unlimited.';
