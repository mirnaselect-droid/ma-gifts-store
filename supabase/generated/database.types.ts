/* eslint-disable */
// GENERATED FROM LIVE SUPABASE PROJECT bxaksbstuwzfuzbtdwsw
// Generated at 2026-12-20. Do not edit manually.
// This is a read-only schema type snapshot; it is NOT a migration and does not
// reconstruct historical DDL or prove migration-history equivalence.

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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      addresses: {
        Row: {
          address_line: string
          city: string
          country_code: string
          created_at: string
          id: string
          is_default: boolean
          label: string
          phone: string
          postal_code: string | null
          recipient_name: string
          region: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address_line: string
          city: string
          country_code: string
          created_at?: string
          id?: string
          is_default?: boolean
          label?: string
          phone: string
          postal_code?: string | null
          recipient_name: string
          region?: string | null
          user_id: string
        }
        Update: {
          address_line?: string
          city?: string
          country_code?: string
          created_at?: string
          id?: string
          is_default?: boolean
          label?: string
          phone?: string
          postal_code?: string | null
          recipient_name?: string
          region?: string | null
          user_id?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string
          description_ar: string | null
          description_en: string | null
          id: string
          image_url: string | null
          is_active: boolean
          name_ar: string
          name_en: string
          parent_id: string | null
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description_ar?: string | null
          description_en?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          name_ar: string
          name_en: string
          parent_id?: string | null
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          description_ar?: string | null
          description_en?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          name_ar?: string
          name_en?: string
          parent_id?: string | null
          slug?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          id: string
          line_total: number
          order_id: string
          product_id: string | null
          product_image: string | null
          product_name: string
          product_snapshot: Json | null
          quality: string | null
          quality_snapshot: Json | null
          quantity: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          line_total: number
          order_id: string
          product_id?: string | null
          product_image?: string | null
          product_name: string
          product_snapshot?: Json | null
          quality?: string | null
          quality_snapshot?: Json | null
          quantity: number
          unit_price: number
        }
        Update: {
          id?: string
          line_total?: number
          order_id?: string
          product_id?: string | null
          product_image?: string | null
          product_name?: string
          product_snapshot?: Json | null
          quality?: string | null
          quality_snapshot?: Json | null
          quantity?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          balance_due_amount: number
          balance_due_date: string | null
          city: string
          country_code: string
          coupon_code: string | null
          created_at: string
          currency: string
          customer_email: string | null
          customer_name: string
          customer_phone: string
          delivery_max_days: number
          delivery_min_days: number
          delivery_scheduled_date: string | null
          delivery_window_end: string | null
          delivery_window_start: string | null
          deposit_amount: number
          deposit_percent: number
          deposit_required: boolean
          discount_amount: number
          estimated_delivery_date: string | null
          id: string
          is_test_order: boolean
          notes: string | null
          order_number: string
          payment_amount_confirmed: number
          payment_amount_submitted: number | null
          payment_method: string
          payment_receipt_path: string | null
          payment_receipt_uploaded_at: string | null
          payment_reference: string | null
          payment_status: string
          payment_submitted_at: string | null
          shipped_at: string | null
          shipping_address: string
          shipping_fee: number
          status: string
          subtotal: number
          total: number
          tracking_note: string | null
          tracking_updated_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance_due_amount?: number
          balance_due_date?: string | null
          city: string
          country_code: string
          coupon_code?: string | null
          created_at?: string
          currency?: string
          customer_email?: string | null
          customer_name: string
          customer_phone: string
          delivery_max_days?: number
          delivery_min_days?: number
          delivery_scheduled_date?: string | null
          delivery_window_end?: string | null
          delivery_window_start?: string | null
          deposit_amount?: number
          deposit_percent?: number
          deposit_required?: boolean
          discount_amount?: number
          estimated_delivery_date?: string | null
          id?: string
          is_test_order?: boolean
          notes?: string | null
          order_number?: string
          payment_amount_confirmed?: number
          payment_amount_submitted?: number | null
          payment_method?: string
          payment_receipt_path?: string | null
          payment_receipt_uploaded_at?: string | null
          payment_reference?: string | null
          payment_status?: string
          payment_submitted_at?: string | null
          shipped_at?: string | null
          shipping_address: string
          shipping_fee?: number
          status?: string
          subtotal: number
          total: number
          tracking_note?: string | null
          tracking_updated_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          balance_due_amount?: number
          balance_due_date?: string | null
          city?: string
          country_code?: string
          coupon_code?: string | null
          created_at?: string
          currency?: string
          customer_email?: string | null
          customer_name?: string
          customer_phone?: string
          delivery_max_days?: number
          delivery_min_days?: number
          delivery_scheduled_date?: string | null
          delivery_window_end?: string | null
          delivery_window_start?: string | null
          deposit_amount?: number
          deposit_percent?: number
          deposit_required?: boolean
          discount_amount?: number
          estimated_delivery_date?: string | null
          id?: string
          is_test_order?: boolean
          notes?: string | null
          order_number?: string
          payment_amount_confirmed?: number
          payment_amount_submitted?: number | null
          payment_method?: string
          payment_receipt_path?: string | null
          payment_receipt_uploaded_at?: string | null
          payment_reference?: string | null
          payment_status?: string
          payment_submitted_at?: string | null
          shipped_at?: string | null
          shipping_address?: string
          shipping_fee?: number
          status?: string
          subtotal?: number
          total?: number
          tracking_note?: string | null
          tracking_updated_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      product_reviews: {
        Row: {
          body: string
          created_at: string
          id: string
          order_id: string
          product_id: string
          rating: number
          status: string
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          order_id: string
          product_id: string
          rating: number
          status?: string
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          order_id?: string
          product_id?: string
          rating?: number
          status?: string
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_reviews_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          category_id: string | null
          compare_at_price: number | null
          created_at: string
          currency: string
          description_ar: string | null
          description_en: string | null
          id: string
          images: string[]
          is_active: boolean
          is_featured: boolean
          name_ar: string
          name_en: string
          price: number
          sku: string | null
          slug: string
          sort_order: number
          stock_quantity: number
          track_inventory: boolean
          translations: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          compare_at_price?: number | null
          created_at?: string
          currency?: string
          description_ar?: string | null
          description_en?: string | null
          id?: string
          images?: string[]
          is_active?: boolean
          is_featured?: boolean
          name_ar: string
          name_en: string
          price: number
          sku?: string | null
          slug: string
          sort_order?: number
          stock_quantity?: number
          track_inventory?: boolean
          translations?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          compare_at_price?: number | null
          created_at?: string
          currency?: string
          description_ar?: string | null
          description_en?: string | null
          id?: string
          images?: string[]
          is_active?: boolean
          is_featured?: boolean
          name_ar?: string
          name_en?: string
          price?: number
          sku?: string | null
          slug?: string
          sort_order?: number
          stock_quantity?: number
          track_inventory?: boolean
          translations?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          country_code: string | null
          created_at: string
          first_name: string
          gender: string | null
          id: string
          last_name: string
          phone: string | null
          phone_country_code: string | null
          preferred_locale: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          country_code?: string | null
          created_at?: string
          first_name?: string
          gender?: string | null
          id: string
          last_name?: string
          phone?: string | null
          phone_country_code?: string | null
          preferred_locale?: string
          updated_at?: string
        }
        Update: {
          country_code?: string | null
          created_at?: string
          first_name?: string
          gender?: string | null
          id?: string
          last_name?: string
          phone?: string | null
          phone_country_code?: string | null
          preferred_locale?: string
          updated_at?: string
        }
        Relationships: []
      }
      store_admins: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      store_coupons: {
        Row: {
          code: string
          created_at: string
          currency: string | null
          description: string | null
          discount_type: string
          discount_value: number
          ends_at: string | null
          id: string
          is_active: boolean
          minimum_order: number
          starts_at: string | null
          updated_at: string
          usage_count: number
          usage_limit: number | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          currency?: string | null
          description?: string | null
          discount_type: string
          discount_value: number
          ends_at?: string | null
          id?: string
          is_active?: boolean
          minimum_order?: number
          starts_at?: string | null
          updated_at?: string
          usage_count?: number
          usage_limit?: number | null
        }
        Update: {
          code?: string
          created_at?: string
          currency?: string | null
          description?: string | null
          discount_type?: string
          discount_value?: number
          ends_at?: string | null
          id?: string
          is_active?: boolean
          minimum_order?: number
          starts_at?: string | null
          updated_at?: string
          usage_count?: number
          usage_limit?: number | null
        }
        Relationships: []
      }
      store_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      support_conversations: {
        Row: {
          created_at: string
          id: string
          status: string
          subject: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          status?: string
          subject?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          status?: string
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      support_messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          id: string
          sender_id: string
          sender_role: string
        }
        ComputedFields: never
        Insert: {
          body: string
          conversation_id: string
          created_at?: string
          id?: string
          sender_id: string
          sender_role: string
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          id?: string
          sender_id?: string
          sender_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "support_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_webhook_events: {
        Row: {
          event_type: string
          id: number
          payload: NonNullable<Json>
          received_at: string
        }
        ComputedFields: never
        Insert: {
          event_type: string
          id?: never
          payload: NonNullable<Json>
          received_at?: string
        }
        Update: {
          event_type?: string
          id?: never
          payload?: NonNullable<Json>
          received_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_customer_order_secure: {
        Args: {
          p_city: string
          p_country: string
          p_customer_email: string
          p_customer_name: string
          p_customer_phone: string
          p_items: Json
          p_notes: string
          p_payment_method: string
          p_shipping_address: string
          p_user_id: string
        }
        Returns: Json
      }
      create_customer_order_with_coupon_secure:
        | {
            Args: {
              p_city: string
              p_country: string
              p_coupon_code?: string
              p_customer_email: string
              p_customer_name: string
              p_customer_phone: string
              p_items: Json
              p_notes: string
              p_payment_method: string
              p_shipping_address: string
              p_user_id: string
            }
            Returns: Json
          }
        | {
            Args: {
              p_balance_due_date: string
              p_city: string
              p_country: string
              p_coupon_code: string
              p_customer_email: string
              p_customer_name: string
              p_customer_phone: string
              p_delivery_date: string
              p_items: Json
              p_notes: string
              p_payment_method: string
              p_shipping_address: string
              p_use_deposit: boolean
              p_user_id: string
            }
            Returns: Json
          }
        | {
            Args: {
              p_balance_due_date: string
              p_city: string
              p_country: string
              p_coupon_code: string
              p_customer_email: string
              p_customer_name: string
              p_customer_phone: string
              p_delivery_date: string
              p_deposit_amount?: number
              p_items: Json
              p_notes: string
              p_payment_method: string
              p_shipping_address: string
              p_use_deposit: boolean
              p_user_id: string
            }
            Returns: Json
          }
      validate_store_coupon: {
        Args: { p_code: string; p_currency: string; p_subtotal: number }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
