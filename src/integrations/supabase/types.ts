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
      activity_logs: {
        Row: {
          action: string
          created_at: string
          entity_id: string | null
          entity_type: string | null
          id: string
          restaurant_id: string | null
          user_id: string | null
        }
        Insert: {
          action: string
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          restaurant_id?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          restaurant_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_logs_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          icone: string
          id: string
          nome: string
          ordem: number
          restaurant_id: string
        }
        Insert: {
          created_at?: string
          icone?: string
          id?: string
          nome: string
          ordem?: number
          restaurant_id: string
        }
        Update: {
          created_at?: string
          icone?: string
          id?: string
          nome?: string
          ordem?: number
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      features: {
        Row: {
          avaliacao: boolean
          chamar_garcom: boolean
          id: string
          painel_cozinha: boolean
          pedido_direto: boolean
          pedir_conta: boolean
          percentual_taxa: number
          restaurant_id: string
          taxa_servico: boolean
        }
        Insert: {
          avaliacao?: boolean
          chamar_garcom?: boolean
          id?: string
          painel_cozinha?: boolean
          pedido_direto?: boolean
          pedir_conta?: boolean
          percentual_taxa?: number
          restaurant_id: string
          taxa_servico?: boolean
        }
        Update: {
          avaliacao?: boolean
          chamar_garcom?: boolean
          id?: string
          painel_cozinha?: boolean
          pedido_direto?: boolean
          pedir_conta?: boolean
          percentual_taxa?: number
          restaurant_id?: string
          taxa_servico?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "features_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          message: string | null
          read: boolean
          restaurant_id: string
          table_id: string | null
          type: Database["public"]["Enums"]["notification_type"]
        }
        Insert: {
          created_at?: string
          id?: string
          message?: string | null
          read?: boolean
          restaurant_id: string
          table_id?: string | null
          type: Database["public"]["Enums"]["notification_type"]
        }
        Update: {
          created_at?: string
          id?: string
          message?: string | null
          read?: boolean
          restaurant_id?: string
          table_id?: string | null
          type?: Database["public"]["Enums"]["notification_type"]
        }
        Relationships: [
          {
            foreignKeyName: "notifications_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "tables"
            referencedColumns: ["id"]
          },
        ]
      }
      order_counters: {
        Row: {
          last_number: number
          restaurant_id: string
        }
        Insert: {
          last_number?: number
          restaurant_id: string
        }
        Update: {
          last_number?: number
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_counters_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          id: string
          nome_produto: string
          observacao: string | null
          order_id: string
          preco_unitario: number
          product_id: string | null
          quantidade: number
          subtotal: number
        }
        Insert: {
          id?: string
          nome_produto: string
          observacao?: string | null
          order_id: string
          preco_unitario: number
          product_id?: string | null
          quantidade: number
          subtotal: number
        }
        Update: {
          id?: string
          nome_produto?: string
          observacao?: string | null
          order_id?: string
          preco_unitario?: number
          product_id?: string | null
          quantidade?: number
          subtotal?: number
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
          created_at: string
          id: string
          numero_pedido: number
          observacao_geral: string | null
          restaurant_id: string
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          table_id: string | null
          taxa: number
          total: number
        }
        Insert: {
          created_at?: string
          id?: string
          numero_pedido: number
          observacao_geral?: string | null
          restaurant_id: string
          status?: Database["public"]["Enums"]["order_status"]
          subtotal?: number
          table_id?: string | null
          taxa?: number
          total?: number
        }
        Update: {
          created_at?: string
          id?: string
          numero_pedido?: number
          observacao_geral?: string | null
          restaurant_id?: string
          status?: Database["public"]["Enums"]["order_status"]
          subtotal?: number
          table_id?: string | null
          taxa?: number
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "orders_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "tables"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          category_id: string | null
          created_at: string
          descricao: string | null
          disponivel: boolean
          foto_url: string | null
          id: string
          nome: string
          ordem: number
          preco: number
          restaurant_id: string
          tag: Database["public"]["Enums"]["product_tag"]
        }
        Insert: {
          category_id?: string | null
          created_at?: string
          descricao?: string | null
          disponivel?: boolean
          foto_url?: string | null
          id?: string
          nome: string
          ordem?: number
          preco?: number
          restaurant_id: string
          tag?: Database["public"]["Enums"]["product_tag"]
        }
        Update: {
          category_id?: string | null
          created_at?: string
          descricao?: string | null
          disponivel?: boolean
          foto_url?: string | null
          id?: string
          nome?: string
          ordem?: number
          preco?: number
          restaurant_id?: string
          tag?: Database["public"]["Enums"]["product_tag"]
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          id: string
          nome: string | null
          restaurant_id: string | null
          role: Database["public"]["Enums"]["app_role"]
        }
        Insert: {
          created_at?: string
          email?: string | null
          id: string
          nome?: string | null
          restaurant_id?: string | null
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          nome?: string | null
          restaurant_id?: string | null
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: [
          {
            foreignKeyName: "profiles_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurants: {
        Row: {
          cidade: string | null
          cnpj: string | null
          cor_primaria: string
          cor_secundaria: string
          created_at: string
          dias_funcionamento: string[]
          email_proprietario: string | null
          endereco: string | null
          estado: string | null
          horario_abertura: string | null
          horario_fechamento: string | null
          id: string
          informacoes_rodape: string | null
          logo_url: string | null
          mensagem_boas_vindas: string | null
          nome: string
          plano: Database["public"]["Enums"]["restaurant_plan"]
          slug: string
          status: Database["public"]["Enums"]["restaurant_status"]
          telefone: string | null
        }
        Insert: {
          cidade?: string | null
          cnpj?: string | null
          cor_primaria?: string
          cor_secundaria?: string
          created_at?: string
          dias_funcionamento?: string[]
          email_proprietario?: string | null
          endereco?: string | null
          estado?: string | null
          horario_abertura?: string | null
          horario_fechamento?: string | null
          id?: string
          informacoes_rodape?: string | null
          logo_url?: string | null
          mensagem_boas_vindas?: string | null
          nome: string
          plano?: Database["public"]["Enums"]["restaurant_plan"]
          slug: string
          status?: Database["public"]["Enums"]["restaurant_status"]
          telefone?: string | null
        }
        Update: {
          cidade?: string | null
          cnpj?: string | null
          cor_primaria?: string
          cor_secundaria?: string
          created_at?: string
          dias_funcionamento?: string[]
          email_proprietario?: string | null
          endereco?: string | null
          estado?: string | null
          horario_abertura?: string | null
          horario_fechamento?: string | null
          id?: string
          informacoes_rodape?: string | null
          logo_url?: string | null
          mensagem_boas_vindas?: string | null
          nome?: string
          plano?: Database["public"]["Enums"]["restaurant_plan"]
          slug?: string
          status?: Database["public"]["Enums"]["restaurant_status"]
          telefone?: string | null
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          current_period_end: string | null
          restaurant_id: string
          status: Database["public"]["Enums"]["subscription_status"]
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
        }
        Insert: {
          current_period_end?: string | null
          restaurant_id: string
          status?: Database["public"]["Enums"]["subscription_status"]
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
        }
        Update: {
          current_period_end?: string | null
          restaurant_id?: string
          status?: Database["public"]["Enums"]["subscription_status"]
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      tables: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          numero: number
          restaurant_id: string
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          numero: number
          restaurant_id: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          numero?: number
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tables_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_order: {
        Args: {
          _items: Json
          _observacao_geral?: string
          _restaurant_id: string
          _table_id: string
        }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_super_admin: { Args: { _user_id: string }; Returns: boolean }
      user_restaurant_id: { Args: { _user_id: string }; Returns: string }
    }
    Enums: {
      app_role: "super_admin" | "restaurant_admin" | "cozinha"
      notification_type:
        | "chamar_garcom"
        | "pedir_conta"
        | "pedido_novo"
        | "pedido_cancelado"
      order_status: "novo" | "em_preparo" | "pronto" | "entregue" | "cancelado"
      product_tag:
        | "nenhuma"
        | "popular"
        | "novo"
        | "vegano"
        | "light"
        | "chef"
        | "promocao"
      restaurant_plan: "basico" | "completo"
      restaurant_status: "ativo" | "bloqueado"
      subscription_status:
        | "trialing"
        | "active"
        | "past_due"
        | "canceled"
        | "incomplete"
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
      app_role: ["super_admin", "restaurant_admin", "cozinha"],
      notification_type: [
        "chamar_garcom",
        "pedir_conta",
        "pedido_novo",
        "pedido_cancelado",
      ],
      order_status: ["novo", "em_preparo", "pronto", "entregue", "cancelado"],
      product_tag: [
        "nenhuma",
        "popular",
        "novo",
        "vegano",
        "light",
        "chef",
        "promocao",
      ],
      restaurant_plan: ["basico", "completo"],
      restaurant_status: ["ativo", "bloqueado"],
      subscription_status: [
        "trialing",
        "active",
        "past_due",
        "canceled",
        "incomplete",
      ],
    },
  },
} as const
