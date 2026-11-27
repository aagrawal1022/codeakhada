export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      challenge_questions: {
        Row: {
          challenge_date: string;
          points: number;
          position: number;
          question_id: string;
        };
        ComputedFields: never;
        Insert: {
          challenge_date: string;
          points: number;
          position: number;
          question_id: string;
        };
        Update: {
          challenge_date?: string;
          points?: number;
          position?: number;
          question_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "challenge_questions_challenge_date_fkey";
            columns: ["challenge_date"];
            isOneToOne: false;
            referencedRelation: "challenge_participation";
            referencedColumns: ["challenge_date"];
          },
          {
            foreignKeyName: "challenge_questions_challenge_date_fkey";
            columns: ["challenge_date"];
            isOneToOne: false;
            referencedRelation: "challenges";
            referencedColumns: ["challenge_date"];
          },
          {
            foreignKeyName: "challenge_questions_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "my_results";
            referencedColumns: ["question_id"];
          },
          {
            foreignKeyName: "challenge_questions_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "questions";
            referencedColumns: ["id"];
          },
        ];
      };
      challenges: {
        Row: {
          challenge_date: string;
          created_at: string;
          published_at: string | null;
          status: Database["public"]["Enums"]["challenge_status"];
          title: string | null;
        };
        ComputedFields: never;
        Insert: {
          challenge_date: string;
          created_at?: string;
          published_at?: string | null;
          status?: Database["public"]["Enums"]["challenge_status"];
          title?: string | null;
        };
        Update: {
          challenge_date?: string;
          created_at?: string;
          published_at?: string | null;
          status?: Database["public"]["Enums"]["challenge_status"];
          title?: string | null;
        };
        Relationships: [];
      };
      doubt_progress: {
        Row: {
          concept_slug: string;
          doubt_slug: string;
          explored_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          concept_slug: string;
          doubt_slug: string;
          explored_at?: string;
          user_id: string;
        };
        Update: {
          concept_slug?: string;
          doubt_slug?: string;
          explored_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "doubt_progress_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      doubt_submissions: {
        Row: {
          answer: string | null;
          answered_at: string | null;
          concept_slug: string;
          created_at: string;
          id: string;
          question: string;
          section_id: string;
          status: Database["public"]["Enums"]["doubt_submission_status"];
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          answer?: string | null;
          answered_at?: string | null;
          concept_slug: string;
          created_at?: string;
          id?: string;
          question: string;
          section_id: string;
          status?: Database["public"]["Enums"]["doubt_submission_status"];
          user_id?: string | null;
        };
        Update: {
          answer?: string | null;
          answered_at?: string | null;
          concept_slug?: string;
          created_at?: string;
          id?: string;
          question?: string;
          section_id?: string;
          status?: Database["public"]["Enums"]["doubt_submission_status"];
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "doubt_submissions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          display_name: string | null;
          handle: string;
          id: string;
          is_admin: boolean;
          is_guest: boolean;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string | null;
          handle: string;
          id: string;
          is_admin?: boolean;
          is_guest?: boolean;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string | null;
          handle?: string;
          id?: string;
          is_admin?: boolean;
          is_guest?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      question_answers: {
        Row: {
          accepted_outputs: string[] | null;
          case_sensitive: boolean;
          correct_option: string | null;
          explanation: string;
          model_answer: string | null;
          question_id: string;
          rubric: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_outputs?: string[] | null;
          case_sensitive?: boolean;
          correct_option?: string | null;
          explanation?: string;
          model_answer?: string | null;
          question_id: string;
          rubric?: string | null;
          updated_at?: string;
        };
        Update: {
          accepted_outputs?: string[] | null;
          case_sensitive?: boolean;
          correct_option?: string | null;
          explanation?: string;
          model_answer?: string | null;
          question_id?: string;
          rubric?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "question_answers_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: true;
            referencedRelation: "my_results";
            referencedColumns: ["question_id"];
          },
          {
            foreignKeyName: "question_answers_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: true;
            referencedRelation: "questions";
            referencedColumns: ["id"];
          },
        ];
      };
      questions: {
        Row: {
          code: string | null;
          concept_slug: string | null;
          created_at: string;
          created_by: string | null;
          default_points: number;
          difficulty: number;
          doubt_slug: string | null;
          id: string;
          language: string | null;
          options: Json | null;
          prompt: string;
          source_ref: string | null;
          status: Database["public"]["Enums"]["question_status"];
          topic: string;
          type: Database["public"]["Enums"]["question_type"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          code?: string | null;
          concept_slug?: string | null;
          created_at?: string;
          created_by?: string | null;
          default_points?: number;
          difficulty?: number;
          doubt_slug?: string | null;
          id?: string;
          language?: string | null;
          options?: Json | null;
          prompt: string;
          source_ref?: string | null;
          status?: Database["public"]["Enums"]["question_status"];
          topic: string;
          type: Database["public"]["Enums"]["question_type"];
          updated_at?: string;
        };
        Update: {
          code?: string | null;
          concept_slug?: string | null;
          created_at?: string;
          created_by?: string | null;
          default_points?: number;
          difficulty?: number;
          doubt_slug?: string | null;
          id?: string;
          language?: string | null;
          options?: Json | null;
          prompt?: string;
          source_ref?: string | null;
          status?: Database["public"]["Enums"]["question_status"];
          topic?: string;
          type?: Database["public"]["Enums"]["question_type"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "questions_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      submission_answers: {
        Row: {
          ai_feedback: Json | null;
          answer: string | null;
          graded_at: string | null;
          question_id: string;
          score: number | null;
          submission_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          ai_feedback?: Json | null;
          answer?: string | null;
          graded_at?: string | null;
          question_id: string;
          score?: number | null;
          submission_id: string;
          updated_at?: string;
        };
        Update: {
          ai_feedback?: Json | null;
          answer?: string | null;
          graded_at?: string | null;
          question_id?: string;
          score?: number | null;
          submission_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "submission_answers_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "my_results";
            referencedColumns: ["question_id"];
          },
          {
            foreignKeyName: "submission_answers_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "questions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "submission_answers_submission_id_fkey";
            columns: ["submission_id"];
            isOneToOne: false;
            referencedRelation: "submissions";
            referencedColumns: ["id"];
          },
        ];
      };
      submissions: {
        Row: {
          ai_score: number | null;
          auto_score: number;
          challenge_date: string;
          grading_status: Database["public"]["Enums"]["grading_status"];
          id: string;
          started_at: string;
          submitted_at: string | null;
          time_taken_ms: number | null;
          total_score: number | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          ai_score?: number | null;
          auto_score?: number;
          challenge_date: string;
          grading_status?: Database["public"]["Enums"]["grading_status"];
          id?: string;
          started_at?: string;
          submitted_at?: string | null;
          time_taken_ms?: number | null;
          total_score?: never;
          user_id: string;
        };
        Update: {
          ai_score?: number | null;
          auto_score?: number;
          challenge_date?: string;
          grading_status?: Database["public"]["Enums"]["grading_status"];
          id?: string;
          started_at?: string;
          submitted_at?: string | null;
          time_taken_ms?: number | null;
          total_score?: never;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "submissions_challenge_date_fkey";
            columns: ["challenge_date"];
            isOneToOne: false;
            referencedRelation: "challenge_participation";
            referencedColumns: ["challenge_date"];
          },
          {
            foreignKeyName: "submissions_challenge_date_fkey";
            columns: ["challenge_date"];
            isOneToOne: false;
            referencedRelation: "challenges";
            referencedColumns: ["challenge_date"];
          },
          {
            foreignKeyName: "submissions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      challenge_participation: {
        Row: {
          challenge_date: string;
          started_count: number | null;
          submitted_count: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
      leaderboard_daily: {
        Row: {
          avatar_url: string | null;
          challenge_date: string;
          display_name: string | null;
          grading_status: Database["public"]["Enums"]["grading_status"];
          handle: string;
          is_guest: boolean;
          rank: number | null;
          time_taken_ms: number | null;
          total_score: number | null;
          user_id: string;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "submissions_challenge_date_fkey";
            columns: ["challenge_date"];
            isOneToOne: false;
            referencedRelation: "challenge_participation";
            referencedColumns: ["challenge_date"];
          },
          {
            foreignKeyName: "submissions_challenge_date_fkey";
            columns: ["challenge_date"];
            isOneToOne: false;
            referencedRelation: "challenges";
            referencedColumns: ["challenge_date"];
          },
          {
            foreignKeyName: "submissions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      my_results: {
        Row: {
          accepted_outputs: string[] | null;
          ai_feedback: Json | null;
          ai_score: number | null;
          auto_score: number;
          challenge_date: string;
          code: string | null;
          correct_option: string | null;
          explanation: string | null;
          grading_status: Database["public"]["Enums"]["grading_status"];
          language: string | null;
          model_answer: string | null;
          options: Json | null;
          points: number;
          position: number;
          prompt: string;
          question_id: string;
          time_taken_ms: number | null;
          topic: string;
          total_score: number | null;
          type: Database["public"]["Enums"]["question_type"];
          user_id: string;
          your_answer: string | null;
          your_score: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "submissions_challenge_date_fkey";
            columns: ["challenge_date"];
            isOneToOne: false;
            referencedRelation: "challenge_participation";
            referencedColumns: ["challenge_date"];
          },
          {
            foreignKeyName: "submissions_challenge_date_fkey";
            columns: ["challenge_date"];
            isOneToOne: false;
            referencedRelation: "challenges";
            referencedColumns: ["challenge_date"];
          },
          {
            foreignKeyName: "submissions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      generate_handle: { Args: Record<PropertyKey, never>; Returns: string };
      today_utc: { Args: Record<PropertyKey, never>; Returns: string };
    };
    Enums: {
      challenge_status: "draft" | "published";
      doubt_submission_status: "submitted" | "answered" | "merged" | "dismissed";
      grading_status: "pending" | "graded" | "failed";
      question_status: "draft" | "ready" | "archived";
      question_type: "mcq" | "code_output" | "subjective" | "design";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      challenge_status: ["draft", "published"],
      doubt_submission_status: ["submitted", "answered", "merged", "dismissed"],
      grading_status: ["pending", "graded", "failed"],
      question_status: ["draft", "ready", "archived"],
      question_type: ["mcq", "code_output", "subjective", "design"],
    },
  },
} as const;
