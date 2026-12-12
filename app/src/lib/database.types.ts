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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      categories: {
        Row: {
          id: string
          name: string
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          id?: string
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      generic_products: {
        Row: {
          category_id: string
          created_at: string
          default_min_quantity: number | null
          fraction_denominator: number | null
          household_id: string | null
          id: string
          is_price_regulated: boolean
          measure_kind: Database["public"]["Enums"]["measure_kind"]
          name: string
          pack_label: string | null
          pack_size: number | null
          reference_unit: Database["public"]["Enums"]["reference_unit"]
          suggested_location:
            | Database["public"]["Enums"]["location_kind"]
            | null
          unit_plural: string | null
          unit_singular: string | null
          updated_at: string
          usual_purchase: number | null
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          default_min_quantity?: number | null
          fraction_denominator?: number | null
          household_id?: string | null
          id?: string
          is_price_regulated?: boolean
          measure_kind?: Database["public"]["Enums"]["measure_kind"]
          name: string
          pack_label?: string | null
          pack_size?: number | null
          reference_unit?: Database["public"]["Enums"]["reference_unit"]
          suggested_location?:
            | Database["public"]["Enums"]["location_kind"]
            | null
          unit_plural?: string | null
          unit_singular?: string | null
          updated_at?: string
          usual_purchase?: number | null
        }
        Update: {
          category_id?: string
          created_at?: string
          default_min_quantity?: number | null
          fraction_denominator?: number | null
          household_id?: string | null
          id?: string
          is_price_regulated?: boolean
          measure_kind?: Database["public"]["Enums"]["measure_kind"]
          name?: string
          pack_label?: string | null
          pack_size?: number | null
          reference_unit?: Database["public"]["Enums"]["reference_unit"]
          suggested_location?:
            | Database["public"]["Enums"]["location_kind"]
            | null
          unit_plural?: string | null
          unit_singular?: string | null
          updated_at?: string
          usual_purchase?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "generic_products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "generic_products_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      household_invitations: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          expires_at: string
          household_id: string
          id: string
          used_at: string | null
          used_by: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          household_id: string
          id?: string
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          household_id?: string
          id?: string
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "household_invitations_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      household_members: {
        Row: {
          display_name: string
          household_id: string
          joined_at: string
          role: Database["public"]["Enums"]["member_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          display_name: string
          household_id: string
          joined_at?: string
          role?: Database["public"]["Enums"]["member_role"]
          user_id: string
        }
        Update: {
          display_name?: string
          household_id?: string
          joined_at?: string
          role?: Database["public"]["Enums"]["member_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "household_members_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      households: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      inventory_check_results: {
        Row: {
          check_id: string
          household_id: string
          inventory_item_id: string
          new_quantity: number | null
          new_state: Database["public"]["Enums"]["stock_state"]
          previous_quantity: number | null
          previous_state: Database["public"]["Enums"]["stock_state"]
          recorded_at: string
        }
        ComputedFields: never
        Insert: {
          check_id: string
          household_id: string
          inventory_item_id: string
          new_quantity?: number | null
          new_state: Database["public"]["Enums"]["stock_state"]
          previous_quantity?: number | null
          previous_state: Database["public"]["Enums"]["stock_state"]
          recorded_at?: string
        }
        Update: {
          check_id?: string
          household_id?: string
          inventory_item_id?: string
          new_quantity?: number | null
          new_state?: Database["public"]["Enums"]["stock_state"]
          previous_quantity?: number | null
          previous_state?: Database["public"]["Enums"]["stock_state"]
          recorded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_check_results_household_id_check_id_fkey"
            columns: ["household_id", "check_id"]
            isOneToOne: false
            referencedRelation: "inventory_checks"
            referencedColumns: ["household_id", "id"]
          },
          {
            foreignKeyName: "inventory_check_results_household_id_inventory_item_id_fkey"
            columns: ["household_id", "inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["household_id", "id"]
          },
        ]
      }
      inventory_checks: {
        Row: {
          completed_at: string | null
          household_id: string
          id: string
          location_id: string | null
          started_at: string
          started_by: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          household_id: string
          id?: string
          location_id?: string | null
          started_at?: string
          started_by?: string | null
        }
        Update: {
          completed_at?: string | null
          household_id?: string
          id?: string
          location_id?: string | null
          started_at?: string
          started_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_checks_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_checks_household_id_location_id_fkey"
            columns: ["household_id", "location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["household_id", "id"]
          },
        ]
      }
      inventory_items: {
        Row: {
          created_at: string
          expires_on: string | null
          generic_product_id: string
          household_id: string
          id: string
          location_id: string | null
          min_quantity: number | null
          quantity: number | null
          stock_state: Database["public"]["Enums"]["stock_state"]
          track_quantity: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_on?: string | null
          generic_product_id: string
          household_id: string
          id?: string
          location_id?: string | null
          min_quantity?: number | null
          quantity?: number | null
          stock_state?: Database["public"]["Enums"]["stock_state"]
          track_quantity?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          expires_on?: string | null
          generic_product_id?: string
          household_id?: string
          id?: string
          location_id?: string | null
          min_quantity?: number | null
          quantity?: number | null
          stock_state?: Database["public"]["Enums"]["stock_state"]
          track_quantity?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_generic_product_id_fkey"
            columns: ["generic_product_id"]
            isOneToOne: false
            referencedRelation: "generic_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_items_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_items_household_id_location_id_fkey"
            columns: ["household_id", "location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["household_id", "id"]
          },
        ]
      }
      item_images: {
        Row: {
          gtin: string
          household_id: string
          source: Database["public"]["Enums"]["item_image_source"]
          storage_path: string | null
          updated_at: string
          updated_by: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          gtin: string
          household_id: string
          source: Database["public"]["Enums"]["item_image_source"]
          storage_path?: string | null
          updated_at?: string
          updated_by?: string | null
          url?: string | null
        }
        Update: {
          gtin?: string
          household_id?: string
          source?: Database["public"]["Enums"]["item_image_source"]
          storage_path?: string | null
          updated_at?: string
          updated_by?: string | null
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "item_images_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      item_reviews: {
        Row: {
          comment: string | null
          created_at: string
          gtin: string
          household_id: string
          id: string
          updated_at: string
          user_id: string
          verdict: Database["public"]["Enums"]["review_verdict"]
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          gtin: string
          household_id: string
          id?: string
          updated_at?: string
          user_id?: string
          verdict: Database["public"]["Enums"]["review_verdict"]
        }
        Update: {
          comment?: string | null
          created_at?: string
          gtin?: string
          household_id?: string
          id?: string
          updated_at?: string
          user_id?: string
          verdict?: Database["public"]["Enums"]["review_verdict"]
        }
        Relationships: [
          {
            foreignKeyName: "item_reviews_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      items: {
        Row: {
          brand: string | null
          created_at: string
          created_by: string | null
          format_quantity: number | null
          format_unit: Database["public"]["Enums"]["format_unit"] | null
          generic_product_id: string
          gtin: string
          household_id: string | null
          id: string
          name: string | null
          source: Database["public"]["Enums"]["item_source"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          created_at?: string
          created_by?: string | null
          format_quantity?: number | null
          format_unit?: Database["public"]["Enums"]["format_unit"] | null
          generic_product_id: string
          gtin: string
          household_id?: string | null
          id?: string
          name?: string | null
          source?: Database["public"]["Enums"]["item_source"]
          updated_at?: string
        }
        Update: {
          brand?: string | null
          created_at?: string
          created_by?: string | null
          format_quantity?: number | null
          format_unit?: Database["public"]["Enums"]["format_unit"] | null
          generic_product_id?: string
          gtin?: string
          household_id?: string | null
          id?: string
          name?: string | null
          source?: Database["public"]["Enums"]["item_source"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "items_generic_product_id_fkey"
            columns: ["generic_product_id"]
            isOneToOne: false
            referencedRelation: "generic_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "items_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      locations: {
        Row: {
          created_at: string
          household_id: string
          id: string
          kind: Database["public"]["Enums"]["location_kind"]
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          household_id: string
          id?: string
          kind?: Database["public"]["Enums"]["location_kind"]
          name: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          household_id?: string
          id?: string
          kind?: Database["public"]["Enums"]["location_kind"]
          name?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "locations_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          household_id: string
          id: string
          p256dh: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          household_id: string
          id?: string
          p256dh: string
          user_id?: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          household_id?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      shopping_list_items: {
        Row: {
          added_by: string | null
          checked_at: string | null
          checked_by: string | null
          created_at: string
          generic_product_id: string | null
          household_id: string
          id: string
          label: string | null
          note: string | null
          origin: Database["public"]["Enums"]["list_origin"]
          quantity: number | null
          status: Database["public"]["Enums"]["list_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          checked_at?: string | null
          checked_by?: string | null
          created_at?: string
          generic_product_id?: string | null
          household_id: string
          id?: string
          label?: string | null
          note?: string | null
          origin?: Database["public"]["Enums"]["list_origin"]
          quantity?: number | null
          status?: Database["public"]["Enums"]["list_status"]
          updated_at?: string
        }
        Update: {
          added_by?: string | null
          checked_at?: string | null
          checked_by?: string | null
          created_at?: string
          generic_product_id?: string | null
          household_id?: string
          id?: string
          label?: string | null
          note?: string | null
          origin?: Database["public"]["Enums"]["list_origin"]
          quantity?: number | null
          status?: Database["public"]["Enums"]["list_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shopping_list_items_generic_product_id_fkey"
            columns: ["generic_product_id"]
            isOneToOne: false
            referencedRelation: "generic_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shopping_list_items_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
      shopping_reminders: {
        Row: {
          household_id: string
          next_shopping_date: string | null
          reminder_hour: number
          sent_for: string | null
          time_zone: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          household_id: string
          next_shopping_date?: string | null
          reminder_hour?: number
          sent_for?: string | null
          time_zone?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          household_id?: string
          next_shopping_date?: string | null
          reminder_hour?: number
          sent_for?: string | null
          time_zone?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shopping_reminders_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: true
            referencedRelation: "households"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_household: {
        Args: { p_display_name: string; p_name: string }
        Returns: string
      }
      create_invitation: { Args: { p_household_id: string }; Returns: string }
      enregistrer_abonnement: {
        Args: {
          p_auth: string
          p_endpoint: string
          p_household_id: string
          p_p256dh: string
        }
        Returns: undefined
      }
      is_household_admin: { Args: { hid: string }; Returns: boolean }
      is_household_member: { Args: { hid: string }; Returns: boolean }
      join_household: {
        Args: { p_code: string; p_display_name: string }
        Returns: string
      }
      moment_rappel: {
        Args: { d: string; fuseau: string; heure: number }
        Returns: string
      }
      nombre_telephones_rappel: {
        Args: { p_household_id: string }
        Returns: number
      }
      ping: { Args: Record<PropertyKey, never>; Returns: string }
      prendre_rappels_dus: {
        Args: Record<PropertyKey, never>
        Returns: {
          articles_a_acheter: number
          auth: string
          endpoint: string
          household_id: string
          p256dh: string
          produits_a_consommer: number
          subscription_id: string
        }[]
      }
    }
    Enums: {
      format_unit: "g" | "kg" | "ml" | "l" | "each"
      item_image_source: "open_food_facts" | "photo"
      item_source: "receipt" | "open_food_facts" | "manual"
      list_origin: "manual" | "auto" | "check"
      list_status: "pending" | "bought"
      location_kind: "fridge" | "freezer" | "pantry" | "storage" | "other"
      measure_kind: "count" | "container"
      member_role: "admin" | "member"
      reference_unit: "each" | "kg" | "l"
      review_verdict: "like" | "avoid"
      stock_state: "full" | "low" | "out"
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
    Enums: {
      format_unit: ["g", "kg", "ml", "l", "each"],
      item_image_source: ["open_food_facts", "photo"],
      item_source: ["receipt", "open_food_facts", "manual"],
      list_origin: ["manual", "auto", "check"],
      list_status: ["pending", "bought"],
      location_kind: ["fridge", "freezer", "pantry", "storage", "other"],
      measure_kind: ["count", "container"],
      member_role: ["admin", "member"],
      reference_unit: ["each", "kg", "l"],
      review_verdict: ["like", "avoid"],
      stock_state: ["full", "low", "out"],
    },
  },
} as const
