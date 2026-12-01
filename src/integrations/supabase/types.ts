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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      app_secrets: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      articles: {
        Row: {
          author_name: string | null
          category: string | null
          citations: Json | null
          content_markdown: string
          cover_image_prompt: string | null
          cover_image_url: string | null
          created_at: string | null
          excerpt: string | null
          id: string
          meta_description: string | null
          published_at: string | null
          seo_title: string | null
          slug: string
          tags: string[] | null
          title: string
        }
        ComputedFields: never
        Insert: {
          author_name?: string | null
          category?: string | null
          citations?: Json | null
          content_markdown: string
          cover_image_prompt?: string | null
          cover_image_url?: string | null
          created_at?: string | null
          excerpt?: string | null
          id?: string
          meta_description?: string | null
          published_at?: string | null
          seo_title?: string | null
          slug: string
          tags?: string[] | null
          title: string
        }
        Update: {
          author_name?: string | null
          category?: string | null
          citations?: Json | null
          content_markdown?: string
          cover_image_prompt?: string | null
          cover_image_url?: string | null
          created_at?: string | null
          excerpt?: string | null
          id?: string
          meta_description?: string | null
          published_at?: string | null
          seo_title?: string | null
          slug?: string
          tags?: string[] | null
          title?: string
        }
        Relationships: []
      }
      job_social_posts: {
        Row: {
          created_at: string
          error: string | null
          external_post_id: string | null
          id: string
          job_id: string
          platform: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          external_post_id?: string | null
          id?: string
          job_id: string
          platform?: string
          status?: string
        }
        Update: {
          created_at?: string
          error?: string | null
          external_post_id?: string | null
          id?: string
          job_id?: string
          platform?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_social_posts_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          apply_before: string | null
          apply_before_date: string | null
          apply_url: string | null
          archived_at: string | null
          category: string | null
          clean_description: string | null
          company: string
          company_logo: string | null
          created_at: string
          description: string | null
          employment_type: string | null
          external_id: string | null
          featured_until: string | null
          id: string
          is_featured: boolean
          is_remote: boolean | null
          job_type: string | null
          listing_type: string | null
          location: string | null
          payment_id: string | null
          payment_status: string | null
          posted_at: string | null
          salary: string | null
          skills: string[] | null
          slug: string | null
          source: string | null
          submitter_email: string | null
          tags: string[] | null
          title: string
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          apply_before?: string | null
          apply_before_date?: string | null
          apply_url?: string | null
          archived_at?: string | null
          category?: string | null
          clean_description?: string | null
          company: string
          company_logo?: string | null
          created_at?: string
          description?: string | null
          employment_type?: string | null
          external_id?: string | null
          featured_until?: string | null
          id?: string
          is_featured?: boolean
          is_remote?: boolean | null
          job_type?: string | null
          listing_type?: string | null
          location?: string | null
          payment_id?: string | null
          payment_status?: string | null
          posted_at?: string | null
          salary?: string | null
          skills?: string[] | null
          slug?: string | null
          source?: string | null
          submitter_email?: string | null
          tags?: string[] | null
          title: string
          updated_at?: string
          url: string
        }
        Update: {
          apply_before?: string | null
          apply_before_date?: string | null
          apply_url?: string | null
          archived_at?: string | null
          category?: string | null
          clean_description?: string | null
          company?: string
          company_logo?: string | null
          created_at?: string
          description?: string | null
          employment_type?: string | null
          external_id?: string | null
          featured_until?: string | null
          id?: string
          is_featured?: boolean
          is_remote?: boolean | null
          job_type?: string | null
          listing_type?: string | null
          location?: string | null
          payment_id?: string | null
          payment_status?: string | null
          posted_at?: string | null
          salary?: string | null
          skills?: string[] | null
          slug?: string | null
          source?: string | null
          submitter_email?: string | null
          tags?: string[] | null
          title?: string
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      newsletters: {
        Row: {
          content: string
          created_at: string
          expires_at: string
          id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          expires_at: string
          id?: string
          title: string
        }
        Update: {
          content?: string
          created_at?: string
          expires_at?: string
          id?: string
          title?: string
        }
        Relationships: []
      }
      posts: {
        Row: {
          author: string | null
          category: string | null
          citations: NonNullable<Json>
          content_html: string | null
          content_markdown: string | null
          cover_image_prompt: string | null
          cover_image_url: string | null
          created_at: string
          excerpt: string | null
          id: string
          meta_description: string | null
          published_at: string
          seo_title: string | null
          slug: string
          source_id: string
          tags: string[]
          title: string
        }
        ComputedFields: never
        Insert: {
          author?: string | null
          category?: string | null
          citations?: NonNullable<Json>
          content_html?: string | null
          content_markdown?: string | null
          cover_image_prompt?: string | null
          cover_image_url?: string | null
          created_at?: string
          excerpt?: string | null
          id?: string
          meta_description?: string | null
          published_at?: string
          seo_title?: string | null
          slug: string
          source_id: string
          tags?: string[]
          title: string
        }
        Update: {
          author?: string | null
          category?: string | null
          citations?: NonNullable<Json>
          content_html?: string | null
          content_markdown?: string | null
          cover_image_prompt?: string | null
          cover_image_url?: string | null
          created_at?: string
          excerpt?: string | null
          id?: string
          meta_description?: string | null
          published_at?: string
          seo_title?: string | null
          slug?: string
          source_id?: string
          tags?: string[]
          title?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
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
