// Generated from the live Supabase schema — do not hand-edit.
// Regenerate with the Supabase MCP `generate_typescript_types` tool (or
// `supabase gen types typescript`) after any migration.

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      _prisma_migrations: {
        Row: {
          applied_steps_count: number
          checksum: string
          finished_at: string | null
          id: string
          logs: string | null
          migration_name: string
          rolled_back_at: string | null
          started_at: string
        }
        Insert: {
          applied_steps_count?: number
          checksum: string
          finished_at?: string | null
          id: string
          logs?: string | null
          migration_name: string
          rolled_back_at?: string | null
          started_at?: string
        }
        Update: {
          applied_steps_count?: number
          checksum?: string
          finished_at?: string | null
          id?: string
          logs?: string | null
          migration_name?: string
          rolled_back_at?: string | null
          started_at?: string
        }
        Relationships: []
      }
      ambassador_applications: {
        Row: {
          chapter: string | null
          created_at: string
          email: string | null
          fit: string | null
          id: string
          instagram: string
          name: string
          phone: string
          reach: string
          school: string
          why: string | null
          year: string | null
        }
        Insert: {
          chapter?: string | null
          created_at?: string
          email?: string | null
          fit?: string | null
          id?: string
          instagram: string
          name: string
          phone: string
          reach: string
          school: string
          why?: string | null
          year?: string | null
        }
        Update: {
          chapter?: string | null
          created_at?: string
          email?: string | null
          fit?: string | null
          id?: string
          instagram?: string
          name?: string
          phone?: string
          reach?: string
          school?: string
          why?: string | null
          year?: string | null
        }
        Relationships: []
      }
      ambassador_announcements: {
        Row: {
          body: string
          created_at: string
          id: string
          published: boolean
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
          published?: boolean
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          published?: boolean
        }
        Relationships: []
      }
      ambassadors: {
        Row: {
          agreed_at: string | null
          chapter: string | null
          code: string
          created_at: string
          email: string | null
          hold_booking_id: string | null
          hold_status: string | null
          instagram: string | null
          leaderboard_hidden: boolean
          name: string
          payment_link_id: string | null
          payment_link_url: string | null
          phone: string | null
          program: string
          reward_claimed_at: string | null
          reward_trip_id: string | null
          school: string | null
          status: string
          trip_id: string | null
          updated_at: string
          user_id: string | null
          welcome_email_sent_at: string | null
        }
        Insert: {
          agreed_at?: string | null
          chapter?: string | null
          code: string
          created_at?: string
          email?: string | null
          hold_booking_id?: string | null
          hold_status?: string | null
          instagram?: string | null
          leaderboard_hidden?: boolean
          name: string
          payment_link_id?: string | null
          payment_link_url?: string | null
          phone?: string | null
          program?: string
          reward_claimed_at?: string | null
          reward_trip_id?: string | null
          school?: string | null
          status?: string
          trip_id?: string | null
          updated_at?: string
          user_id?: string | null
          welcome_email_sent_at?: string | null
        }
        Update: {
          agreed_at?: string | null
          chapter?: string | null
          code?: string
          created_at?: string
          email?: string | null
          hold_booking_id?: string | null
          hold_status?: string | null
          instagram?: string | null
          leaderboard_hidden?: boolean
          name?: string
          payment_link_id?: string | null
          payment_link_url?: string | null
          phone?: string | null
          program?: string
          reward_claimed_at?: string | null
          reward_trip_id?: string | null
          school?: string | null
          status?: string
          trip_id?: string | null
          updated_at?: string
          user_id?: string | null
          welcome_email_sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ambassadors_code_fkey"
            columns: ["code"]
            isOneToOne: true
            referencedRelation: "discount_codes"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "ambassadors_hold_booking_id_fkey"
            columns: ["hold_booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ambassadors_reward_trip_id_fkey"
            columns: ["reward_trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ambassadors_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ambassadors_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          ambassador_hold: boolean
          chase_email_sent_at: string | null
          confirmation_email_sent_at: string | null
          created_at: string
          credit_amount: number
          deposit_amount: number
          details_submitted: boolean
          flights_booked: boolean
          group_code: string | null
          id: string
          penthouse_full_email_sent_at: string | null
          penthouse_reminder_email_sent_at: string | null
          rooming_submitted: boolean
          rooming_submitted_at: string | null
          sms_consent: boolean
          sms_consent_at: string | null
          sms_consent_text_version: string | null
          stripe_setup_intent_id: string | null
          status: Database["public"]["Enums"]["booking_status"]
          tier_id: string
          total_amount: number
          trip_id: string
          user_id: string
        }
        Insert: {
          ambassador_hold?: boolean
          chase_email_sent_at?: string | null
          confirmation_email_sent_at?: string | null
          created_at?: string
          credit_amount?: number
          deposit_amount: number
          details_submitted?: boolean
          flights_booked?: boolean
          group_code?: string | null
          id?: string
          penthouse_full_email_sent_at?: string | null
          penthouse_reminder_email_sent_at?: string | null
          rooming_submitted?: boolean
          rooming_submitted_at?: string | null
          sms_consent?: boolean
          sms_consent_at?: string | null
          sms_consent_text_version?: string | null
          stripe_setup_intent_id?: string | null
          status?: Database["public"]["Enums"]["booking_status"]
          tier_id: string
          total_amount: number
          trip_id: string
          user_id: string
        }
        Update: {
          ambassador_hold?: boolean
          chase_email_sent_at?: string | null
          confirmation_email_sent_at?: string | null
          created_at?: string
          credit_amount?: number
          deposit_amount?: number
          details_submitted?: boolean
          flights_booked?: boolean
          group_code?: string | null
          id?: string
          penthouse_full_email_sent_at?: string | null
          penthouse_reminder_email_sent_at?: string | null
          rooming_submitted?: boolean
          rooming_submitted_at?: string | null
          sms_consent?: boolean
          sms_consent_at?: string | null
          sms_consent_text_version?: string | null
          stripe_setup_intent_id?: string | null
          status?: Database["public"]["Enums"]["booking_status"]
          tier_id?: string
          total_amount?: number
          trip_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bookings_tier_id_fkey"
            columns: ["tier_id"]
            isOneToOne: false
            referencedRelation: "tiers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      discount_codes: {
        Row: {
          active: boolean
          amount: number | null
          code: string
          created_at: string
          discount_ends_at: string | null
          expires_at: string | null
          max_uses: number
          note: string | null
          once_per_person: boolean
          percent_off: number | null
          tier_id: string | null
          tier_name: string | null
          trip_ids: string[] | null
          waives_deposit: boolean
        }
        Insert: {
          active?: boolean
          amount?: number | null
          code: string
          created_at?: string
          discount_ends_at?: string | null
          expires_at?: string | null
          max_uses?: number
          note?: string | null
          once_per_person?: boolean
          percent_off?: number | null
          tier_id?: string | null
          tier_name?: string | null
          trip_ids?: string[] | null
          waives_deposit?: boolean
        }
        Update: {
          active?: boolean
          amount?: number | null
          code?: string
          created_at?: string
          discount_ends_at?: string | null
          expires_at?: string | null
          max_uses?: number
          note?: string | null
          once_per_person?: boolean
          percent_off?: number | null
          tier_id?: string | null
          tier_name?: string | null
          trip_ids?: string[] | null
          waives_deposit?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "discount_codes_tier_id_fkey"
            columns: ["tier_id"]
            isOneToOne: false
            referencedRelation: "tiers"
            referencedColumns: ["id"]
          },
        ]
      }
      discount_redemptions: {
        Row: {
          amount: number
          booking_id: string
          code: string
          created_at: string
          id: string
          kind: string
          source: string | null
        }
        Insert: {
          amount: number
          booking_id: string
          code: string
          created_at?: string
          id?: string
          kind?: string
          source?: string | null
        }
        Update: {
          amount?: number
          booking_id?: string
          code?: string
          created_at?: string
          id?: string
          kind?: string
          source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "discount_redemptions_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discount_redemptions_code_fkey"
            columns: ["code"]
            isOneToOne: false
            referencedRelation: "discount_codes"
            referencedColumns: ["code"]
          },
        ]
      }
      legal_acceptances: {
        Row: {
          accepted_at: string
          booking_id: string | null
          document_slug: string
          document_version: string
          id: string
          ip_address: string | null
          user_agent: string | null
          user_id: string
        }
        Insert: {
          accepted_at?: string
          booking_id?: string | null
          document_slug: string
          document_version: string
          id?: string
          ip_address?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          accepted_at?: string
          booking_id?: string | null
          document_slug?: string
          document_version?: string
          id?: string
          ip_address?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "legal_acceptances_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_acceptances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          attempt_count: number
          booking_id: string
          id: string
          last_attempted_at: string | null
          paid_at: string | null
          scheduled_date: string | null
          status: Database["public"]["Enums"]["payment_status"]
          stripe_payment_intent_id: string | null
        }
        Insert: {
          amount: number
          attempt_count?: number
          booking_id: string
          id?: string
          last_attempted_at?: string | null
          paid_at?: string | null
          scheduled_date?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          stripe_payment_intent_id?: string | null
        }
        Update: {
          amount?: number
          attempt_count?: number
          booking_id?: string
          id?: string
          last_attempted_at?: string | null
          paid_at?: string | null
          scheduled_date?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          stripe_payment_intent_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      rooming_requests: {
        Row: {
          booking_id: string
          id: string
          no_preference: boolean
          roommate_names: string[]
          submitted_at: string
          updated_at: string
        }
        Insert: {
          booking_id: string
          id?: string
          no_preference?: boolean
          roommate_names?: string[]
          submitted_at?: string
          updated_at?: string
        }
        Update: {
          booking_id?: string
          id?: string
          no_preference?: boolean
          roommate_names?: string[]
          submitted_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rooming_requests_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      tiers: {
        Row: {
          description: string | null
          group_exclusive: boolean
          id: string
          inclusions: string[] | null
          max_capacity: number | null
          name: string
          price: number
          trip_id: string
        }
        Insert: {
          description?: string | null
          group_exclusive?: boolean
          id?: string
          inclusions?: string[] | null
          max_capacity?: number | null
          name: string
          price: number
          trip_id: string
        }
        Update: {
          description?: string | null
          group_exclusive?: boolean
          id?: string
          inclusions?: string[] | null
          max_capacity?: number | null
          name?: string
          price?: number
          trip_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tiers_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "trips"
            referencedColumns: ["id"]
          },
        ]
      }
      traveler_details: {
        Row: {
          ability_level: string | null
          booking_id: string
          date_of_birth: string
          dietary_restrictions: string | null
          emergency_contact_name: string
          emergency_contact_phone: string
          height: string | null
          id: string
          legal_name: string
          phone: string
          school: string | null
          shoe_size: string | null
          ski_or_board: string | null
          submitted_at: string
          updated_at: string
          weight: string | null
        }
        Insert: {
          ability_level?: string | null
          booking_id: string
          date_of_birth: string
          dietary_restrictions?: string | null
          emergency_contact_name: string
          emergency_contact_phone: string
          height?: string | null
          id?: string
          legal_name: string
          phone: string
          school?: string | null
          shoe_size?: string | null
          ski_or_board?: string | null
          submitted_at?: string
          updated_at?: string
          weight?: string | null
        }
        Update: {
          ability_level?: string | null
          booking_id?: string
          date_of_birth?: string
          dietary_restrictions?: string | null
          emergency_contact_name?: string
          emergency_contact_phone?: string
          height?: string | null
          id?: string
          legal_name?: string
          phone?: string
          school?: string | null
          shoe_size?: string | null
          ski_or_board?: string | null
          submitted_at?: string
          updated_at?: string
          weight?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "traveler_details_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
        ]
      }
      trip_requests: {
        Row: {
          admin_notes: string | null
          created_at: string
          dates: string | null
          destinations: string | null
          email: string
          fbclid: string | null
          group_size: string | null
          id: string
          name: string
          notes: string | null
          organization: string | null
          phone: string
          referral_code: string | null
          referrer: string | null
          source_path: string | null
          src: string | null
          status: string
          status_changed_at: string
          trip_idea: string | null
          updated_at: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
        }
        Insert: {
          admin_notes?: string | null
          created_at?: string
          dates?: string | null
          destinations?: string | null
          email: string
          fbclid?: string | null
          group_size?: string | null
          id?: string
          name: string
          notes?: string | null
          organization?: string | null
          phone: string
          referral_code?: string | null
          referrer?: string | null
          source_path?: string | null
          src?: string | null
          status?: string
          status_changed_at?: string
          trip_idea?: string | null
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Update: {
          admin_notes?: string | null
          created_at?: string
          dates?: string | null
          destinations?: string | null
          email?: string
          fbclid?: string | null
          group_size?: string | null
          id?: string
          name?: string
          notes?: string | null
          organization?: string | null
          phone?: string
          referral_code?: string | null
          referrer?: string | null
          source_path?: string | null
          src?: string | null
          status?: string
          status_changed_at?: string
          trip_idea?: string | null
          updated_at?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
        }
        Relationships: []
      }
      trips: {
        Row: {
          description: string | null
          destination: string
          end_date: string
          id: string
          images: string[]
          logistics: string | null
          name: string
          start_date: string
          status: Database["public"]["Enums"]["trip_status"]
        }
        Insert: {
          description?: string | null
          destination: string
          end_date: string
          id?: string
          images?: string[]
          logistics?: string | null
          name: string
          start_date: string
          status?: Database["public"]["Enums"]["trip_status"]
        }
        Update: {
          description?: string | null
          destination?: string
          end_date?: string
          id?: string
          images?: string[]
          logistics?: string | null
          name?: string
          start_date?: string
          status?: Database["public"]["Enums"]["trip_status"]
        }
        Relationships: []
      }
      waitlist_signups: {
        Row: {
          consent_ip: string | null
          consent_text_version: string | null
          consent_user_agent: string | null
          created_at: string
          booking_open_sent_at: string | null
          early_access_sent_at: string | null
          early_access_token: string
          email: string
          email_consent: boolean | null
          email_consent_at: string | null
          first_name: string | null
          id: string
          last_name: string | null
          offer_code: string | null
          offer_last_day_sent_at: string | null
          offer_reminder_sent_at: string | null
          phone: string | null
          placement: string | null
          sms_consent: boolean | null
          sms_consent_at: string | null
          src: string | null
          unsubscribe_token: string
          unsubscribed_at: string | null
          updated_at: string | null
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        Insert: {
          consent_ip?: string | null
          consent_text_version?: string | null
          consent_user_agent?: string | null
          created_at?: string
          booking_open_sent_at?: string | null
          early_access_sent_at?: string | null
          early_access_token?: string
          email: string
          email_consent?: boolean | null
          email_consent_at?: string | null
          first_name?: string | null
          id?: string
          last_name?: string | null
          offer_code?: string | null
          offer_last_day_sent_at?: string | null
          offer_reminder_sent_at?: string | null
          phone?: string | null
          placement?: string | null
          sms_consent?: boolean | null
          sms_consent_at?: string | null
          src?: string | null
          unsubscribe_token?: string
          unsubscribed_at?: string | null
          updated_at?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          consent_ip?: string | null
          consent_text_version?: string | null
          consent_user_agent?: string | null
          created_at?: string
          booking_open_sent_at?: string | null
          early_access_sent_at?: string | null
          early_access_token?: string
          email?: string
          email_consent?: boolean | null
          email_consent_at?: string | null
          first_name?: string | null
          id?: string
          last_name?: string | null
          offer_code?: string | null
          offer_last_day_sent_at?: string | null
          offer_reminder_sent_at?: string | null
          phone?: string | null
          placement?: string | null
          sms_consent?: boolean | null
          sms_consent_at?: string | null
          src?: string | null
          unsubscribe_token?: string
          unsubscribed_at?: string | null
          updated_at?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "waitlist_signups_offer_code_fkey"
            columns: ["offer_code"]
            isOneToOne: true
            referencedRelation: "discount_codes"
            referencedColumns: ["code"]
          },
        ]
      }
      users: {
        Row: {
          created_at: string
          email: string
          id: string
          name: string | null
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
          stripe_customer_id: string | null
          stripe_default_payment_method_id: string | null
        }
        Insert: {
          created_at?: string
          email: string
          id: string
          name?: string | null
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          stripe_customer_id?: string | null
          stripe_default_payment_method_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          name?: string | null
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          stripe_customer_id?: string | null
          stripe_default_payment_method_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      check_rate_limit: {
        Args: {
          p_key: string
          p_max: number
          p_window_seconds: number
        }
        Returns: boolean
      }
      claim_deposit_waiver: {
        Args: {
          p_booking: string
          p_code: string
        }
        Returns: boolean
      }
      claim_discount_code: {
        Args: {
          p_booking: string
          p_code: string
          p_source?: string
        }
        Returns: number
      }
      confirm_free_booking: {
        Args: {
          p_booking: string
        }
        Returns: boolean
      }
      deposit_waiver_status: {
        Args: {
          p_code: string
          p_trip?: string
          p_user?: string
        }
        Returns: string | null
      }
      discount_code_amount: {
        Args: {
          p_code: string
          p_tier?: string
          p_user?: string
        }
        Returns: number | null
      }
      discount_code_uses: {
        Args: {
          p_code: string
          p_exclude?: string
          p_user?: string
        }
        Returns: number
      }
      discount_code_used_by: {
        Args: {
          p_code: string
          p_exclude?: string
          p_user: string
        }
        Returns: boolean
      }
      discount_code_value: {
        Args: {
          p_code: string
          p_tier: string
        }
        Returns: number | null
      }
      discount_hold_lost: {
        Args: {
          p_booking: string
        }
        Returns: boolean
      }
    }
    Enums: {
      booking_status: "pending" | "deposit_paid" | "paid_in_full" | "cancelled"
      payment_status:
        | "scheduled"
        | "pending"
        | "succeeded"
        | "failed"
        | "refunded"
        | "canceled"
        | "requires_action"
      trip_status: "draft" | "published" | "closed"
      user_role: "customer" | "admin"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      booking_status: ["pending", "deposit_paid", "paid_in_full", "cancelled"],
      payment_status: [
        "scheduled",
        "pending",
        "succeeded",
        "failed",
        "refunded",
        "canceled",
        "requires_action",
      ],
      trip_status: ["draft", "published", "closed"],
      user_role: ["customer", "admin"],
    },
  },
} as const
