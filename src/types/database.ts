export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      venue_buffet_products: {
        Row: { id: string; venue_id: string; name: string; unit_price: number; stock: number; active: boolean }
        Insert: { id?: string; venue_id: string; name: string; unit_price: number; stock?: number; active?: boolean }
        Update: Partial<Database['public']['Tables']['venue_buffet_products']['Insert']>
        Relationships: []
      }
      slot_waitlist: {
        Row: {
          court_id: string
          id: string
          notified_at: string | null
          slot_date: string
          start_time: string
          user_id: string
        }
        Insert: {
          court_id: string
          id?: string
          notified_at?: string | null
          slot_date: string
          start_time: string
          user_id: string
        }
        Update: Partial<Database['public']['Tables']['slot_waitlist']['Insert']>
        Relationships: [
          {
            foreignKeyName: "slot_waitlist_court_id_fkey"
            columns: ["court_id"]
            isOneToOne: false
            referencedRelation: "courts"
            referencedColumns: ["id"]
          },
        ]
      }
      venue_cash_closings: {
        Row: {
          cash_date: string
          closed_at: string
          closed_by: string
          counted: NonNullable<Json>
          expected: NonNullable<Json>
          venue_id: string
        }
        Insert: {
          cash_date: string
          closed_at?: string
          closed_by?: string
          counted: NonNullable<Json>
          expected: NonNullable<Json>
          venue_id: string
        }
        Update: Partial<Database['public']['Tables']['venue_cash_closings']['Insert']>
        Relationships: [
          {
            foreignKeyName: "venue_cash_closings_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      venue_cash_entries: {
        Row: {
          amount: number
          booking_id: string | null
          cash_date: string
          created_at: string
          created_by: string | null
          description: string
          fixed_turn_id: string | null
          id: string
          kind: string
          method: string | null
          occurrence_date: string | null
          reverses: string | null
          venue_id: string
        }
        Insert: {
          amount: number
          booking_id?: string | null
          cash_date: string
          created_at?: string
          created_by?: string | null
          description: string
          fixed_turn_id?: string | null
          id?: string
          kind: string
          method?: string | null
          occurrence_date?: string | null
          reverses?: string | null
          venue_id: string
        }
        Update: Partial<Database['public']['Tables']['venue_cash_entries']['Insert']>
        Relationships: [
          {
            foreignKeyName: "venue_cash_entries_reverses_fkey"
            columns: ["reverses"]
            isOneToOne: true
            referencedRelation: "venue_cash_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "venue_cash_entries_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      venue_clients: {
        Row: {
          id: string
          name: string | null
          notes: string
          phone: string | null
          player_id: string | null
          venue_id: string
        }
        Insert: {
          id?: string
          name?: string | null
          notes?: string
          phone?: string | null
          player_id?: string | null
          venue_id: string
        }
        Update: Partial<Database['public']['Tables']['venue_clients']['Insert']>
        Relationships: [
          {
            foreignKeyName: "venue_clients_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      venue_client_turns: {
        Row: {
          booking_id: string | null
          client_id: string
          fixed_turn_id: string | null
        }
        Insert: {
          booking_id?: string | null
          client_id: string
          fixed_turn_id?: string | null
        }
        Update: Partial<Database['public']['Tables']['venue_client_turns']['Insert']>
        Relationships: [
          {
            foreignKeyName: "venue_client_turns_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "venue_client_turns_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "venue_booking_contacts"
            referencedColumns: ["booking_id"]
          },
          {
            foreignKeyName: "venue_client_turns_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "venue_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "venue_client_turns_fixed_turn_id_fkey"
            columns: ["fixed_turn_id"]
            isOneToOne: true
            referencedRelation: "fixed_court_turns"
            referencedColumns: ["id"]
          },
        ]
      }
      venue_live_events: {
        Row: {
          created_at: string
          id: string
          kind: string
          venue_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          kind: string
          venue_id: string
        }
        Update: Partial<Database['public']['Tables']['venue_live_events']['Insert']>
        Relationships: [
          {
            foreignKeyName: "venue_live_events_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      fixed_court_turns: {
        Row: {
          cancelled_at: string | null
          client_name: string
          court_id: string
          duration_minutes: number
          ends_on: string | null
          id: string
          price: number
          skipped_on: string[]
          start_time: string
          starts_on: string
        }
        Insert: {
          cancelled_at?: string | null
          client_name: string
          court_id: string
          duration_minutes: number
          ends_on?: string | null
          id?: string
          price: number
          skipped_on?: string[]
          start_time: string
          starts_on: string
        }
        Update: Partial<Database['public']['Tables']['fixed_court_turns']['Insert']>
        Relationships: [
          {
            foreignKeyName: 'fixed_court_turns_court_id_fkey'
            columns: ['court_id']
            isOneToOne: false
            referencedRelation: 'courts'
            referencedColumns: ['id']
          },
        ]
      }
      "court_calendar_entries": {
          Row: {
              "booking_id": string | null;
              "court_id": string;
              "ends_at": string;
              "id": string;
              "reason": string | null;
              "starts_at": string;
          };
          ComputedFields: never;
          Insert: {
              "booking_id"?: string | null;
              "court_id": string;
              "ends_at": string;
              "id"?: string;
              "reason"?: string | null;
              "starts_at": string;
          };
          Update: {
              "booking_id"?: string | null;
              "court_id"?: string;
              "ends_at"?: string;
              "id"?: string;
              "reason"?: string | null;
              "starts_at"?: string;
          };
          Relationships: [
              {
                  foreignKeyName: "court_calendar_entries_booking_id_fkey";
                  columns: [
                      "booking_id"
                  ];
                  isOneToOne: true;
                  referencedRelation: "bookings";
                  referencedColumns: [
                      "id"
                  ];
              },
              {
                  foreignKeyName: "court_calendar_entries_booking_id_fkey";
                  columns: [
                      "booking_id"
                  ];
                  isOneToOne: true;
                  referencedRelation: "venue_booking_contacts";
                  referencedColumns: [
                      "booking_id"
                  ];
              },
              {
                  foreignKeyName: "court_calendar_entries_court_id_fkey";
                  columns: [
                      "court_id"
                  ];
                  isOneToOne: false;
                  referencedRelation: "courts";
                  referencedColumns: [
                      "id"
                  ];
              }
          ];
      };
      profiles: {
        Row: {
          id: string
          email: string | null
          full_name: string | null
          phone: string | null
          avatar_url: string | null
          role: 'player' | 'venue_admin' | 'platform_admin'
          terms_accepted_at: string | null
          terms_version: string | null
          privacy_accepted_at: string | null
          privacy_version: string | null
          intl_transfer_consent_at: string | null
          intl_transfer_version: string | null
          age_declared_at: string | null
          is_banned: boolean
          deleted_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email?: string | null
          full_name?: string | null
          phone?: string | null
          avatar_url?: string | null
          role?: 'player' | 'venue_admin' | 'platform_admin'
          terms_accepted_at?: string | null
          terms_version?: string | null
          privacy_accepted_at?: string | null
          privacy_version?: string | null
          intl_transfer_consent_at?: string | null
          intl_transfer_version?: string | null
          age_declared_at?: string | null
          is_banned?: boolean
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string | null
          full_name?: string | null
          phone?: string | null
          avatar_url?: string | null
          role?: 'player' | 'venue_admin' | 'platform_admin'
          terms_accepted_at?: string | null
          terms_version?: string | null
          privacy_accepted_at?: string | null
          privacy_version?: string | null
          intl_transfer_consent_at?: string | null
          intl_transfer_version?: string | null
          age_declared_at?: string | null
          is_banned?: boolean
          deleted_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      venues: {
        Row: {
          id: string
          owner_id: string
          name: string
          description: string | null
          address: string
          city: string
          latitude: number | null
          longitude: number | null
          phone: string | null
          amenities: string[] | null
          photos: string[] | null
          opening_hours: Json | null
          is_active: boolean
          require_deposit: boolean
          deposit_percentage: number
          mp_enabled: boolean
          b2b_agreement_accepted_at: string | null
          b2b_agreement_version: string | null
          avg_rating: number
          review_count: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          owner_id: string
          name: string
          description?: string | null
          address: string
          city?: string
          latitude?: number | null
          longitude?: number | null
          phone?: string | null
          amenities?: string[] | null
          photos?: string[] | null
          opening_hours?: Json | null
          is_active?: boolean
          require_deposit?: boolean
          deposit_percentage?: number
          mp_enabled?: boolean
          b2b_agreement_accepted_at?: string | null
          b2b_agreement_version?: string | null
          avg_rating?: number
          review_count?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          name?: string
          description?: string | null
          address?: string
          city?: string
          latitude?: number | null
          longitude?: number | null
          phone?: string | null
          amenities?: string[] | null
          photos?: string[] | null
          opening_hours?: Json | null
          is_active?: boolean
          require_deposit?: boolean
          deposit_percentage?: number
          mp_enabled?: boolean
          b2b_agreement_accepted_at?: string | null
          b2b_agreement_version?: string | null
          avg_rating?: number
          review_count?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "venues_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      courts: {
        Row: {
          id: string
          venue_id: string
          name: string
          type: 'F5' | 'F7' | 'F8' | 'F11'
          surface: 'sintetico' | 'natural' | 'hormigon'
          has_lighting: boolean
          is_covered: boolean
          slot_duration_minutes: number
          is_active: boolean
          created_at: string
        }
        Insert: {
          id?: string
          venue_id: string
          name: string
          type: 'F5' | 'F7' | 'F8' | 'F11'
          surface: 'sintetico' | 'natural' | 'hormigon'
          has_lighting?: boolean
          is_covered?: boolean
          slot_duration_minutes?: number
          is_active?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          venue_id?: string
          name?: string
          type?: 'F5' | 'F7' | 'F8' | 'F11'
          surface?: 'sintetico' | 'natural' | 'hormigon'
          has_lighting?: boolean
          is_covered?: boolean
          slot_duration_minutes?: number
          is_active?: boolean
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "courts_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          }
        ]
      }
      pricing_rules: {
        Row: {
          id: string
          court_id: string
          day_of_week: number
          start_time: string
          end_time: string
          price: number
          promo_price: number | null
          is_promo_active: boolean
        }
        Insert: {
          id?: string
          court_id: string
          day_of_week: number
          start_time: string
          end_time: string
          price: number
          promo_price?: number | null
          is_promo_active?: boolean
        }
        Update: {
          id?: string
          court_id?: string
          day_of_week?: number
          start_time?: string
          end_time?: string
          price?: number
          promo_price?: number | null
          is_promo_active?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "pricing_rules_court_id_fkey"
            columns: ["court_id"]
            isOneToOne: false
            referencedRelation: "courts"
            referencedColumns: ["id"]
          }
        ]
      }
      venue_payment_details: {
        Row: {
          venue_id: string
          alias: string | null
          cbu: string | null
          holder_name: string | null
          bank_name: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          venue_id: string
          alias?: string | null
          cbu?: string | null
          holder_name?: string | null
          bank_name?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          venue_id?: string
          alias?: string | null
          cbu?: string | null
          holder_name?: string | null
          bank_name?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "venue_payment_details_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: true
            referencedRelation: "venues"
            referencedColumns: ["id"]
          }
        ]
      }
      venue_mp_credentials: {
        Row: {
          venue_id: string
          mp_user_id: string
          access_token_encrypted: string
          refresh_token_encrypted: string
          public_key: string | null
          expires_at: string
          connected_at: string
          updated_at: string
        }
        Insert: {
          venue_id: string
          mp_user_id: string
          access_token_encrypted: string
          refresh_token_encrypted: string
          public_key?: string | null
          expires_at: string
          connected_at?: string
          updated_at?: string
        }
        Update: {
          venue_id?: string
          mp_user_id?: string
          access_token_encrypted?: string
          refresh_token_encrypted?: string
          public_key?: string | null
          expires_at?: string
          connected_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "venue_mp_credentials_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: true
            referencedRelation: "venues"
            referencedColumns: ["id"]
          }
        ]
      }
      bookings: {
        Row: {
          id: string
          user_id: string
          court_id: string
          booking_date: string
          start_time: string
          end_time: string
          total_price: number
          deposit_amount: number | null
          deposit_method: 'mercadopago' | 'transfer' | 'cash' | null
          payment_status: 'pending' | 'awaiting_verification' | 'paid' | 'refunded'
          status: 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'no_show'
          source: 'platform' | 'manual'
          mp_payment_id: string | null
          manual_client_name: string | null
          is_rescheduled: boolean
          reminder_sent: boolean | null
          created_at: string
          updated_at: string
          cancelled_at: string | null
          cancelled_reason: string | null
          transfer_reported_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          court_id: string
          booking_date: string
          start_time: string
          end_time: string
          total_price: number
          deposit_amount?: number | null
          deposit_method?: 'mercadopago' | 'transfer' | 'cash' | null
          payment_status?: 'pending' | 'awaiting_verification' | 'paid' | 'refunded'
          status?: 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'no_show'
          source?: 'platform' | 'manual'
          mp_payment_id?: string | null
          manual_client_name?: string | null
          is_rescheduled?: boolean
          reminder_sent?: boolean | null
          created_at?: string
          updated_at?: string
          cancelled_at?: string | null
          cancelled_reason?: string | null
          transfer_reported_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          court_id?: string
          booking_date?: string
          start_time?: string
          end_time?: string
          total_price?: number
          deposit_amount?: number | null
          deposit_method?: 'mercadopago' | 'transfer' | 'cash' | null
          payment_status?: 'pending' | 'awaiting_verification' | 'paid' | 'refunded'
          status?: 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'no_show'
          source?: 'platform' | 'manual'
          mp_payment_id?: string | null
          manual_client_name?: string | null
          is_rescheduled?: boolean
          reminder_sent?: boolean | null
          created_at?: string
          updated_at?: string
          cancelled_at?: string | null
          cancelled_reason?: string | null
          transfer_reported_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bookings_court_id_fkey"
            columns: ["court_id"]
            isOneToOne: false
            referencedRelation: "courts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      reviews: {
        Row: {
          id: string
          user_id: string
          venue_id: string
          booking_id: string
          rating: number
          comment: string | null
          venue_response: string | null
          created_at: string
          response_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          venue_id: string
          booking_id: string
          rating: number
          comment?: string | null
          venue_response?: string | null
          created_at?: string
          response_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          venue_id?: string
          booking_id?: string
          rating?: number
          comment?: string | null
          venue_response?: string | null
          created_at?: string
          response_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reviews_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          }
        ]
      }
      conversations: {
        Row: {
          id: string
          venue_id: string
          user_id: string
          status: 'open' | 'closed' | 'archived'
          unread_user_count: number
          unread_venue_count: number
          last_message_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          venue_id: string
          user_id: string
          status?: 'open' | 'closed' | 'archived'
          unread_user_count?: number
          unread_venue_count?: number
          last_message_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          venue_id?: string
          user_id?: string
          status?: 'open' | 'closed' | 'archived'
          unread_user_count?: number
          unread_venue_count?: number
          last_message_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          }
        ]
      }
      messages: {
        Row: {
          id: string
          conversation_id: string
          sender_id: string
          content: string
          image_url: string | null
          created_at: string
        }
        Insert: {
          id?: string
          conversation_id: string
          sender_id: string
          content: string
          image_url?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          conversation_id?: string
          sender_id?: string
          content?: string
          image_url?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      payment_reconciliations: {
        Row: {
          id: string
          mp_payment_id: string
          booking_id: string | null
          reason: PaymentReconciliationReason
          amount: number | null
          payer_email: string | null
          status: 'pending' | 'refunded' | 'dismissed'
          resolved_by: string | null
          resolved_at: string | null
          notes: string | null
          created_at: string
        }
        Insert: {
          id?: string
          mp_payment_id: string
          booking_id?: string | null
          reason: PaymentReconciliationReason
          amount?: number | null
          payer_email?: string | null
          status?: 'pending' | 'refunded' | 'dismissed'
          resolved_by?: string | null
          resolved_at?: string | null
          notes?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          mp_payment_id?: string
          booking_id?: string | null
          reason?: PaymentReconciliationReason
          amount?: number | null
          payer_email?: string | null
          status?: 'pending' | 'refunded' | 'dismissed'
          resolved_by?: string | null
          resolved_at?: string | null
          notes?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_reconciliations_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      notification_outbox: {
        Row: {
          id: string
          event: 'booking_confirmed' | 'booking_reminder' | 'booking_cancelled' | 'welcome' | 'announcement' | 'slot_released'
          payload: Json
          status: 'pending' | 'sent' | 'failed'
          attempts: number
          last_error: string | null
          next_attempt_at: string
          created_at: string
          sent_at: string | null
        }
        Insert: {
          id?: string
          event: 'booking_confirmed' | 'booking_reminder' | 'booking_cancelled' | 'welcome' | 'announcement' | 'slot_released'
          payload: Json
          status?: 'pending' | 'sent' | 'failed'
          attempts?: number
          last_error?: string | null
          next_attempt_at?: string
          created_at?: string
          sent_at?: string | null
        }
        Update: {
          id?: string
          event?: 'booking_confirmed' | 'booking_reminder' | 'booking_cancelled' | 'welcome'
          payload?: Json
          status?: 'pending' | 'sent' | 'failed'
          attempts?: number
          last_error?: string | null
          next_attempt_at?: string
          created_at?: string
          sent_at?: string | null
        }
        Relationships: []
      }
      /** Migración 041: intake de Arrepentimiento y Baja de Servicio (Disp. 954/2025). */
      service_requests: {
        Row: {
          id: string
          kind: 'arrepentimiento' | 'baja_servicio'
          email: string
          message: string | null
          tracking_code: string
          confirm_token: string | null
          status: 'pending' | 'confirmed' | 'completed' | 'failed'
          user_id: string | null
          ip: string | null
          user_agent: string | null
          created_at: string
          confirmed_at: string | null
          completed_at: string | null
        }
        Insert: {
          id?: string
          kind: 'arrepentimiento' | 'baja_servicio'
          email: string
          message?: string | null
          tracking_code: string
          confirm_token?: string | null
          status?: 'pending' | 'confirmed' | 'completed' | 'failed'
          user_id?: string | null
          ip?: string | null
          user_agent?: string | null
          created_at?: string
          confirmed_at?: string | null
          completed_at?: string | null
        }
        Update: {
          id?: string
          kind?: 'arrepentimiento' | 'baja_servicio'
          email?: string
          message?: string | null
          tracking_code?: string
          confirm_token?: string | null
          status?: 'pending' | 'confirmed' | 'completed' | 'failed'
          user_id?: string | null
          ip?: string | null
          user_agent?: string | null
          created_at?: string
          confirmed_at?: string | null
          completed_at?: string | null
        }
        Relationships: []
      }
      rate_limits: {
        Row: {
          key: string
          window_start: string
          count: number
        }
        Insert: {
          key: string
          window_start?: string
          count?: number
        }
        Update: {
          key?: string
          window_start?: string
          count?: number
        }
        Relationships: []
      }
      /** Migración 037: bitácora de solo-agregado de consentimientos. */
      user_consents: {
        Row: {
          id: string
          user_id: string
          kind: 'terminos' | 'privacidad' | 'transferencia_internacional' | 'mayoria_de_edad' | 'acuerdo_complejo'
          granted: boolean
          document_version: string
          document_sha256: string
          checkbox_text: string
          occurred_at: string
          ip: string | null
          user_agent: string | null
        }
        Insert: {
          id?: string
          user_id: string
          kind: 'terminos' | 'privacidad' | 'transferencia_internacional' | 'mayoria_de_edad' | 'acuerdo_complejo'
          granted: boolean
          document_version: string
          document_sha256: string
          checkbox_text: string
          occurred_at?: string
          ip?: string | null
          user_agent?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          kind?: 'terminos' | 'privacidad' | 'transferencia_internacional' | 'mayoria_de_edad' | 'acuerdo_complejo'
          granted?: boolean
          document_version?: string
          document_sha256?: string
          checkbox_text?: string
          occurred_at?: string
          ip?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_consents_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      admin_audit_log: {
        Row: {
          id: string
          admin_id: string
          action: string
          target_table: string
          target_id: string | null
          metadata: Record<string, unknown>
          created_at: string
        }
        Insert: {
          id?: string
          admin_id: string
          action: string
          target_table: string
          target_id?: string | null
          metadata?: Record<string, unknown>
          created_at?: string
        }
        Update: {
          id?: string
          admin_id?: string
          action?: string
          target_table?: string
          target_id?: string | null
          metadata?: Record<string, unknown>
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_audit_log_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
    }
    Views: {
      /** Migración 038: solo full_name y phone, solo de reservas vivas del complejo de quien consulta. */
      venue_booking_contacts: {
        Row: {
          booking_id: string
          venue_id: string
          full_name: string | null
          phone: string | null
        }
        Relationships: [
          {
            foreignKeyName: "venue_booking_contacts_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: true
            referencedRelation: "bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "venue_booking_contacts_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          }
        ]
      }
      /** Migración 015, acotada en la 038: identidad pública de quienes publicaron una reseña. */
      public_user_profiles: {
        Row: {
          id: string
          full_name: string | null
          avatar_url: string | null
        }
        Relationships: [
          {
            foreignKeyName: "public_user_profiles_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          }
        ]
      }
      /** Migración 046: reseñas públicas sin user_id ni booking_id (Cláusula 4.1 Privacidad). */
      public_venue_reviews: {
        Row: {
          id: string
          venue_id: string
          rating: number
          comment: string | null
          venue_response: string | null
          created_at: string
          author_name: string | null
          author_avatar_url: string | null
          is_mine: boolean
        }
        Relationships: [
          {
            foreignKeyName: "public_venue_reviews_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          }
        ]
      }
    }
    Functions: {
      set_front_desk_push: {
        Args: { p_endpoint: string; p_p256dh?: string; p_auth?: string }
        Returns: undefined
      }
      front_desk_push_enabled: {
        Args: { p_endpoint: string }
        Returns: boolean
      }
      front_desk_venues: {
        Args: Record<PropertyKey, never>
        Returns: { id: string; name: string; is_owner: boolean }[]
      }
      front_desk_cash_open: {
        Args: { p_venue: string }
        Returns: boolean
      }
      front_desk_team: {
        Args: { p_venue: string }
        Returns: { user_id: string; email: string }[]
      }
      set_venue_staff: {
        Args: { p_venue: string; p_email?: string; p_remove?: string }
        Returns: undefined
      }
      front_desk_agenda: {
        Args: { p_venue: string; p_day: string }
        Returns: {
          court_id: string
          court_name: string
          starts_at: string | null
          ends_at: string | null
          kind: 'free' | 'manual' | 'online' | 'fixed' | 'blocked' | 'closed'
          booking_id: string | null
          fixed_turn_id: string | null
          label: string | null
          balance: number | null
          can_collect: boolean
          can_cancel: boolean
        }[]
      }
      front_desk_cancel_manual: {
        Args: { p_venue: string; p_booking: string }
        Returns: string | null
      }
      front_desk_slots: {
        Args: { p_venue: string; p_day: string }
        Returns: { court_id: string; court_name: string; start_time: string; end_time: string }[]
      }
      front_desk_book: {
        Args: { p_venue: string; p_court: string; p_day: string; p_time: string; p_customer: string; p_price: number }
        Returns: undefined
      }
      save_buffet_product: {
        Args: { p_venue: string; p_name: string; p_price: number; p_delta: number; p_active: boolean; p_product?: string; p_expected_stock?: number }
        Returns: undefined
      }
      sell_buffet_product: {
        Args: { p_venue: string; p_product: string; p_quantity: number; p_method: string; p_unit_price: number; p_day: string; p_request: string }
        Returns: undefined
      }
      venue_player_contacts: {
        Args: { p_venue: string; p_query?: string; p_player?: string }
        Returns: { player_id: string; full_name: string | null; phone: string | null }[]
      }
      cash_activity_totals: {
        Args: { p_venue: string; p_from: string; p_to: string }
        Returns: { kind: string; method: string; amount: number }[]
      }
      cash_pending_refunds: {
        Args: { p_venue: string }
        Returns: { booking_id: string; booking_date: string; start_time: string; deposit: number }[]
      }
      assign_venue_client: {
        Args: {
          p_booking?: string
          p_client: string
          p_fixed?: string
        }
        Returns: undefined
      }
      cash_turns: {
        Args: {
          p_day: string
          p_venue: string
        }
        Returns: {
          balance: number
          booking_id: string | null
          client_name: string
          court_id: string
          fixed_turn_id: string | null
          marked_debt: boolean
          occurrence_date: string
          start_time: string
          status: string
        }[]
      }
      close_venue_cash: {
        Args: {
          p_counted: Json
          p_day: string
          p_venue: string
        }
        Returns: undefined
      }
      join_slot_waitlist: {
        Args: {
          p_court: string
          p_day: string
          p_time: string
        }
        Returns: undefined
      }
      save_venue_client: {
        Args: {
          p_client?: string
          p_name?: string
          p_notes: string
          p_phone?: string
          p_player?: string
          p_venue: string
        }
        Returns: undefined
      }
      venue_activity_totals: {
        Args: {
          p_from: string
          p_to: string
          p_venue: string
        }
        Returns: {
          cancelled: number
          client: string | null
          visits: number
        }[]
      }
      venue_client_history: {
        Args: {
          p_client?: string
          p_player?: string
          p_venue: string
        }
        Returns: {
          balance: number
          court_name: string
          start_time: string
          status: string
          turn_date: string
        }[]
      }
      venue_daily_stats: {
        Args: {
          p_from: string
          p_to: string
          p_venue: string
        }
        Returns: {
          court_id: string
          hour_start: number
          occupied: number
          slots: number
        }[]
      }
      write_venue_cash: {
        Args: {
          p_amount?: number
          p_booking?: string
          p_day: string
          p_description?: string
          p_fixed?: string
          p_kind: string
          p_method?: string
          p_occurrence?: string
          p_request?: string
          p_reverses?: string
          p_venue: string
        }
        Returns: undefined
      }
      create_fixed_court_turn: {
        Args: {
          p_court: string
          p_end?: string
          p_name: string
          p_price: number
          p_start: string
          p_time: string
        }
        Returns: undefined
      }
      change_fixed_court_turn: {
        Args: { p_skip?: string; p_turn: string }
        Returns: undefined
      }
      "add_court_block": {
          Args: {
              "p_confirm_rain": boolean;
              "p_court": string;
              "p_end": string;
              "p_reason": string;
              "p_start": string;
          };
          Returns: undefined;
      };
      "get_schedule_slots": {
          Args: {
              "p_date": string;
              "p_days"?: number;
              "p_venue_id": string;
          };
          Returns: {
              "available": boolean;
              "court_id": string;
              "end_time": string;
              "priced": boolean;
              "slot_date": string;
              "start_time": string;
          }[];
      };
      /** Migración 046: permite al dueño del complejo responder una reseña sin ver user_id. */
      reply_to_venue_review: {
        Args: { p_review_id: string; p_response: string }
        Returns: undefined
      }
      /** Migración 020: turnos ya ocupados de un complejo en una fecha. */
      get_venue_availability: {
        Args: { p_venue_id: string; p_date: string }
        Returns: {
          court_id: string
          start_time: string
        }[]
      }
      /** Migración 002: si el usuario actual es admin de plataforma. */
      is_platform_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      /** Migración 034: registra un intento y dice si excede el límite. */
      check_rate_limit: {
        Args: { p_key: string; p_limit: number; p_window_seconds: number }
        Returns: {
          allowed: boolean
          remaining: number
          retry_after: number
        }[]
      }
      /** Migración 034: purga contadores de ventanas ya vencidas. */
      cleanup_rate_limits: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
    }
    Enums: {
      /** Migración 037. */
      consent_kind: 'terminos' | 'privacidad' | 'transferencia_internacional' | 'mayoria_de_edad'
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

/**
 * Por qué un pago aprobado quedó sin reserva que confirmar. Espeja el CHECK de
 * `reason` en la migración 032; si se agrega un motivo allá, va también acá.
 */
export type PaymentReconciliationReason =
  | 'reserva_inexistente'
  | 'cancelada_a_proposito'
  | 'turno_ya_vencido'
  | 'turno_reasignado'
