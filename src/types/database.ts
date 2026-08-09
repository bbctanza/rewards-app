export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserRole = "user" | "staff" | "admin";
export type SubmissionStatus = "pending" | "approved" | "denied" | "rejected";
export type QuestClaimType = "auto" | "proof_submission" | "staff_grant";
export type RedemptionStatus = "unclaimed" | "claimed" | "fulfilled";
export type AuditAction =
  | "staff_grant"
  | "quest_approved"
  | "quest_rejected"
  | "quest_claimed"
  | "prize_redeemed"
  | "points_revoked";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string;
          avatar_url: string | null;
          role: UserRole;
          points_balance: number;
          expo_push_token: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name: string;
          avatar_url?: string | null;
          role?: UserRole;
          points_balance?: number;
          expo_push_token?: string | null;
        };
        Update: {
          display_name?: string;
          avatar_url?: string | null;
          expo_push_token?: string | null;
        };
      };
      quests: {
        Row: {
          id: string;
          title: string;
          description: string | null;
          image_url: string | null;
          points_reward: number;
          claim_type: QuestClaimType;
          is_active: boolean;
          is_deleted?: boolean;
          archived_at?: string | null;
          scheduled_deletion_at?: string | null;
          expires_at: string | null;
          max_claims: number | null;
          current_claims: number;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          title: string;
          description?: string | null;
          image_url?: string | null;
          points_reward: number;
          claim_type?: QuestClaimType;
          is_active?: boolean;
          is_deleted?: boolean;
          archived_at?: string | null;
          scheduled_deletion_at?: string | null;
          expires_at?: string | null;
          max_claims?: number | null;
          created_by: string;
        };
        Update: {
          title?: string;
          description?: string | null;
          image_url?: string | null;
          points_reward?: number;
          claim_type?: QuestClaimType;
          is_active?: boolean;
          is_deleted?: boolean;
          archived_at?: string | null;
          scheduled_deletion_at?: string | null;
          expires_at?: string | null;
          max_claims?: number | null;
        };
      };
      proof_submissions: {
        Row: {
          id: string;
          quest_id: string;
          student_id: string;
          reviewer_id: string | null;
          status: SubmissionStatus;
          proof_text: string | null;
          proof_image_url: string | null;
          reviewer_note: string | null;
          reviewed_at: string | null;
          created_at: string;
        };
        Insert: {
          quest_id: string;
          student_id: string;
          proof_text?: string | null;
          proof_image_url?: string | null;
        };
        Update: {
          status?: SubmissionStatus;
          reviewer_id?: string | null;
          reviewer_note?: string | null;
          reviewed_at?: string | null;
        };
      };
      prizes: {
        Row: {
          id: string;
          title: string;
          description: string | null;
          image_url: string | null;
          points_required: number;
          is_active: boolean;
          is_deleted?: boolean;
          archived_at?: string | null;
          scheduled_deletion_at?: string | null;
          stock_quantity: number | null;
          current_stock_used: number;
          max_claims_per_user: number | null;
          expires_at: string | null;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          title: string;
          description?: string | null;
          image_url?: string | null;
          points_required: number;
          is_active?: boolean;
          is_deleted?: boolean;
          archived_at?: string | null;
          scheduled_deletion_at?: string | null;
          stock_quantity?: number | null;
          max_claims_per_user?: number | null;
          expires_at?: string | null;
          created_by: string;
        };
        Update: {
          title?: string;
          description?: string | null;
          image_url?: string | null;
          points_required?: number;
          is_active?: boolean;
          is_deleted?: boolean;
          archived_at?: string | null;
          scheduled_deletion_at?: string | null;
          stock_quantity?: number | null;
          max_claims_per_user?: number | null;
          expires_at?: string | null;
        };
      };
      redemptions: {
        Row: {
          id: string;
          prize_id: string;
          student_id: string;
          points_spent: number;
          redeemed_at: string;
          status: RedemptionStatus;
        };
        Insert: {
          prize_id: string;
          student_id: string;
          points_spent: number;
          status?: RedemptionStatus;
        };
        Update: {
          status?: RedemptionStatus;
        };
      };
      audit_logs: {
        Row: {
          id: string;
          action: AuditAction;
          actor_id: string;
          recipient_id: string;
          points_delta: number;
          reason: string | null;
          reference_id: string | null;
          created_at: string;
        };
        Insert: never;
        Update: never;
      };
    };
    Functions: {
      rpc_staff_grant_points: {
        Args: { p_recipient_id: string; p_points: number; p_reason: string };
        Returns: {
          success: boolean;
          audit_log_id: string;
          new_balance: number;
        };
      };
      rpc_approve_submission: {
        Args: { p_submission_id: string; p_reviewer_note?: string };
        Returns: {
          success: boolean;
          points_awarded: number;
          audit_log_id: string;
          new_balance: number;
        };
      };
      rpc_deny_submission: {
        Args: { p_submission_id: string; p_reviewer_note?: string };
        Returns: { success: boolean; submission_id: string };
      };
      rpc_redeem_prize: {
        Args: { p_prize_id: string };
        Returns: {
          success: boolean;
          redemption_id: string;
          points_spent: number;
          new_balance: number;
        };
      };
      get_my_role: {
        Args: Record<string, never>;
        Returns: UserRole;
      };
    };
  };
}
