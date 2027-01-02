export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json | null
          operationName?: string | null
          query?: string | null
          variables?: Json | null
        }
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
  public: {
    Tables: {
      aceptaciones_terminos: {
        Row: {
          aceptado_at: string
          id: string
          modulo: string
          persona_id: string
          texto: string
          version: number
        }
        Insert: {
          aceptado_at?: string
          id?: string
          modulo: string
          persona_id: string
          texto: string
          version: number
        }
        Update: {
          aceptado_at?: string
          id?: string
          modulo?: string
          persona_id?: string
          texto?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "aceptaciones_terminos_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aceptaciones_terminos_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      actas_descanso_sustitutorio: {
        Row: {
          archivo_base64: string | null
          archivo_nombre: string | null
          created_at: string
          id: string
          referencia: string
          storage_path: string | null
          subida_por: string | null
          updated_at: string
        }
        Insert: {
          archivo_base64?: string | null
          archivo_nombre?: string | null
          created_at?: string
          id?: string
          referencia: string
          storage_path?: string | null
          subida_por?: string | null
          updated_at?: string
        }
        Update: {
          archivo_base64?: string | null
          archivo_nombre?: string | null
          created_at?: string
          id?: string
          referencia?: string
          storage_path?: string | null
          subida_por?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "actas_descanso_sustitutorio_subida_por_fkey"
            columns: ["subida_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "actas_descanso_sustitutorio_subida_por_fkey"
            columns: ["subida_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      alertas: {
        Row: {
          canal: string
          created_at: string
          enviado_at: string | null
          estado: string
          id: string
          intentos: number
          leido_at: string | null
          nota_fallo: string | null
          payload: Json
          persona_id: string | null
          procesando_desde: string | null
          tipo: string
          ultimo_intento_at: string | null
        }
        Insert: {
          canal: string
          created_at?: string
          enviado_at?: string | null
          estado?: string
          id?: string
          intentos?: number
          leido_at?: string | null
          nota_fallo?: string | null
          payload?: Json
          persona_id?: string | null
          procesando_desde?: string | null
          tipo: string
          ultimo_intento_at?: string | null
        }
        Update: {
          canal?: string
          created_at?: string
          enviado_at?: string | null
          estado?: string
          id?: string
          intentos?: number
          leido_at?: string | null
          nota_fallo?: string | null
          payload?: Json
          persona_id?: string | null
          procesando_desde?: string | null
          tipo?: string
          ultimo_intento_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "alertas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alertas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      almuerzos_planificados: {
        Row: {
          created_at: string
          creado_por: string
          desde: string | null
          fecha: string
          minutos: number | null
          persona_id: string
        }
        Insert: {
          created_at?: string
          creado_por: string
          desde?: string | null
          fecha: string
          minutos?: number | null
          persona_id: string
        }
        Update: {
          created_at?: string
          creado_por?: string
          desde?: string | null
          fecha?: string
          minutos?: number | null
          persona_id?: string
        }
        Relationships: []
      }
      anuncios: {
        Row: {
          anulado_at: string | null
          anulado_por: string | null
          cuerpo: string
          id: string
          publicado_at: string
          publicado_por: string
          sede_id: string | null
          titulo: string
        }
        Insert: {
          anulado_at?: string | null
          anulado_por?: string | null
          cuerpo: string
          id?: string
          publicado_at?: string
          publicado_por: string
          sede_id?: string | null
          titulo: string
        }
        Update: {
          anulado_at?: string | null
          anulado_por?: string | null
          cuerpo?: string
          id?: string
          publicado_at?: string
          publicado_por?: string
          sede_id?: string | null
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "anuncios_anulado_por_fkey"
            columns: ["anulado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anuncios_anulado_por_fkey"
            columns: ["anulado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anuncios_publicado_por_fkey"
            columns: ["publicado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anuncios_publicado_por_fkey"
            columns: ["publicado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anuncios_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      anuncios_leidos: {
        Row: {
          anuncio_id: string
          leido_at: string
          persona_id: string
        }
        Insert: {
          anuncio_id: string
          leido_at?: string
          persona_id: string
        }
        Update: {
          anuncio_id?: string
          leido_at?: string
          persona_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "anuncios_leidos_anuncio_id_fkey"
            columns: ["anuncio_id"]
            isOneToOne: false
            referencedRelation: "anuncios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anuncios_leidos_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anuncios_leidos_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      archivo_empresa: {
        Row: {
          bytes: number
          entidad: string
          fecha_documento: string
          id: string
          mime: string
          nombre_archivo: string
          nota: string | null
          numero: string | null
          reemplaza_a: string | null
          retirado_at: string | null
          retirado_motivo: string | null
          retirado_por: string | null
          sede_id: string | null
          storage_path: string
          subido_at: string
          subido_por: string
          titulo: string
          vence_el: string | null
        }
        Insert: {
          bytes: number
          entidad: string
          fecha_documento: string
          id?: string
          mime: string
          nombre_archivo: string
          nota?: string | null
          numero?: string | null
          reemplaza_a?: string | null
          retirado_at?: string | null
          retirado_motivo?: string | null
          retirado_por?: string | null
          sede_id?: string | null
          storage_path: string
          subido_at?: string
          subido_por: string
          titulo: string
          vence_el?: string | null
        }
        Update: {
          bytes?: number
          entidad?: string
          fecha_documento?: string
          id?: string
          mime?: string
          nombre_archivo?: string
          nota?: string | null
          numero?: string | null
          reemplaza_a?: string | null
          retirado_at?: string | null
          retirado_motivo?: string | null
          retirado_por?: string | null
          sede_id?: string | null
          storage_path?: string
          subido_at?: string
          subido_por?: string
          titulo?: string
          vence_el?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "archivo_empresa_reemplaza_a_fkey"
            columns: ["reemplaza_a"]
            isOneToOne: false
            referencedRelation: "archivo_empresa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "archivo_empresa_retirado_por_fkey"
            columns: ["retirado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "archivo_empresa_retirado_por_fkey"
            columns: ["retirado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "archivo_empresa_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "archivo_empresa_subido_por_fkey"
            columns: ["subido_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "archivo_empresa_subido_por_fkey"
            columns: ["subido_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      areas: {
        Row: {
          activa: boolean
          codigo: string
          created_at: string
          nombre: string
          operativa: boolean
          orden: number
        }
        Insert: {
          activa?: boolean
          codigo: string
          created_at?: string
          nombre: string
          operativa?: boolean
          orden?: number
        }
        Update: {
          activa?: boolean
          codigo?: string
          created_at?: string
          nombre?: string
          operativa?: boolean
          orden?: number
        }
        Relationships: []
      }
      asignaciones_educacion: {
        Row: {
          anulada_at: string | null
          anulada_motivo: string | null
          anulada_por: string | null
          beneficiario: string
          beneficiario_nombre: string | null
          cobertura_pct: number
          comprobante_url: string | null
          costo_declarado: number
          created_at: string
          familia_id: string
          frecuencia_pago: string | null
          id: string
          institucion: string
          monto: number
          nota: string | null
          persona_id: string
          proxima_fecha_pago: string | null
          registrado_por: string | null
          vigente_desde: string
          vigente_hasta: string
        }
        Insert: {
          anulada_at?: string | null
          anulada_motivo?: string | null
          anulada_por?: string | null
          beneficiario?: string
          beneficiario_nombre?: string | null
          cobertura_pct?: number
          comprobante_url?: string | null
          costo_declarado: number
          created_at?: string
          familia_id: string
          frecuencia_pago?: string | null
          id?: string
          institucion: string
          monto: number
          nota?: string | null
          persona_id: string
          proxima_fecha_pago?: string | null
          registrado_por?: string | null
          vigente_desde: string
          vigente_hasta: string
        }
        Update: {
          anulada_at?: string | null
          anulada_motivo?: string | null
          anulada_por?: string | null
          beneficiario?: string
          beneficiario_nombre?: string | null
          cobertura_pct?: number
          comprobante_url?: string | null
          costo_declarado?: number
          created_at?: string
          familia_id?: string
          frecuencia_pago?: string | null
          id?: string
          institucion?: string
          monto?: number
          nota?: string | null
          persona_id?: string
          proxima_fecha_pago?: string | null
          registrado_por?: string | null
          vigente_desde?: string
          vigente_hasta?: string
        }
        Relationships: [
          {
            foreignKeyName: "asignaciones_educacion_anulada_por_fkey"
            columns: ["anulada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asignaciones_educacion_anulada_por_fkey"
            columns: ["anulada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asignaciones_educacion_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asignaciones_educacion_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asignaciones_educacion_registrado_por_fkey"
            columns: ["registrado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asignaciones_educacion_registrado_por_fkey"
            columns: ["registrado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      asignaciones_regimen_pension: {
        Row: {
          asignado_por: string | null
          created_at: string
          id: string
          nota: string | null
          persona_id: string
          regimen: string
          vigente_desde: string
          vigente_hasta: string | null
        }
        Insert: {
          asignado_por?: string | null
          created_at?: string
          id?: string
          nota?: string | null
          persona_id: string
          regimen: string
          vigente_desde: string
          vigente_hasta?: string | null
        }
        Update: {
          asignado_por?: string | null
          created_at?: string
          id?: string
          nota?: string | null
          persona_id?: string
          regimen?: string
          vigente_desde?: string
          vigente_hasta?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "asignaciones_regimen_pension_asignado_por_fkey"
            columns: ["asignado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asignaciones_regimen_pension_asignado_por_fkey"
            columns: ["asignado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asignaciones_regimen_pension_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asignaciones_regimen_pension_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      asignaciones_salario: {
        Row: {
          asignado_por: string | null
          base_provision: number | null
          created_at: string
          id: string
          nota: string | null
          persona_id: string
          rango: string
          salario_mensual_soles: number
          vigente_desde: string
          vigente_hasta: string | null
        }
        Insert: {
          asignado_por?: string | null
          base_provision?: number | null
          created_at?: string
          id?: string
          nota?: string | null
          persona_id: string
          rango: string
          salario_mensual_soles: number
          vigente_desde: string
          vigente_hasta?: string | null
        }
        Update: {
          asignado_por?: string | null
          base_provision?: number | null
          created_at?: string
          id?: string
          nota?: string | null
          persona_id?: string
          rango?: string
          salario_mensual_soles?: number
          vigente_desde?: string
          vigente_hasta?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "asignaciones_salario_asignado_por_fkey"
            columns: ["asignado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asignaciones_salario_asignado_por_fkey"
            columns: ["asignado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asignaciones_salario_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asignaciones_salario_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      ausencias: {
        Row: {
          anulada_at: string | null
          anulada_motivo: string | null
          anulada_por: string | null
          aprobada_at: string | null
          aprobada_por: string | null
          doc_colegiatura: string | null
          doc_fecha: string | null
          doc_profesional: string | null
          doc_storage_path: string | null
          fecha_fin: string
          fecha_inicio: string
          id: string
          motivo: string | null
          persona_id: string
          registrada_at: string
          registrada_por: string
          registrada_tarde: boolean
          subsidio_diario: number | null
          tipo: string
        }
        Insert: {
          anulada_at?: string | null
          anulada_motivo?: string | null
          anulada_por?: string | null
          aprobada_at?: string | null
          aprobada_por?: string | null
          doc_colegiatura?: string | null
          doc_fecha?: string | null
          doc_profesional?: string | null
          doc_storage_path?: string | null
          fecha_fin: string
          fecha_inicio: string
          id?: string
          motivo?: string | null
          persona_id: string
          registrada_at?: string
          registrada_por: string
          registrada_tarde?: boolean
          subsidio_diario?: number | null
          tipo: string
        }
        Update: {
          anulada_at?: string | null
          anulada_motivo?: string | null
          anulada_por?: string | null
          aprobada_at?: string | null
          aprobada_por?: string | null
          doc_colegiatura?: string | null
          doc_fecha?: string | null
          doc_profesional?: string | null
          doc_storage_path?: string | null
          fecha_fin?: string
          fecha_inicio?: string
          id?: string
          motivo?: string | null
          persona_id?: string
          registrada_at?: string
          registrada_por?: string
          registrada_tarde?: boolean
          subsidio_diario?: number | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "ausencias_anulada_por_fkey"
            columns: ["anulada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ausencias_anulada_por_fkey"
            columns: ["anulada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ausencias_aprobada_por_fkey"
            columns: ["aprobada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ausencias_aprobada_por_fkey"
            columns: ["aprobada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ausencias_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ausencias_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ausencias_registrada_por_fkey"
            columns: ["registrada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ausencias_registrada_por_fkey"
            columns: ["registrada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ausencias_tipo_fkey"
            columns: ["tipo"]
            isOneToOne: false
            referencedRelation: "tipos_ausencia"
            referencedColumns: ["codigo"]
          },
        ]
      }
      bandeja_vistos: {
        Row: {
          item_id: string
          persona_id: string
          tipo_item: string
          visto_at: string
        }
        Insert: {
          item_id: string
          persona_id: string
          tipo_item: string
          visto_at?: string
        }
        Update: {
          item_id?: string
          persona_id?: string
          tipo_item?: string
          visto_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bandeja_vistos_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bandeja_vistos_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      boletas: {
        Row: {
          anulada_at: string | null
          anulada_motivo: string | null
          anulada_por: string | null
          creada_at: string
          creada_por: string
          estado: string
          estado_previo: string | null
          id: string
          periodo_id: string
          persona_id: string
          publicada_at: string | null
          publicada_por: string | null
        }
        Insert: {
          anulada_at?: string | null
          anulada_motivo?: string | null
          anulada_por?: string | null
          creada_at?: string
          creada_por: string
          estado?: string
          estado_previo?: string | null
          id?: string
          periodo_id: string
          persona_id: string
          publicada_at?: string | null
          publicada_por?: string | null
        }
        Update: {
          anulada_at?: string | null
          anulada_motivo?: string | null
          anulada_por?: string | null
          creada_at?: string
          creada_por?: string
          estado?: string
          estado_previo?: string | null
          id?: string
          periodo_id?: string
          persona_id?: string
          publicada_at?: string | null
          publicada_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "boletas_anulada_por_fkey"
            columns: ["anulada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boletas_anulada_por_fkey"
            columns: ["anulada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boletas_creada_por_fkey"
            columns: ["creada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boletas_creada_por_fkey"
            columns: ["creada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boletas_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "periodos_planilla"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boletas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boletas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boletas_publicada_por_fkey"
            columns: ["publicada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boletas_publicada_por_fkey"
            columns: ["publicada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      boletas_acuses: {
        Row: {
          firma: string | null
          recibida_at: string | null
          version_id: string
          vista_at: string | null
        }
        Insert: {
          firma?: string | null
          recibida_at?: string | null
          version_id: string
          vista_at?: string | null
        }
        Update: {
          firma?: string | null
          recibida_at?: string | null
          version_id?: string
          vista_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "boletas_acuses_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: true
            referencedRelation: "boletas_versiones"
            referencedColumns: ["id"]
          },
        ]
      }
      boletas_anulaciones: {
        Row: {
          anulada_at: string
          anulada_por: string
          boleta_id: string
          estado_previo: string | null
          id: string
          motivo: string
          restablecida_at: string | null
          restablecida_por: string | null
        }
        Insert: {
          anulada_at?: string
          anulada_por: string
          boleta_id: string
          estado_previo?: string | null
          id?: string
          motivo: string
          restablecida_at?: string | null
          restablecida_por?: string | null
        }
        Update: {
          anulada_at?: string
          anulada_por?: string
          boleta_id?: string
          estado_previo?: string | null
          id?: string
          motivo?: string
          restablecida_at?: string | null
          restablecida_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "boletas_anulaciones_anulada_por_fkey"
            columns: ["anulada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boletas_anulaciones_anulada_por_fkey"
            columns: ["anulada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boletas_anulaciones_boleta_id_fkey"
            columns: ["boleta_id"]
            isOneToOne: false
            referencedRelation: "boletas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boletas_anulaciones_restablecida_por_fkey"
            columns: ["restablecida_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boletas_anulaciones_restablecida_por_fkey"
            columns: ["restablecida_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      boletas_partes: {
        Row: {
          bytes: number
          id: string
          mime: string
          orden: number
          storage_path: string
          tipo: string
          version_id: string
        }
        Insert: {
          bytes: number
          id?: string
          mime: string
          orden: number
          storage_path: string
          tipo: string
          version_id: string
        }
        Update: {
          bytes?: number
          id?: string
          mime?: string
          orden?: number
          storage_path?: string
          tipo?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "boletas_partes_version_id_tipo_fkey"
            columns: ["version_id", "tipo"]
            isOneToOne: false
            referencedRelation: "boletas_versiones"
            referencedColumns: ["id", "tipo"]
          },
        ]
      }
      boletas_versiones: {
        Row: {
          avisar: boolean
          boleta_id: string
          creada_at: string
          creada_por: string
          id: string
          n: number
          nota: string | null
          tipo: string
        }
        Insert: {
          avisar?: boolean
          boleta_id: string
          creada_at?: string
          creada_por: string
          id?: string
          n: number
          nota?: string | null
          tipo: string
        }
        Update: {
          avisar?: boolean
          boleta_id?: string
          creada_at?: string
          creada_por?: string
          id?: string
          n?: number
          nota?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "boletas_versiones_boleta_id_fkey"
            columns: ["boleta_id"]
            isOneToOne: false
            referencedRelation: "boletas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boletas_versiones_creada_por_fkey"
            columns: ["creada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boletas_versiones_creada_por_fkey"
            columns: ["creada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      bonos_umbral_permitido: {
        Row: {
          autorizado_por: string | null
          created_at: string
          id: string
          motivo: string
          persona_id: string
          usado_at: string | null
        }
        Insert: {
          autorizado_por?: string | null
          created_at?: string
          id?: string
          motivo: string
          persona_id: string
          usado_at?: string | null
        }
        Update: {
          autorizado_por?: string | null
          created_at?: string
          id?: string
          motivo?: string
          persona_id?: string
          usado_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bonos_umbral_permitido_autorizado_por_fkey"
            columns: ["autorizado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bonos_umbral_permitido_autorizado_por_fkey"
            columns: ["autorizado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bonos_umbral_permitido_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bonos_umbral_permitido_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      cargos_recomunicados: {
        Row: {
          antes_comunicados_at: string
          antes_vence_at: string
          expediente_id: string
          motivo: string
          recomunicado_at: string
        }
        Insert: {
          antes_comunicados_at: string
          antes_vence_at: string
          expediente_id: string
          motivo: string
          recomunicado_at?: string
        }
        Update: {
          antes_comunicados_at?: string
          antes_vence_at?: string
          expediente_id?: string
          motivo?: string
          recomunicado_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cargos_recomunicados_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: true
            referencedRelation: "expediente_disciplinario"
            referencedColumns: ["id"]
          },
        ]
      }
      catalogo_campos_perfil: {
        Row: {
          campo: string
          columnas: string[]
          documento_sugerido: string | null
          etiqueta: string
          requiere_documento: boolean
          solo_do: boolean
        }
        Insert: {
          campo: string
          columnas: string[]
          documento_sugerido?: string | null
          etiqueta: string
          requiere_documento?: boolean
          solo_do?: boolean
        }
        Update: {
          campo?: string
          columnas?: string[]
          documento_sugerido?: string | null
          etiqueta?: string
          requiere_documento?: boolean
          solo_do?: boolean
        }
        Relationships: []
      }
      categorias_laborales: {
        Row: {
          actualizado_at: string
          actualizado_por: string | null
          criterio: string | null
          funciones: string | null
          orden: number
          proposito: string | null
          rango: string
          requisitos: string | null
          salario_declarado: number | null
        }
        Insert: {
          actualizado_at?: string
          actualizado_por?: string | null
          criterio?: string | null
          funciones?: string | null
          orden: number
          proposito?: string | null
          rango: string
          requisitos?: string | null
          salario_declarado?: number | null
        }
        Update: {
          actualizado_at?: string
          actualizado_por?: string | null
          criterio?: string | null
          funciones?: string | null
          orden?: number
          proposito?: string | null
          rango?: string
          requisitos?: string | null
          salario_declarado?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "categorias_laborales_actualizado_por_fkey"
            columns: ["actualizado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "categorias_laborales_actualizado_por_fkey"
            columns: ["actualizado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      causas_objetivas_sede: {
        Row: {
          confirmada_at: string
          confirmada_por: string
          sede_id: string
          texto: string
        }
        Insert: {
          confirmada_at?: string
          confirmada_por: string
          sede_id: string
          texto: string
        }
        Update: {
          confirmada_at?: string
          confirmada_por?: string
          sede_id?: string
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "causas_objetivas_sede_confirmada_por_fkey"
            columns: ["confirmada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "causas_objetivas_sede_confirmada_por_fkey"
            columns: ["confirmada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "causas_objetivas_sede_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: true
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      configuracion: {
        Row: {
          clave: string
          descripcion: string | null
          valor: Json
        }
        Insert: {
          clave: string
          descripcion?: string | null
          valor: Json
        }
        Update: {
          clave?: string
          descripcion?: string | null
          valor?: Json
        }
        Relationships: []
      }
      confirmaciones_firma_contrato: {
        Row: {
          confirmada_at: string
          contrato_id: string
          id: string
          imagen: string
          persona_id: string
        }
        Insert: {
          confirmada_at?: string
          contrato_id: string
          id?: string
          imagen: string
          persona_id: string
        }
        Update: {
          confirmada_at?: string
          contrato_id?: string
          id?: string
          imagen?: string
          persona_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "confirmaciones_firma_contrato_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos_generados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "confirmaciones_firma_contrato_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "confirmaciones_firma_contrato_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      consentimientos_datos_personales: {
        Row: {
          aceptado_at: string
          finalidad: string
          id: string
          persona_id: string
          texto: string
        }
        Insert: {
          aceptado_at?: string
          finalidad: string
          id?: string
          persona_id: string
          texto: string
        }
        Update: {
          aceptado_at?: string
          finalidad?: string
          id?: string
          persona_id?: string
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "consentimientos_datos_personales_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consentimientos_datos_personales_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      contrato_revisiones_pedidas: {
        Row: {
          atendida_at: string | null
          atendida_por: string | null
          id: string
          motivo: string
          pedida_at: string
          persona_id: string
          respuesta: string | null
        }
        Insert: {
          atendida_at?: string | null
          atendida_por?: string | null
          id?: string
          motivo: string
          pedida_at?: string
          persona_id: string
          respuesta?: string | null
        }
        Update: {
          atendida_at?: string | null
          atendida_por?: string | null
          id?: string
          motivo?: string
          pedida_at?: string
          persona_id?: string
          respuesta?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contrato_revisiones_pedidas_atendida_por_fkey"
            columns: ["atendida_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contrato_revisiones_pedidas_atendida_por_fkey"
            columns: ["atendida_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contrato_revisiones_pedidas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contrato_revisiones_pedidas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      contratos_generados: {
        Row: {
          anulado_at: string | null
          anulado_motivo: string | null
          anulado_por: string | null
          cargo: string
          comunicado_mtpe_at: string | null
          copia_entregada_at: string | null
          datos_formulario: Json | null
          documento_html: string
          editado_at: string | null
          editado_por: string | null
          fecha_fin: string | null
          fecha_firma: string | null
          fecha_inicio: string
          firma_empresa: string | null
          firma_persona: string | null
          firma_persona_confirmada_at: string | null
          firmante_empresa_cargo: string | null
          firmante_empresa_id: string | null
          generado_at: string
          generado_por: string
          horas_semanales: number | null
          id: string
          liberado_at: string | null
          liberado_por: string | null
          persona_id: string
          registrado_por: string | null
          remuneracion_mensual: number
          sede_id: string
          storage_path: string | null
          tipo: string
        }
        Insert: {
          anulado_at?: string | null
          anulado_motivo?: string | null
          anulado_por?: string | null
          cargo: string
          comunicado_mtpe_at?: string | null
          copia_entregada_at?: string | null
          datos_formulario?: Json | null
          documento_html: string
          editado_at?: string | null
          editado_por?: string | null
          fecha_fin?: string | null
          fecha_firma?: string | null
          fecha_inicio: string
          firma_empresa?: string | null
          firma_persona?: string | null
          firma_persona_confirmada_at?: string | null
          firmante_empresa_cargo?: string | null
          firmante_empresa_id?: string | null
          generado_at?: string
          generado_por: string
          horas_semanales?: number | null
          id?: string
          liberado_at?: string | null
          liberado_por?: string | null
          persona_id: string
          registrado_por?: string | null
          remuneracion_mensual: number
          sede_id: string
          storage_path?: string | null
          tipo: string
        }
        Update: {
          anulado_at?: string | null
          anulado_motivo?: string | null
          anulado_por?: string | null
          cargo?: string
          comunicado_mtpe_at?: string | null
          copia_entregada_at?: string | null
          datos_formulario?: Json | null
          documento_html?: string
          editado_at?: string | null
          editado_por?: string | null
          fecha_fin?: string | null
          fecha_firma?: string | null
          fecha_inicio?: string
          firma_empresa?: string | null
          firma_persona?: string | null
          firma_persona_confirmada_at?: string | null
          firmante_empresa_cargo?: string | null
          firmante_empresa_id?: string | null
          generado_at?: string
          generado_por?: string
          horas_semanales?: number | null
          id?: string
          liberado_at?: string | null
          liberado_por?: string | null
          persona_id?: string
          registrado_por?: string | null
          remuneracion_mensual?: number
          sede_id?: string
          storage_path?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "contratos_generados_anulado_por_fkey"
            columns: ["anulado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_generados_anulado_por_fkey"
            columns: ["anulado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_generados_editado_por_fkey"
            columns: ["editado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_generados_editado_por_fkey"
            columns: ["editado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_generados_firmante_empresa_id_fkey"
            columns: ["firmante_empresa_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_generados_firmante_empresa_id_fkey"
            columns: ["firmante_empresa_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_generados_generado_por_fkey"
            columns: ["generado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_generados_generado_por_fkey"
            columns: ["generado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_generados_liberado_por_fkey"
            columns: ["liberado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_generados_liberado_por_fkey"
            columns: ["liberado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_generados_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_generados_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_generados_registrado_por_fkey"
            columns: ["registrado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_generados_registrado_por_fkey"
            columns: ["registrado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_generados_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      correcciones_auditoria: {
        Row: {
          campo_modificado: string
          corregido_at: string
          corregido_por: string
          id: string
          marcaje_id: string | null
          motivo: string
          persona_id: string
          valor_anterior: string | null
          valor_nuevo: string | null
        }
        Insert: {
          campo_modificado: string
          corregido_at?: string
          corregido_por: string
          id?: string
          marcaje_id?: string | null
          motivo: string
          persona_id: string
          valor_anterior?: string | null
          valor_nuevo?: string | null
        }
        Update: {
          campo_modificado?: string
          corregido_at?: string
          corregido_por?: string
          id?: string
          marcaje_id?: string | null
          motivo?: string
          persona_id?: string
          valor_anterior?: string | null
          valor_nuevo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "correcciones_auditoria_corregido_por_fkey"
            columns: ["corregido_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "correcciones_auditoria_corregido_por_fkey"
            columns: ["corregido_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "correcciones_auditoria_marcaje_id_fkey"
            columns: ["marcaje_id"]
            isOneToOne: false
            referencedRelation: "marcajes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "correcciones_auditoria_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "correcciones_auditoria_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      datos_personales: {
        Row: {
          actualizado_at: string
          actualizado_por: string | null
          celular: string | null
          cuspp: string | null
          direccion: string | null
          discapacidad: boolean | null
          discapacidad_conadis: string | null
          emergencia_nombre: string | null
          emergencia_telefono: string | null
          emergencia_vinculo: string | null
          entidad_bancaria: string | null
          estado_civil: string | null
          fecha_nacimiento: string | null
          foto_dni_anverso_ruta: string | null
          foto_dni_reverso_ruta: string | null
          foto_dni_url: string | null
          foto_personal_url: string | null
          foto_profesional_url: string | null
          genero: string | null
          grado_instruccion: string | null
          hijos_menores: boolean | null
          nombre_dni: string | null
          numero_cuenta: string | null
          persona_id: string
        }
        Insert: {
          actualizado_at?: string
          actualizado_por?: string | null
          celular?: string | null
          cuspp?: string | null
          direccion?: string | null
          discapacidad?: boolean | null
          discapacidad_conadis?: string | null
          emergencia_nombre?: string | null
          emergencia_telefono?: string | null
          emergencia_vinculo?: string | null
          entidad_bancaria?: string | null
          estado_civil?: string | null
          fecha_nacimiento?: string | null
          foto_dni_anverso_ruta?: string | null
          foto_dni_reverso_ruta?: string | null
          foto_dni_url?: string | null
          foto_personal_url?: string | null
          foto_profesional_url?: string | null
          genero?: string | null
          grado_instruccion?: string | null
          hijos_menores?: boolean | null
          nombre_dni?: string | null
          numero_cuenta?: string | null
          persona_id: string
        }
        Update: {
          actualizado_at?: string
          actualizado_por?: string | null
          celular?: string | null
          cuspp?: string | null
          direccion?: string | null
          discapacidad?: boolean | null
          discapacidad_conadis?: string | null
          emergencia_nombre?: string | null
          emergencia_telefono?: string | null
          emergencia_vinculo?: string | null
          entidad_bancaria?: string | null
          estado_civil?: string | null
          fecha_nacimiento?: string | null
          foto_dni_anverso_ruta?: string | null
          foto_dni_reverso_ruta?: string | null
          foto_dni_url?: string | null
          foto_personal_url?: string | null
          foto_profesional_url?: string | null
          genero?: string | null
          grado_instruccion?: string | null
          hijos_menores?: boolean | null
          nombre_dni?: string | null
          numero_cuenta?: string | null
          persona_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "datos_personales_actualizado_por_fkey"
            columns: ["actualizado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "datos_personales_actualizado_por_fkey"
            columns: ["actualizado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "datos_personales_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: true
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "datos_personales_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: true
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      derechohabientes: {
        Row: {
          apellidos: string
          created_at: string
          documento: string | null
          essalud: boolean
          fecha_nacimiento: string | null
          id: string
          nombres: string
          nota: string | null
          persona_id: string
          registrado_por: string | null
          vida_ley: boolean
          vigente_hasta: string | null
          vinculo: string
        }
        Insert: {
          apellidos: string
          created_at?: string
          documento?: string | null
          essalud?: boolean
          fecha_nacimiento?: string | null
          id?: string
          nombres: string
          nota?: string | null
          persona_id: string
          registrado_por?: string | null
          vida_ley?: boolean
          vigente_hasta?: string | null
          vinculo: string
        }
        Update: {
          apellidos?: string
          created_at?: string
          documento?: string | null
          essalud?: boolean
          fecha_nacimiento?: string | null
          id?: string
          nombres?: string
          nota?: string | null
          persona_id?: string
          registrado_por?: string | null
          vida_ley?: boolean
          vigente_hasta?: string | null
          vinculo?: string
        }
        Relationships: [
          {
            foreignKeyName: "derechohabientes_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "derechohabientes_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "derechohabientes_registrado_por_fkey"
            columns: ["registrado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "derechohabientes_registrado_por_fkey"
            columns: ["registrado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      descargos_presentados: {
        Row: {
          expediente_id: string
          id: string
          presentado_at: string
          texto: string
        }
        Insert: {
          expediente_id: string
          id?: string
          presentado_at?: string
          texto: string
        }
        Update: {
          expediente_id?: string
          id?: string
          presentado_at?: string
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "descargos_presentados_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expediente_disciplinario"
            referencedColumns: ["id"]
          },
        ]
      }
      desembolsos_beneficios: {
        Row: {
          anio: number
          created_at: string
          fecha_pago: string
          id: string
          monto: number
          nota: string | null
          origen: string
          persona_id: string
          registrado_por: string | null
          ventana: string
        }
        Insert: {
          anio: number
          created_at?: string
          fecha_pago: string
          id?: string
          monto: number
          nota?: string | null
          origen: string
          persona_id: string
          registrado_por?: string | null
          ventana: string
        }
        Update: {
          anio?: number
          created_at?: string
          fecha_pago?: string
          id?: string
          monto?: number
          nota?: string | null
          origen?: string
          persona_id?: string
          registrado_por?: string | null
          ventana?: string
        }
        Relationships: [
          {
            foreignKeyName: "desembolsos_beneficios_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desembolsos_beneficios_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desembolsos_beneficios_registrado_por_fkey"
            columns: ["registrado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desembolsos_beneficios_registrado_por_fkey"
            columns: ["registrado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      documentos_acuses: {
        Row: {
          acusado_at: string
          documento_id: string
          nombre_declarado: string | null
          nota: string | null
          persona_id: string
          registrado_por: string | null
          storage_path: string | null
          via: string
        }
        Insert: {
          acusado_at?: string
          documento_id: string
          nombre_declarado?: string | null
          nota?: string | null
          persona_id: string
          registrado_por?: string | null
          storage_path?: string | null
          via: string
        }
        Update: {
          acusado_at?: string
          documento_id?: string
          nombre_declarado?: string | null
          nota?: string | null
          persona_id?: string
          registrado_por?: string | null
          storage_path?: string | null
          via?: string
        }
        Relationships: [
          {
            foreignKeyName: "documentos_acuses_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "documentos_institucionales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_acuses_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_acuses_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_acuses_registrado_por_fkey"
            columns: ["registrado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_acuses_registrado_por_fkey"
            columns: ["registrado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      documentos_firmados: {
        Row: {
          alcance: string
          anio: number | null
          anulado_at: string | null
          anulado_motivo: string | null
          anulado_por: string | null
          created_at: string
          documento_html: string | null
          entrega_confirmada_at: string | null
          entrega_confirmada_el: string | null
          entrega_confirmada_por: string | null
          es_negativa: boolean
          fecha_firma: string
          firma_empresa: string | null
          firma_persona: string | null
          firma_persona_confirmada_at: string | null
          firma_persona_ip: string | null
          firma_persona_user_agent: string | null
          firmante_empresa_cargo: string | null
          firmante_empresa_id: string | null
          id: string
          monto_declarado: number | null
          movimiento_id: string | null
          nota: string | null
          persona_id: string | null
          registrado_por: string
          ruta_costo_pasaje: number | null
          ruta_costo_taxi: number | null
          ruta_declarada: string | null
          ruta_distrito: string | null
          ruta_frecuencia_taxi: number | null
          ruta_gasto_diario: number | null
          ruta_medios_ida: number | null
          ruta_medios_vuelta: number | null
          ruta_provincia: string | null
          storage_path: string | null
          tipo: string
        }
        Insert: {
          alcance: string
          anio?: number | null
          anulado_at?: string | null
          anulado_motivo?: string | null
          anulado_por?: string | null
          created_at?: string
          documento_html?: string | null
          entrega_confirmada_at?: string | null
          entrega_confirmada_el?: string | null
          entrega_confirmada_por?: string | null
          es_negativa?: boolean
          fecha_firma: string
          firma_empresa?: string | null
          firma_persona?: string | null
          firma_persona_confirmada_at?: string | null
          firma_persona_ip?: string | null
          firma_persona_user_agent?: string | null
          firmante_empresa_cargo?: string | null
          firmante_empresa_id?: string | null
          id?: string
          monto_declarado?: number | null
          movimiento_id?: string | null
          nota?: string | null
          persona_id?: string | null
          registrado_por: string
          ruta_costo_pasaje?: number | null
          ruta_costo_taxi?: number | null
          ruta_declarada?: string | null
          ruta_distrito?: string | null
          ruta_frecuencia_taxi?: number | null
          ruta_gasto_diario?: number | null
          ruta_medios_ida?: number | null
          ruta_medios_vuelta?: number | null
          ruta_provincia?: string | null
          storage_path?: string | null
          tipo: string
        }
        Update: {
          alcance?: string
          anio?: number | null
          anulado_at?: string | null
          anulado_motivo?: string | null
          anulado_por?: string | null
          created_at?: string
          documento_html?: string | null
          entrega_confirmada_at?: string | null
          entrega_confirmada_el?: string | null
          entrega_confirmada_por?: string | null
          es_negativa?: boolean
          fecha_firma?: string
          firma_empresa?: string | null
          firma_persona?: string | null
          firma_persona_confirmada_at?: string | null
          firma_persona_ip?: string | null
          firma_persona_user_agent?: string | null
          firmante_empresa_cargo?: string | null
          firmante_empresa_id?: string | null
          id?: string
          monto_declarado?: number | null
          movimiento_id?: string | null
          nota?: string | null
          persona_id?: string | null
          registrado_por?: string
          ruta_costo_pasaje?: number | null
          ruta_costo_taxi?: number | null
          ruta_declarada?: string | null
          ruta_distrito?: string | null
          ruta_frecuencia_taxi?: number | null
          ruta_gasto_diario?: number | null
          ruta_medios_ida?: number | null
          ruta_medios_vuelta?: number | null
          ruta_provincia?: string | null
          storage_path?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "documentos_firmados_anulado_por_fkey"
            columns: ["anulado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_firmados_anulado_por_fkey"
            columns: ["anulado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_firmados_entrega_confirmada_por_fkey"
            columns: ["entrega_confirmada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_firmados_entrega_confirmada_por_fkey"
            columns: ["entrega_confirmada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_firmados_firmante_empresa_id_fkey"
            columns: ["firmante_empresa_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_firmados_firmante_empresa_id_fkey"
            columns: ["firmante_empresa_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_firmados_movimiento_id_fkey"
            columns: ["movimiento_id"]
            isOneToOne: false
            referencedRelation: "movimientos_planilla"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_firmados_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_firmados_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_firmados_registrado_por_fkey"
            columns: ["registrado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_firmados_registrado_por_fkey"
            columns: ["registrado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      documentos_institucionales: {
        Row: {
          documento: string
          etiqueta_version: string | null
          id: string
          notas: string | null
          publicado_at: string
          publicado_por: string | null
          tipo: string
          titulo: string
          version: number
          vigente_desde: string
        }
        Insert: {
          documento: string
          etiqueta_version?: string | null
          id?: string
          notas?: string | null
          publicado_at?: string
          publicado_por?: string | null
          tipo: string
          titulo: string
          version: number
          vigente_desde: string
        }
        Update: {
          documento?: string
          etiqueta_version?: string | null
          id?: string
          notas?: string | null
          publicado_at?: string
          publicado_por?: string | null
          tipo?: string
          titulo?: string
          version?: number
          vigente_desde?: string
        }
        Relationships: [
          {
            foreignKeyName: "documentos_institucionales_publicado_por_fkey"
            columns: ["publicado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_institucionales_publicado_por_fkey"
            columns: ["publicado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_institucionales_tipo_fkey"
            columns: ["tipo"]
            isOneToOne: false
            referencedRelation: "documentos_tipos"
            referencedColumns: ["codigo"]
          },
        ]
      }
      documentos_tipos: {
        Row: {
          activo: boolean
          codigo: string
          nombre: string
          orden: number
          requiere_acuse: boolean
        }
        Insert: {
          activo?: boolean
          codigo: string
          nombre: string
          orden?: number
          requiere_acuse?: boolean
        }
        Update: {
          activo?: boolean
          codigo?: string
          nombre?: string
          orden?: number
          requiere_acuse?: boolean
        }
        Relationships: []
      }
      educacion_avisos_fin: {
        Row: {
          asignacion_id: string
          atendido_at: string | null
          atendido_por: string | null
          creado_at: string
          creado_por: string
          id: string
          motivo: string
          respuesta: string | null
          ultimo_pago: string | null
        }
        Insert: {
          asignacion_id: string
          atendido_at?: string | null
          atendido_por?: string | null
          creado_at?: string
          creado_por: string
          id?: string
          motivo: string
          respuesta?: string | null
          ultimo_pago?: string | null
        }
        Update: {
          asignacion_id?: string
          atendido_at?: string | null
          atendido_por?: string | null
          creado_at?: string
          creado_por?: string
          id?: string
          motivo?: string
          respuesta?: string | null
          ultimo_pago?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "educacion_avisos_fin_asignacion_id_fkey"
            columns: ["asignacion_id"]
            isOneToOne: false
            referencedRelation: "asignaciones_educacion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "educacion_avisos_fin_atendido_por_fkey"
            columns: ["atendido_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "educacion_avisos_fin_atendido_por_fkey"
            columns: ["atendido_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "educacion_avisos_fin_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "educacion_avisos_fin_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      educacion_comprobantes: {
        Row: {
          asignacion_id: string
          created_at: string
          id: string
          mes_cubierto: string
          nota: string | null
          storage_path: string
          subido_por: string | null
        }
        Insert: {
          asignacion_id: string
          created_at?: string
          id?: string
          mes_cubierto: string
          nota?: string | null
          storage_path: string
          subido_por?: string | null
        }
        Update: {
          asignacion_id?: string
          created_at?: string
          id?: string
          mes_cubierto?: string
          nota?: string | null
          storage_path?: string
          subido_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "educacion_comprobantes_asignacion_id_fkey"
            columns: ["asignacion_id"]
            isOneToOne: false
            referencedRelation: "asignaciones_educacion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "educacion_comprobantes_subido_por_fkey"
            columns: ["subido_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "educacion_comprobantes_subido_por_fkey"
            columns: ["subido_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      educacion_entrega_archivos: {
        Row: {
          bytes: number | null
          created_at: string
          entrega_id: string
          id: string
          nombre: string
          orden: number
          storage_path: string
          tipo_mime: string | null
        }
        Insert: {
          bytes?: number | null
          created_at?: string
          entrega_id: string
          id?: string
          nombre: string
          orden: number
          storage_path: string
          tipo_mime?: string | null
        }
        Update: {
          bytes?: number | null
          created_at?: string
          entrega_id?: string
          id?: string
          nombre?: string
          orden?: number
          storage_path?: string
          tipo_mime?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "educacion_entrega_archivos_entrega_id_fkey"
            columns: ["entrega_id"]
            isOneToOne: false
            referencedRelation: "educacion_entregas"
            referencedColumns: ["id"]
          },
        ]
      }
      educacion_entrega_meses: {
        Row: {
          entrega_id: string
          mes: string
          monto: number
          motivo: string | null
          origen: string
        }
        Insert: {
          entrega_id: string
          mes: string
          monto: number
          motivo?: string | null
          origen: string
        }
        Update: {
          entrega_id?: string
          mes?: string
          monto?: number
          motivo?: string | null
          origen?: string
        }
        Relationships: [
          {
            foreignKeyName: "educacion_entrega_meses_entrega_id_fkey"
            columns: ["entrega_id"]
            isOneToOne: false
            referencedRelation: "educacion_entregas"
            referencedColumns: ["id"]
          },
        ]
      }
      educacion_entregas: {
        Row: {
          aprobacion_revertida_at: string | null
          aprobacion_revertida_por: string | null
          aprobada_at: string | null
          aprobada_por: string | null
          asignacion_id: string
          cubre_desde: string | null
          cubre_hasta: string | null
          enviada_at: string
          enviada_por: string | null
          estado: string
          fecha_pago: string
          id: string
          motivo_categoria: string | null
          motivo_comentario: string | null
          nota: string | null
          origen: string
          proxima_fecha_pago: string | null
          reemplaza_a: string | null
          retirada_at: string | null
          revisada_at: string | null
          revisada_por: string | null
          tipo: string
        }
        Insert: {
          aprobacion_revertida_at?: string | null
          aprobacion_revertida_por?: string | null
          aprobada_at?: string | null
          aprobada_por?: string | null
          asignacion_id: string
          cubre_desde?: string | null
          cubre_hasta?: string | null
          enviada_at?: string
          enviada_por?: string | null
          estado?: string
          fecha_pago: string
          id?: string
          motivo_categoria?: string | null
          motivo_comentario?: string | null
          nota?: string | null
          origen?: string
          proxima_fecha_pago?: string | null
          reemplaza_a?: string | null
          retirada_at?: string | null
          revisada_at?: string | null
          revisada_por?: string | null
          tipo: string
        }
        Update: {
          aprobacion_revertida_at?: string | null
          aprobacion_revertida_por?: string | null
          aprobada_at?: string | null
          aprobada_por?: string | null
          asignacion_id?: string
          cubre_desde?: string | null
          cubre_hasta?: string | null
          enviada_at?: string
          enviada_por?: string | null
          estado?: string
          fecha_pago?: string
          id?: string
          motivo_categoria?: string | null
          motivo_comentario?: string | null
          nota?: string | null
          origen?: string
          proxima_fecha_pago?: string | null
          reemplaza_a?: string | null
          retirada_at?: string | null
          revisada_at?: string | null
          revisada_por?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "educacion_entregas_aprobacion_revertida_por_fkey"
            columns: ["aprobacion_revertida_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "educacion_entregas_aprobacion_revertida_por_fkey"
            columns: ["aprobacion_revertida_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "educacion_entregas_aprobada_por_fkey"
            columns: ["aprobada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "educacion_entregas_aprobada_por_fkey"
            columns: ["aprobada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "educacion_entregas_asignacion_id_fkey"
            columns: ["asignacion_id"]
            isOneToOne: false
            referencedRelation: "asignaciones_educacion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "educacion_entregas_enviada_por_fkey"
            columns: ["enviada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "educacion_entregas_enviada_por_fkey"
            columns: ["enviada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "educacion_entregas_reemplaza_a_fkey"
            columns: ["reemplaza_a"]
            isOneToOne: false
            referencedRelation: "educacion_entregas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "educacion_entregas_revisada_por_fkey"
            columns: ["revisada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "educacion_entregas_revisada_por_fkey"
            columns: ["revisada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      educacion_solicitudes: {
        Row: {
          asignacion_id: string | null
          beneficiario: string
          beneficiario_nombre: string | null
          comprobante_url: string | null
          costo_declarado: number
          enviada_at: string
          estado: string
          id: string
          institucion: string
          motivo_rechazo: string | null
          nota: string | null
          persona_id: string
          retirada_at: string | null
          revisada_at: string | null
          revisada_por: string | null
          vigente_desde: string
          vigente_hasta: string
        }
        Insert: {
          asignacion_id?: string | null
          beneficiario: string
          beneficiario_nombre?: string | null
          comprobante_url?: string | null
          costo_declarado: number
          enviada_at?: string
          estado?: string
          id?: string
          institucion: string
          motivo_rechazo?: string | null
          nota?: string | null
          persona_id: string
          retirada_at?: string | null
          revisada_at?: string | null
          revisada_por?: string | null
          vigente_desde: string
          vigente_hasta: string
        }
        Update: {
          asignacion_id?: string | null
          beneficiario?: string
          beneficiario_nombre?: string | null
          comprobante_url?: string | null
          costo_declarado?: number
          enviada_at?: string
          estado?: string
          id?: string
          institucion?: string
          motivo_rechazo?: string | null
          nota?: string | null
          persona_id?: string
          retirada_at?: string | null
          revisada_at?: string | null
          revisada_por?: string | null
          vigente_desde?: string
          vigente_hasta?: string
        }
        Relationships: [
          {
            foreignKeyName: "educacion_solicitudes_asignacion_id_fkey"
            columns: ["asignacion_id"]
            isOneToOne: false
            referencedRelation: "asignaciones_educacion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "educacion_solicitudes_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "educacion_solicitudes_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "educacion_solicitudes_revisada_por_fkey"
            columns: ["revisada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "educacion_solicitudes_revisada_por_fkey"
            columns: ["revisada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      escala_salarial_fechada: {
        Row: {
          created_at: string
          desde_sueldo: number | null
          monto: number
          rango: string
          sustento: string
          vigente_desde: string
        }
        Insert: {
          created_at?: string
          desde_sueldo?: number | null
          monto: number
          rango: string
          sustento: string
          vigente_desde: string
        }
        Update: {
          created_at?: string
          desde_sueldo?: number | null
          monto?: number
          rango?: string
          sustento?: string
          vigente_desde?: string
        }
        Relationships: []
      }
      etiquetas_complemento: {
        Row: {
          activa: boolean
          codigo: string
          created_at: string
          etiqueta: string
          nota: string | null
          orden: number
        }
        Insert: {
          activa?: boolean
          codigo: string
          created_at?: string
          etiqueta: string
          nota?: string | null
          orden?: number
        }
        Update: {
          activa?: boolean
          codigo?: string
          created_at?: string
          etiqueta?: string
          nota?: string | null
          orden?: number
        }
        Relationships: []
      }
      expediente_adjuntos: {
        Row: {
          documento_id: string
          id: string
          nota: string | null
          storage_path: string
          subido_at: string
          subido_por: string
          tipo: string
        }
        Insert: {
          documento_id: string
          id?: string
          nota?: string | null
          storage_path: string
          subido_at?: string
          subido_por: string
          tipo?: string
        }
        Update: {
          documento_id?: string
          id?: string
          nota?: string | null
          storage_path?: string
          subido_at?: string
          subido_por?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "expediente_adjuntos_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "expediente_disciplinario"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_adjuntos_subido_por_fkey"
            columns: ["subido_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_adjuntos_subido_por_fkey"
            columns: ["subido_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      expediente_correlativo_seq: {
        Row: {
          anio: number
          prefijo: string
          ultimo: number
        }
        Insert: {
          anio: number
          prefijo: string
          ultimo?: number
        }
        Update: {
          anio?: number
          prefijo?: string
          ultimo?: number
        }
        Relationships: []
      }
      expediente_disciplinario: {
        Row: {
          cargos_comunicados_at: string | null
          conocido_el: string | null
          correlativo: string | null
          creado_at: string
          creado_por: string
          descargo_acogido: string | null
          descargo_valoracion: string | null
          descargo_vence_at: string | null
          doc_previo_id: string | null
          entrega_testigo_id: string | null
          entrega_testigo_nombre: string | null
          entregado_at: string | null
          entregado_por: string | null
          enviado_a_info_at: string | null
          enviado_a_info_por: string | null
          estado: string
          falta_literal: string | null
          falta_numeral: string | null
          falta_rit_version: number | null
          fecha_cese: string | null
          firma_sancionado: string | null
          firma_sancionado_confirmada_at: string | null
          firmado_at: string | null
          firmante_id: string | null
          hechos: Json
          id: string
          medio_entrega: string | null
          nivel: string
          observacion: string | null
          periodo_desde: string | null
          periodo_hasta: string | null
          persona_id: string
          resuelto_at: string | null
          resuelto_motivo: string | null
          resuelto_por: string | null
          resuelto_resultado: string | null
          sancionado_rechazo_firma_at: string | null
          suspension_desde: string | null
          suspension_dias: number | null
          suspension_fechas: string[] | null
          suspension_hasta: string | null
          tipo_causal: string
          tomado_at: string | null
          tomado_por: string | null
        }
        Insert: {
          cargos_comunicados_at?: string | null
          conocido_el?: string | null
          correlativo?: string | null
          creado_at?: string
          creado_por: string
          descargo_acogido?: string | null
          descargo_valoracion?: string | null
          descargo_vence_at?: string | null
          doc_previo_id?: string | null
          entrega_testigo_id?: string | null
          entrega_testigo_nombre?: string | null
          entregado_at?: string | null
          entregado_por?: string | null
          enviado_a_info_at?: string | null
          enviado_a_info_por?: string | null
          estado?: string
          falta_literal?: string | null
          falta_numeral?: string | null
          falta_rit_version?: number | null
          fecha_cese?: string | null
          firma_sancionado?: string | null
          firma_sancionado_confirmada_at?: string | null
          firmado_at?: string | null
          firmante_id?: string | null
          hechos?: Json
          id?: string
          medio_entrega?: string | null
          nivel: string
          observacion?: string | null
          periodo_desde?: string | null
          periodo_hasta?: string | null
          persona_id: string
          resuelto_at?: string | null
          resuelto_motivo?: string | null
          resuelto_por?: string | null
          resuelto_resultado?: string | null
          sancionado_rechazo_firma_at?: string | null
          suspension_desde?: string | null
          suspension_dias?: number | null
          suspension_fechas?: string[] | null
          suspension_hasta?: string | null
          tipo_causal: string
          tomado_at?: string | null
          tomado_por?: string | null
        }
        Update: {
          cargos_comunicados_at?: string | null
          conocido_el?: string | null
          correlativo?: string | null
          creado_at?: string
          creado_por?: string
          descargo_acogido?: string | null
          descargo_valoracion?: string | null
          descargo_vence_at?: string | null
          doc_previo_id?: string | null
          entrega_testigo_id?: string | null
          entrega_testigo_nombre?: string | null
          entregado_at?: string | null
          entregado_por?: string | null
          enviado_a_info_at?: string | null
          enviado_a_info_por?: string | null
          estado?: string
          falta_literal?: string | null
          falta_numeral?: string | null
          falta_rit_version?: number | null
          fecha_cese?: string | null
          firma_sancionado?: string | null
          firma_sancionado_confirmada_at?: string | null
          firmado_at?: string | null
          firmante_id?: string | null
          hechos?: Json
          id?: string
          medio_entrega?: string | null
          nivel?: string
          observacion?: string | null
          periodo_desde?: string | null
          periodo_hasta?: string | null
          persona_id?: string
          resuelto_at?: string | null
          resuelto_motivo?: string | null
          resuelto_por?: string | null
          resuelto_resultado?: string | null
          sancionado_rechazo_firma_at?: string | null
          suspension_desde?: string | null
          suspension_dias?: number | null
          suspension_fechas?: string[] | null
          suspension_hasta?: string | null
          tipo_causal?: string
          tomado_at?: string | null
          tomado_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expediente_disciplinario_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_disciplinario_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_disciplinario_doc_previo_id_fkey"
            columns: ["doc_previo_id"]
            isOneToOne: false
            referencedRelation: "expediente_disciplinario"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_disciplinario_entrega_testigo_id_fkey"
            columns: ["entrega_testigo_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_disciplinario_entrega_testigo_id_fkey"
            columns: ["entrega_testigo_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_disciplinario_entregado_por_fkey"
            columns: ["entregado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_disciplinario_entregado_por_fkey"
            columns: ["entregado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_disciplinario_enviado_a_info_por_fkey"
            columns: ["enviado_a_info_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_disciplinario_enviado_a_info_por_fkey"
            columns: ["enviado_a_info_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_disciplinario_firmante_id_fkey"
            columns: ["firmante_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_disciplinario_firmante_id_fkey"
            columns: ["firmante_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_disciplinario_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_disciplinario_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_disciplinario_resuelto_por_fkey"
            columns: ["resuelto_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_disciplinario_resuelto_por_fkey"
            columns: ["resuelto_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_disciplinario_tomado_por_fkey"
            columns: ["tomado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_disciplinario_tomado_por_fkey"
            columns: ["tomado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_expediente_falta_catalogo"
            columns: ["falta_rit_version", "falta_numeral", "falta_literal"]
            isOneToOne: false
            referencedRelation: "faltas_catalogo"
            referencedColumns: ["rit_version", "numeral", "literal"]
          },
        ]
      }
      expediente_traspasos: {
        Row: {
          accion: string
          expediente_id: string
          hecho_at: string
          id: string
          motivo: string
          por: string
        }
        Insert: {
          accion: string
          expediente_id: string
          hecho_at?: string
          id?: string
          motivo: string
          por: string
        }
        Update: {
          accion?: string
          expediente_id?: string
          hecho_at?: string
          id?: string
          motivo?: string
          por?: string
        }
        Relationships: [
          {
            foreignKeyName: "expediente_traspasos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expediente_disciplinario"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_traspasos_por_fkey"
            columns: ["por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expediente_traspasos_por_fkey"
            columns: ["por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      factores_categoria: {
        Row: {
          factor: string
          factor_orden: number
          nivel: string
          rango: string
        }
        Insert: {
          factor: string
          factor_orden: number
          nivel: string
          rango: string
        }
        Update: {
          factor?: string
          factor_orden?: number
          nivel?: string
          rango?: string
        }
        Relationships: [
          {
            foreignKeyName: "factores_categoria_rango_fkey"
            columns: ["rango"]
            isOneToOne: false
            referencedRelation: "categorias_laborales"
            referencedColumns: ["rango"]
          },
        ]
      }
      faltas_catalogo: {
        Row: {
          gravedad: string
          literal: string
          numeral: string
          rit_version: number
          se_registra_a_mano: boolean
          texto: string
        }
        Insert: {
          gravedad: string
          literal: string
          numeral: string
          rit_version: number
          se_registra_a_mano: boolean
          texto: string
        }
        Update: {
          gravedad?: string
          literal?: string
          numeral?: string
          rit_version?: number
          se_registra_a_mano?: boolean
          texto?: string
        }
        Relationships: []
      }
      faltas_rotulos: {
        Row: {
          literal: string
          numeral: string
          rit_version: number
          rotulo: string
        }
        Insert: {
          literal: string
          numeral: string
          rit_version: number
          rotulo: string
        }
        Update: {
          literal?: string
          numeral?: string
          rit_version?: number
          rotulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_rotulo_falta"
            columns: ["rit_version", "numeral", "literal"]
            isOneToOne: true
            referencedRelation: "faltas_catalogo"
            referencedColumns: ["rit_version", "numeral", "literal"]
          },
        ]
      }
      feriados: {
        Row: {
          fecha: string
          nombre: string
        }
        Insert: {
          fecha: string
          nombre: string
        }
        Update: {
          fecha?: string
          nombre?: string
        }
        Relationships: []
      }
      feriados_descanso_sustitutorio: {
        Row: {
          acta_ref: string | null
          created_at: string
          estado: string
          fecha_descanso_sustitutorio: string
          fecha_feriado: string
          id: string
          motivo_fuera_de_plazo: string | null
          otorgado_por: string | null
          persona_id: string
          updated_at: string
        }
        Insert: {
          acta_ref?: string | null
          created_at?: string
          estado?: string
          fecha_descanso_sustitutorio: string
          fecha_feriado: string
          id?: string
          motivo_fuera_de_plazo?: string | null
          otorgado_por?: string | null
          persona_id: string
          updated_at?: string
        }
        Update: {
          acta_ref?: string | null
          created_at?: string
          estado?: string
          fecha_descanso_sustitutorio?: string
          fecha_feriado?: string
          id?: string
          motivo_fuera_de_plazo?: string | null
          otorgado_por?: string | null
          persona_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "feriados_descanso_sustitutorio_fecha_feriado_fkey"
            columns: ["fecha_feriado"]
            isOneToOne: false
            referencedRelation: "feriados"
            referencedColumns: ["fecha"]
          },
          {
            foreignKeyName: "feriados_descanso_sustitutorio_otorgado_por_fkey"
            columns: ["otorgado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feriados_descanso_sustitutorio_otorgado_por_fkey"
            columns: ["otorgado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feriados_descanso_sustitutorio_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feriados_descanso_sustitutorio_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      firmas_escaneadas: {
        Row: {
          actualizado_at: string
          estilo: string | null
          imagen: string
          persona_id: string
          tipo: string
        }
        Insert: {
          actualizado_at?: string
          estilo?: string | null
          imagen: string
          persona_id: string
          tipo?: string
        }
        Update: {
          actualizado_at?: string
          estilo?: string | null
          imagen?: string
          persona_id?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "firmas_escaneadas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: true
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "firmas_escaneadas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: true
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      funciones_nunca_para_authenticated: {
        Row: {
          desde: string
          funcion: string
          motivo: string
        }
        Insert: {
          desde?: string
          funcion: string
          motivo: string
        }
        Update: {
          desde?: string
          funcion?: string
          motivo?: string
        }
        Relationships: []
      }
      google_sheets_sync_queue: {
        Row: {
          created_at: string
          estado: string
          id: string
          intentos: number
          jornada_id: string | null
          last_error: string | null
          marcaje_id: string | null
          payload: Json
        }
        Insert: {
          created_at?: string
          estado?: string
          id?: string
          intentos?: number
          jornada_id?: string | null
          last_error?: string | null
          marcaje_id?: string | null
          payload: Json
        }
        Update: {
          created_at?: string
          estado?: string
          id?: string
          intentos?: number
          jornada_id?: string | null
          last_error?: string | null
          marcaje_id?: string | null
          payload?: Json
        }
        Relationships: [
          {
            foreignKeyName: "google_sheets_sync_queue_jornada_id_fkey"
            columns: ["jornada_id"]
            isOneToOne: false
            referencedRelation: "jornadas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "google_sheets_sync_queue_marcaje_id_fkey"
            columns: ["marcaje_id"]
            isOneToOne: false
            referencedRelation: "marcajes"
            referencedColumns: ["id"]
          },
        ]
      }
      horarios_asignados: {
        Row: {
          almuerzo_max_minutos: number
          almuerzo_min_minutos: number
          created_at: string
          dias_laborables: number[]
          hora_entrada: string
          hora_salida: string
          horario_por_dia: Json | null
          horas_semana_objetivo: number
          id: string
          persona_id: string
          vigente_desde: string
          vigente_hasta: string | null
        }
        Insert: {
          almuerzo_max_minutos?: number
          almuerzo_min_minutos?: number
          created_at?: string
          dias_laborables?: number[]
          hora_entrada: string
          hora_salida: string
          horario_por_dia?: Json | null
          horas_semana_objetivo?: number
          id?: string
          persona_id: string
          vigente_desde: string
          vigente_hasta?: string | null
        }
        Update: {
          almuerzo_max_minutos?: number
          almuerzo_min_minutos?: number
          created_at?: string
          dias_laborables?: number[]
          hora_entrada?: string
          hora_salida?: string
          horario_por_dia?: Json | null
          horas_semana_objetivo?: number
          id?: string
          persona_id?: string
          vigente_desde?: string
          vigente_hasta?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "horarios_asignados_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "horarios_asignados_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      incidencias_aceptadas: {
        Row: {
          aceptado_at: string
          aceptado_por: string
          anulada_at: string | null
          anulada_motivo: string | null
          anulada_por: string | null
          fecha: string
          id: string
          nota: string | null
          persona_id: string
          tipo: string
          valor: number | null
        }
        Insert: {
          aceptado_at?: string
          aceptado_por: string
          anulada_at?: string | null
          anulada_motivo?: string | null
          anulada_por?: string | null
          fecha: string
          id?: string
          nota?: string | null
          persona_id: string
          tipo: string
          valor?: number | null
        }
        Update: {
          aceptado_at?: string
          aceptado_por?: string
          anulada_at?: string | null
          anulada_motivo?: string | null
          anulada_por?: string | null
          fecha?: string
          id?: string
          nota?: string | null
          persona_id?: string
          tipo?: string
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "incidencias_aceptadas_aceptado_por_fkey"
            columns: ["aceptado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidencias_aceptadas_aceptado_por_fkey"
            columns: ["aceptado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidencias_aceptadas_anulada_por_fkey"
            columns: ["anulada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidencias_aceptadas_anulada_por_fkey"
            columns: ["anulada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidencias_aceptadas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "incidencias_aceptadas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      invitaciones_cuenta: {
        Row: {
          correo: string
          creada_at: string
          detalle: string | null
          enviada_por: string | null
          estado: string
          id: string
          origen: string
          persona_id: string
          resuelta_at: string | null
          tipo: string
        }
        Insert: {
          correo: string
          creada_at?: string
          detalle?: string | null
          enviada_por?: string | null
          estado?: string
          id?: string
          origen: string
          persona_id: string
          resuelta_at?: string | null
          tipo: string
        }
        Update: {
          correo?: string
          creada_at?: string
          detalle?: string | null
          enviada_por?: string | null
          estado?: string
          id?: string
          origen?: string
          persona_id?: string
          resuelta_at?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "invitaciones_cuenta_enviada_por_fkey"
            columns: ["enviada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitaciones_cuenta_enviada_por_fkey"
            columns: ["enviada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitaciones_cuenta_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitaciones_cuenta_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      jornadas: {
        Row: {
          entrada_ts: string | null
          estado: Database["public"]["Enums"]["estado_jornada"]
          fecha: string
          horario_aplicado: Json | null
          horas_extra_detectadas: number
          horas_trabajadas: number | null
          id: string
          minutos_salida_temprana: number | null
          minutos_tarde: number | null
          persona_id: string
          salida_final_ts: string | null
          sede_id: string | null
          tiene_salida_no_retornada: boolean
          updated_at: string
        }
        Insert: {
          entrada_ts?: string | null
          estado?: Database["public"]["Enums"]["estado_jornada"]
          fecha: string
          horario_aplicado?: Json | null
          horas_extra_detectadas?: number
          horas_trabajadas?: number | null
          id?: string
          minutos_salida_temprana?: number | null
          minutos_tarde?: number | null
          persona_id: string
          salida_final_ts?: string | null
          sede_id?: string | null
          tiene_salida_no_retornada?: boolean
          updated_at?: string
        }
        Update: {
          entrada_ts?: string | null
          estado?: Database["public"]["Enums"]["estado_jornada"]
          fecha?: string
          horario_aplicado?: Json | null
          horas_extra_detectadas?: number
          horas_trabajadas?: number | null
          id?: string
          minutos_salida_temprana?: number | null
          minutos_tarde?: number | null
          persona_id?: string
          salida_final_ts?: string | null
          sede_id?: string | null
          tiene_salida_no_retornada?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jornadas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jornadas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jornadas_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      horas_autorizadas: {
        Row: {
          asignado_por: string | null
          created_at: string
          fecha: string
          horas: number
          id: string
          motivo: string
          persona_id: string
          tipo: string
        }
        Insert: {
          asignado_por?: string | null
          created_at?: string
          fecha: string
          horas: number
          id?: string
          motivo: string
          persona_id: string
          tipo: string
        }
        Update: {
          asignado_por?: string | null
          created_at?: string
          fecha?: string
          horas?: number
          id?: string
          motivo?: string
          persona_id?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "horas_autorizadas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
        ]
      }
      jornadas_pactadas: {
        Row: {
          asignado_por: string | null
          created_at: string
          horas_semana: number | null
          id: string
          motivo: string
          persona_id: string
          vigente_desde: string
        }
        Insert: {
          asignado_por?: string | null
          created_at?: string
          horas_semana?: number | null
          id?: string
          motivo: string
          persona_id: string
          vigente_desde: string
        }
        Update: {
          asignado_por?: string | null
          created_at?: string
          horas_semana?: number | null
          id?: string
          motivo?: string
          persona_id?: string
          vigente_desde?: string
        }
        Relationships: [
          {
            foreignKeyName: "jornadas_pactadas_asignado_por_fkey"
            columns: ["asignado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jornadas_pactadas_asignado_por_fkey"
            columns: ["asignado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jornadas_pactadas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jornadas_pactadas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      lecturas_memo: {
        Row: {
          abierto_at: string
          expediente_id: string
          leido_at: string | null
        }
        Insert: {
          abierto_at?: string
          expediente_id: string
          leido_at?: string | null
        }
        Update: {
          abierto_at?: string
          expediente_id?: string
          leido_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lecturas_memo_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: true
            referencedRelation: "expediente_disciplinario"
            referencedColumns: ["id"]
          },
        ]
      }
      liquidacion_constancias: {
        Row: {
          apoyo: string | null
          constatada_at: string
          constatada_por: string
          decision: string
          diferencias: Json
          huella: string
          id: string
          motivo: string
          orden: number
          persona_id: string
          reemplaza_id: string | null
          sentido: string
          version: number
        }
        Insert: {
          apoyo?: string | null
          constatada_at?: string
          constatada_por: string
          decision: string
          diferencias: Json
          huella: string
          id?: string
          motivo: string
          orden?: never
          persona_id: string
          reemplaza_id?: string | null
          sentido: string
          version: number
        }
        Update: {
          apoyo?: string | null
          constatada_at?: string
          constatada_por?: string
          decision?: string
          diferencias?: Json
          huella?: string
          id?: string
          motivo?: string
          orden?: never
          persona_id?: string
          reemplaza_id?: string | null
          sentido?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "constancia_cadena"
            columns: ["reemplaza_id", "persona_id", "version", "huella"]
            isOneToOne: false
            referencedRelation: "liquidacion_constancias"
            referencedColumns: ["id", "persona_id", "version", "huella"]
          },
          {
            foreignKeyName: "constancia_version_existe"
            columns: ["persona_id", "version"]
            isOneToOne: false
            referencedRelation: "liquidacion_pagada"
            referencedColumns: ["persona_id", "version"]
          },
          {
            foreignKeyName: "liquidacion_constancias_constatada_por_fkey"
            columns: ["constatada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "liquidacion_constancias_constatada_por_fkey"
            columns: ["constatada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      liquidacion_pagada: {
        Row: {
          anula_version: number | null
          anulada: boolean
          congelada_at: string
          congelada_por: string
          detalle: Json
          fecha_cese: string
          fecha_ingreso: string | null
          fecha_pago: string | null
          monto_cts: number
          monto_grati: number
          monto_periodo: number
          monto_vacaciones: number
          motivo_anulacion: string | null
          nota: string | null
          persona: string
          persona_id: string
          total: number
          version: number
        }
        Insert: {
          anula_version?: number | null
          anulada?: boolean
          congelada_at?: string
          congelada_por: string
          detalle: Json
          fecha_cese: string
          fecha_ingreso?: string | null
          fecha_pago?: string | null
          monto_cts?: number
          monto_grati?: number
          monto_periodo?: number
          monto_vacaciones?: number
          motivo_anulacion?: string | null
          nota?: string | null
          persona: string
          persona_id: string
          total: number
          version: number
        }
        Update: {
          anula_version?: number | null
          anulada?: boolean
          congelada_at?: string
          congelada_por?: string
          detalle?: Json
          fecha_cese?: string
          fecha_ingreso?: string | null
          fecha_pago?: string | null
          monto_cts?: number
          monto_grati?: number
          monto_periodo?: number
          monto_vacaciones?: number
          motivo_anulacion?: string | null
          nota?: string | null
          persona?: string
          persona_id?: string
          total?: number
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "liquidacion_pagada_congelada_por_fkey"
            columns: ["congelada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "liquidacion_pagada_congelada_por_fkey"
            columns: ["congelada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "liquidacion_pagada_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "liquidacion_pagada_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      marcajes: {
        Row: {
          anulada_at: string | null
          anulada_motivo: string | null
          anulada_por: string | null
          client_uuid: string
          confirmo_sin_refrigerio: boolean | null
          estado_revision: Database["public"]["Enums"]["estado_revision"]
          fecha_jornada: string | null
          id: string
          motivo_otro: string | null
          origen: Database["public"]["Enums"]["origen_marca"]
          persona_id: string
          sede_id: string
          server_received_at: string
          terminal_id: string | null
          timestamp_marca: string
          tipo: Database["public"]["Enums"]["tipo_marca"]
        }
        Insert: {
          anulada_at?: string | null
          anulada_motivo?: string | null
          anulada_por?: string | null
          client_uuid: string
          confirmo_sin_refrigerio?: boolean | null
          estado_revision?: Database["public"]["Enums"]["estado_revision"]
          fecha_jornada?: string | null
          id?: string
          motivo_otro?: string | null
          origen?: Database["public"]["Enums"]["origen_marca"]
          persona_id: string
          sede_id: string
          server_received_at?: string
          terminal_id?: string | null
          timestamp_marca: string
          tipo: Database["public"]["Enums"]["tipo_marca"]
        }
        Update: {
          anulada_at?: string | null
          anulada_motivo?: string | null
          anulada_por?: string | null
          client_uuid?: string
          confirmo_sin_refrigerio?: boolean | null
          estado_revision?: Database["public"]["Enums"]["estado_revision"]
          fecha_jornada?: string | null
          id?: string
          motivo_otro?: string | null
          origen?: Database["public"]["Enums"]["origen_marca"]
          persona_id?: string
          sede_id?: string
          server_received_at?: string
          terminal_id?: string | null
          timestamp_marca?: string
          tipo?: Database["public"]["Enums"]["tipo_marca"]
        }
        Relationships: [
          {
            foreignKeyName: "marcajes_anulada_por_fkey"
            columns: ["anulada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marcajes_anulada_por_fkey"
            columns: ["anulada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marcajes_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marcajes_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marcajes_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marcajes_terminal_id_fkey"
            columns: ["terminal_id"]
            isOneToOne: false
            referencedRelation: "terminales"
            referencedColumns: ["id"]
          },
        ]
      }
      marcas_apartadas: {
        Row: {
          client_uuid: string
          id: string
          motivo: string | null
          motivo_otro: string | null
          persona_id: string
          reportada_at: string
          resolucion: string | null
          resuelta_at: string | null
          resuelta_por: string | null
          terminal_id: string | null
          timestamp_cliente: string
          tipo: Database["public"]["Enums"]["tipo_marca"]
          ultimo_error: string | null
        }
        Insert: {
          client_uuid: string
          id?: string
          motivo?: string | null
          motivo_otro?: string | null
          persona_id: string
          reportada_at?: string
          resolucion?: string | null
          resuelta_at?: string | null
          resuelta_por?: string | null
          terminal_id?: string | null
          timestamp_cliente: string
          tipo: Database["public"]["Enums"]["tipo_marca"]
          ultimo_error?: string | null
        }
        Update: {
          client_uuid?: string
          id?: string
          motivo?: string | null
          motivo_otro?: string | null
          persona_id?: string
          reportada_at?: string
          resolucion?: string | null
          resuelta_at?: string | null
          resuelta_por?: string | null
          terminal_id?: string | null
          timestamp_cliente?: string
          tipo?: Database["public"]["Enums"]["tipo_marca"]
          ultimo_error?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "marcas_apartadas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marcas_apartadas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marcas_apartadas_resuelta_por_fkey"
            columns: ["resuelta_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marcas_apartadas_resuelta_por_fkey"
            columns: ["resuelta_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      mensajes_encargada: {
        Row: {
          creada_at: string
          estado: string
          id: string
          mensaje: string
          persona_id: string
          respondida_at: string | null
          respondida_por: string | null
          respuesta: string | null
          sede_id: string
        }
        Insert: {
          creada_at?: string
          estado?: string
          id?: string
          mensaje: string
          persona_id: string
          respondida_at?: string | null
          respondida_por?: string | null
          respuesta?: string | null
          sede_id: string
        }
        Update: {
          creada_at?: string
          estado?: string
          id?: string
          mensaje?: string
          persona_id?: string
          respondida_at?: string | null
          respondida_por?: string | null
          respuesta?: string | null
          sede_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mensajes_encargada_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensajes_encargada_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensajes_encargada_respondida_por_fkey"
            columns: ["respondida_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensajes_encargada_respondida_por_fkey"
            columns: ["respondida_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensajes_encargada_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      metas_cobertura: {
        Row: {
          dia_semana: number
          meta: number
          meta_encargadas: number
          meta_tarde: number
          sede_id: string
          updated_at: string
        }
        Insert: {
          dia_semana: number
          meta?: number
          meta_encargadas?: number
          meta_tarde?: number
          sede_id: string
          updated_at?: string
        }
        Update: {
          dia_semana?: number
          meta?: number
          meta_encargadas?: number
          meta_tarde?: number
          sede_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "metas_cobertura_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      migraciones_aplicadas: {
        Row: {
          aplicada_at: string
          nombre: string
          numero: number
        }
        Insert: {
          aplicada_at?: string
          nombre: string
          numero: number
        }
        Update: {
          aplicada_at?: string
          nombre?: string
          numero?: number
        }
        Relationships: []
      }
      modulos_panel: {
        Row: {
          clave: string
          fijo: boolean
          nivel_minimo: Database["public"]["Enums"]["rol_usuario"]
          nombre: string
        }
        Insert: {
          clave: string
          fijo?: boolean
          nivel_minimo: Database["public"]["Enums"]["rol_usuario"]
          nombre: string
        }
        Update: {
          clave?: string
          fijo?: boolean
          nivel_minimo?: Database["public"]["Enums"]["rol_usuario"]
          nombre?: string
        }
        Relationships: []
      }
      modulos_panel_recursos: {
        Row: {
          modulo: string
          recurso: string
        }
        Insert: {
          modulo: string
          recurso: string
        }
        Update: {
          modulo?: string
          recurso?: string
        }
        Relationships: [
          {
            foreignKeyName: "modulos_panel_recursos_modulo_fkey"
            columns: ["modulo"]
            isOneToOne: false
            referencedRelation: "modulos_panel"
            referencedColumns: ["clave"]
          },
        ]
      }
      movilidad_revisiones_pedidas: {
        Row: {
          atendida_at: string | null
          atendida_por: string | null
          id: string
          motivo: string
          pedida_at: string
          persona_id: string
          respuesta: string | null
        }
        Insert: {
          atendida_at?: string | null
          atendida_por?: string | null
          id?: string
          motivo: string
          pedida_at?: string
          persona_id: string
          respuesta?: string | null
        }
        Update: {
          atendida_at?: string | null
          atendida_por?: string | null
          id?: string
          motivo?: string
          pedida_at?: string
          persona_id?: string
          respuesta?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "movilidad_revisiones_pedidas_atendida_por_fkey"
            columns: ["atendida_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movilidad_revisiones_pedidas_atendida_por_fkey"
            columns: ["atendida_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movilidad_revisiones_pedidas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movilidad_revisiones_pedidas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      movimientos_planilla: {
        Row: {
          categoria: string | null
          concepto: string
          creado_por: string | null
          created_at: string
          id: string
          monto: number
          periodo_id: string
          periodo_origen_id: string | null
          persona_id: string
          tipo: string
        }
        Insert: {
          categoria?: string | null
          concepto: string
          creado_por?: string | null
          created_at?: string
          id?: string
          monto: number
          periodo_id: string
          periodo_origen_id?: string | null
          persona_id: string
          tipo: string
        }
        Update: {
          categoria?: string | null
          concepto?: string
          creado_por?: string | null
          created_at?: string
          id?: string
          monto?: number
          periodo_id?: string
          periodo_origen_id?: string | null
          persona_id?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "movimientos_planilla_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimientos_planilla_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimientos_planilla_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "periodos_planilla"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimientos_planilla_periodo_origen_id_fkey"
            columns: ["periodo_origen_id"]
            isOneToOne: false
            referencedRelation: "periodos_planilla"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimientos_planilla_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimientos_planilla_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      novedades_vistas: {
        Row: {
          novedad_id: string
          persona_id: string
          visto_at: string
        }
        Insert: {
          novedad_id: string
          persona_id: string
          visto_at?: string
        }
        Update: {
          novedad_id?: string
          persona_id?: string
          visto_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "novedades_vistas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "novedades_vistas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      objetivos_items: {
        Row: {
          actualizado_por: string | null
          anio: number
          creado_por: string | null
          created_at: string
          cumplido: boolean
          descripcion: string
          eliminado_at: string | null
          eliminado_por: string | null
          id: string
          indicaciones: string | null
          mes: number
          orden: number
          persona_id: string
          updated_at: string
        }
        Insert: {
          actualizado_por?: string | null
          anio: number
          creado_por?: string | null
          created_at?: string
          cumplido?: boolean
          descripcion: string
          eliminado_at?: string | null
          eliminado_por?: string | null
          id?: string
          indicaciones?: string | null
          mes: number
          orden?: number
          persona_id: string
          updated_at?: string
        }
        Update: {
          actualizado_por?: string | null
          anio?: number
          creado_por?: string | null
          created_at?: string
          cumplido?: boolean
          descripcion?: string
          eliminado_at?: string | null
          eliminado_por?: string | null
          id?: string
          indicaciones?: string | null
          mes?: number
          orden?: number
          persona_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "objetivos_items_actualizado_por_fkey"
            columns: ["actualizado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "objetivos_items_actualizado_por_fkey"
            columns: ["actualizado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "objetivos_items_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "objetivos_items_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "objetivos_items_eliminado_por_fkey"
            columns: ["eliminado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "objetivos_items_eliminado_por_fkey"
            columns: ["eliminado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "objetivos_items_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "objetivos_items_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      objetivos_mensuales: {
        Row: {
          anio: number
          cumplidos: number
          mes: number
          persona_id: string
          total: number
          updated_at: string
        }
        Insert: {
          anio: number
          cumplidos: number
          mes: number
          persona_id: string
          total?: number
          updated_at?: string
        }
        Update: {
          anio?: number
          cumplidos?: number
          mes?: number
          persona_id?: string
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "objetivos_mensuales_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "objetivos_mensuales_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      organigrama_bloques: {
        Row: {
          ancho: number
          clave: string
          columnas: number | null
          discreto: boolean
          fila: number
          nombre: string
          orden: number
          orden_movil: number
        }
        Insert: {
          ancho?: number
          clave: string
          columnas?: number | null
          discreto?: boolean
          fila: number
          nombre: string
          orden: number
          orden_movil?: number
        }
        Update: {
          ancho?: number
          clave?: string
          columnas?: number | null
          discreto?: boolean
          fila?: number
          nombre?: string
          orden?: number
          orden_movil?: number
        }
        Relationships: []
      }
      organigrama_lineas: {
        Row: {
          desde: string
          hasta: string
          tipo: string
        }
        Insert: {
          desde: string
          hasta: string
          tipo: string
        }
        Update: {
          desde?: string
          hasta?: string
          tipo?: string
        }
        Relationships: []
      }
      organigrama_personas: {
        Row: {
          actualizado_at: string
          actualizado_por: string | null
          bloque: string
          color: string | null
          columna: number | null
          discreto: boolean
          distintivo: string | null
          etiqueta: string | null
          funcion: string
          nivel: number
          orden: number
          persona_id: string
        }
        Insert: {
          actualizado_at?: string
          actualizado_por?: string | null
          bloque: string
          color?: string | null
          columna?: number | null
          discreto?: boolean
          distintivo?: string | null
          etiqueta?: string | null
          funcion: string
          nivel: number
          orden?: number
          persona_id: string
        }
        Update: {
          actualizado_at?: string
          actualizado_por?: string | null
          bloque?: string
          color?: string | null
          columna?: number | null
          discreto?: boolean
          distintivo?: string | null
          etiqueta?: string | null
          funcion?: string
          nivel?: number
          orden?: number
          persona_id?: string
        }
        Relationships: []
      }
      organigrama_publicacion: {
        Row: {
          actualizado_at: string
          actualizado_por: string | null
          publicado: boolean
          unica: boolean
        }
        Insert: {
          actualizado_at?: string
          actualizado_por?: string | null
          publicado?: boolean
          unica?: boolean
        }
        Update: {
          actualizado_at?: string
          actualizado_por?: string | null
          publicado?: boolean
          unica?: boolean
        }
        Relationships: []
      }
      organos_titulo_x: {
        Row: {
          acta: string | null
          creado_at: string
          desde: string
          hasta: string | null
          id: string
          papel: string
          persona_id: string
          sede_id: string
        }
        Insert: {
          acta?: string | null
          creado_at?: string
          desde: string
          hasta?: string | null
          id?: string
          papel: string
          persona_id: string
          sede_id: string
        }
        Update: {
          acta?: string | null
          creado_at?: string
          desde?: string
          hasta?: string | null
          id?: string
          papel?: string
          persona_id?: string
          sede_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organos_titulo_x_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organos_titulo_x_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organos_titulo_x_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      parametros_laborales: {
        Row: {
          clave: string
          created_at: string
          id: string
          sede_codigo: string | null
          sustento: string | null
          valor: number
          vigente_desde: string
          vigente_hasta: string | null
        }
        Insert: {
          clave: string
          created_at?: string
          id?: string
          sede_codigo?: string | null
          sustento?: string | null
          valor: number
          vigente_desde: string
          vigente_hasta?: string | null
        }
        Update: {
          clave?: string
          created_at?: string
          id?: string
          sede_codigo?: string | null
          sustento?: string | null
          valor?: number
          vigente_desde?: string
          vigente_hasta?: string | null
        }
        Relationships: []
      }
      periodo_grupo_pago: {
        Row: {
          estado: string
          grupo: string
          pagado_at: string | null
          pagado_por: string | null
          periodo_id: string
        }
        Insert: {
          estado?: string
          grupo: string
          pagado_at?: string | null
          pagado_por?: string | null
          periodo_id: string
        }
        Update: {
          estado?: string
          grupo?: string
          pagado_at?: string | null
          pagado_por?: string | null
          periodo_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "periodo_grupo_pago_pagado_por_fkey"
            columns: ["pagado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "periodo_grupo_pago_pagado_por_fkey"
            columns: ["pagado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "periodo_grupo_pago_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "periodos_planilla"
            referencedColumns: ["id"]
          },
        ]
      }
      periodos_eliminados: {
        Row: {
          eliminado_at: string
          eliminado_por: string | null
          estado: string
          fecha_fin: string
          fecha_ini: string
          id: string
          movimientos: Json
          periodo_id: string
          reversas: Json
        }
        Insert: {
          eliminado_at?: string
          eliminado_por?: string | null
          estado: string
          fecha_fin: string
          fecha_ini: string
          id?: string
          movimientos?: Json
          periodo_id: string
          reversas?: Json
        }
        Update: {
          eliminado_at?: string
          eliminado_por?: string | null
          estado?: string
          fecha_fin?: string
          fecha_ini?: string
          id?: string
          movimientos?: Json
          periodo_id?: string
          reversas?: Json
        }
        Relationships: [
          {
            foreignKeyName: "periodos_eliminados_eliminado_por_fkey"
            columns: ["eliminado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "periodos_eliminados_eliminado_por_fkey"
            columns: ["eliminado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      periodos_planilla: {
        Row: {
          creado_por: string | null
          created_at: string
          estado: string
          fecha_fin: string
          fecha_ini: string
          id: string
          pagado_at: string | null
        }
        Insert: {
          creado_por?: string | null
          created_at?: string
          estado?: string
          fecha_fin: string
          fecha_ini: string
          id?: string
          pagado_at?: string | null
        }
        Update: {
          creado_por?: string | null
          created_at?: string
          estado?: string
          fecha_fin?: string
          fecha_ini?: string
          id?: string
          pagado_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "periodos_planilla_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "periodos_planilla_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      personas: {
        Row: {
          apellidos: string
          auth_user_id: string | null
          cargo: string | null
          cobra_movilidad: boolean
          con_hijos: boolean
          constancia_4ta_hasta: string | null
          created_at: string
          cuenta_de_servicio: boolean
          devenga_beneficios: boolean | null
          devenga_cts: boolean | null
          devenga_grati: boolean | null
          devenga_hasta: string | null
          devenga_vacaciones: boolean | null
          documento: string | null
          email: string | null
          en_planilla: boolean | null
          es_encargada_piso: boolean
          estado: string
          fecha_cese: string | null
          fecha_estado_cambio: string | null
          fecha_fin_contrato: string | null
          fecha_ingreso: string
          foto_url: string | null
          funcion: string
          id: string
          motivo_cese: string | null
          movilidad_motivo: string | null
          nombres: string
          personal_direccion: boolean
          pin_hash: string
          practicante_modalidad: string | null
          provision_fija_hasta: string | null
          prueba_pactada_dias: number | null
          regimen_pension: string | null
          retencion_4ta: string | null
          rol: Database["public"]["Enums"]["rol_usuario"]
          sede_base_id: string
          sede_fisica_id: string | null
          sueldo_base_legal: number | null
          sueldo_fijo: boolean
          tipo_documento: string | null
          tipo_vinculo: string
          jornada_semanal_horas: number | null
          updated_at: string
          visible_todas_sedes: boolean
        }
        Insert: {
          apellidos: string
          auth_user_id?: string | null
          cargo?: string | null
          cobra_movilidad?: boolean
          con_hijos?: boolean
          constancia_4ta_hasta?: string | null
          created_at?: string
          cuenta_de_servicio?: boolean
          devenga_beneficios?: boolean | null
          devenga_cts?: boolean | null
          devenga_grati?: boolean | null
          devenga_hasta?: string | null
          devenga_vacaciones?: boolean | null
          documento?: string | null
          email?: string | null
          en_planilla?: boolean | null
          es_encargada_piso?: boolean
          estado?: string
          fecha_cese?: string | null
          fecha_estado_cambio?: string | null
          fecha_fin_contrato?: string | null
          fecha_ingreso?: string
          foto_url?: string | null
          funcion?: string
          id?: string
          motivo_cese?: string | null
          movilidad_motivo?: string | null
          nombres: string
          personal_direccion?: boolean
          pin_hash: string
          practicante_modalidad?: string | null
          provision_fija_hasta?: string | null
          prueba_pactada_dias?: number | null
          regimen_pension?: string | null
          retencion_4ta?: string | null
          rol?: Database["public"]["Enums"]["rol_usuario"]
          sede_base_id: string
          sede_fisica_id?: string | null
          sueldo_base_legal?: number | null
          sueldo_fijo?: boolean
          tipo_documento?: string | null
          tipo_vinculo?: string
          jornada_semanal_horas?: number | null
          updated_at?: string
          visible_todas_sedes?: boolean
        }
        Update: {
          apellidos?: string
          auth_user_id?: string | null
          cargo?: string | null
          cobra_movilidad?: boolean
          con_hijos?: boolean
          constancia_4ta_hasta?: string | null
          created_at?: string
          cuenta_de_servicio?: boolean
          devenga_beneficios?: boolean | null
          devenga_cts?: boolean | null
          devenga_grati?: boolean | null
          devenga_hasta?: string | null
          devenga_vacaciones?: boolean | null
          documento?: string | null
          email?: string | null
          en_planilla?: boolean | null
          es_encargada_piso?: boolean
          estado?: string
          fecha_cese?: string | null
          fecha_estado_cambio?: string | null
          fecha_fin_contrato?: string | null
          fecha_ingreso?: string
          foto_url?: string | null
          funcion?: string
          id?: string
          motivo_cese?: string | null
          movilidad_motivo?: string | null
          nombres?: string
          personal_direccion?: boolean
          pin_hash?: string
          practicante_modalidad?: string | null
          provision_fija_hasta?: string | null
          prueba_pactada_dias?: number | null
          regimen_pension?: string | null
          retencion_4ta?: string | null
          rol?: Database["public"]["Enums"]["rol_usuario"]
          sede_base_id?: string
          sede_fisica_id?: string | null
          sueldo_base_legal?: number | null
          sueldo_fijo?: boolean
          tipo_documento?: string | null
          tipo_vinculo?: string
          jornada_semanal_horas?: number | null
          updated_at?: string
          visible_todas_sedes?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "personas_funcion_fk"
            columns: ["funcion"]
            isOneToOne: false
            referencedRelation: "areas"
            referencedColumns: ["codigo"]
          },
          {
            foreignKeyName: "personas_sede_base_id_fkey"
            columns: ["sede_base_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "personas_sede_fisica_id_fkey"
            columns: ["sede_fisica_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      planilla_pagada_detalle: {
        Row: {
          aporte_essalud: number
          area_codigo: string | null
          asignacion_familiar: number
          bonos: number
          congelada_at: string
          congelada_por: string | null
          costo_total: number | null
          descuento_pension: number
          descuentos: number
          dias_trabajados: number
          fila: Json
          grupo: string
          horas_mes: number
          monto_descanso_semanal: number
          monto_educacion: number
          monto_feriados: number
          monto_movilidad: number
          monto_plus: number
          monto_sobretiempo: number
          nombre: string
          origen: string
          pago_base: number
          periodo_id: string
          persona_id: string
          provision_bonif_extraordinaria: number
          provision_cts: number
          provision_gratificacion: number
          provision_total: number
          provision_vacaciones: number
          rango: string | null
          retencion_4ta: number | null
          salario_ref: number | null
          sede_codigo: string
          total: number
          version: number
        }
        Insert: {
          aporte_essalud?: number
          area_codigo?: string | null
          asignacion_familiar?: number
          bonos?: number
          congelada_at?: string
          congelada_por?: string | null
          costo_total?: number | null
          descuento_pension?: number
          descuentos?: number
          dias_trabajados?: number
          fila: Json
          grupo?: string
          horas_mes?: number
          monto_descanso_semanal?: number
          monto_educacion?: number
          monto_feriados?: number
          monto_movilidad?: number
          monto_plus?: number
          monto_sobretiempo?: number
          nombre: string
          origen: string
          pago_base?: number
          periodo_id: string
          persona_id: string
          provision_bonif_extraordinaria?: number
          provision_cts?: number
          provision_gratificacion?: number
          provision_total?: number
          provision_vacaciones?: number
          rango?: string | null
          retencion_4ta?: number | null
          salario_ref?: number | null
          sede_codigo: string
          total: number
          version: number
        }
        Update: {
          aporte_essalud?: number
          area_codigo?: string | null
          asignacion_familiar?: number
          bonos?: number
          congelada_at?: string
          congelada_por?: string | null
          costo_total?: number | null
          descuento_pension?: number
          descuentos?: number
          dias_trabajados?: number
          fila?: Json
          grupo?: string
          horas_mes?: number
          monto_descanso_semanal?: number
          monto_educacion?: number
          monto_feriados?: number
          monto_movilidad?: number
          monto_plus?: number
          monto_sobretiempo?: number
          nombre?: string
          origen?: string
          pago_base?: number
          periodo_id?: string
          persona_id?: string
          provision_bonif_extraordinaria?: number
          provision_cts?: number
          provision_gratificacion?: number
          provision_total?: number
          provision_vacaciones?: number
          rango?: string | null
          retencion_4ta?: number | null
          salario_ref?: number | null
          sede_codigo?: string
          total?: number
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "planilla_pagada_detalle_congelada_por_fkey"
            columns: ["congelada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planilla_pagada_detalle_congelada_por_fkey"
            columns: ["congelada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planilla_pagada_detalle_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "periodos_planilla"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planilla_pagada_detalle_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planilla_pagada_detalle_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      planilla_pago_persona_eventos: {
        Row: {
          creado_at: string
          creado_por: string
          grupo: string
          id: string
          monto: number
          motivo: string | null
          periodo_id: string
          persona_id: string
          secuencia: number
          tipo: string
        }
        Insert: {
          creado_at?: string
          creado_por: string
          grupo: string
          id?: string
          monto: number
          motivo?: string | null
          periodo_id: string
          persona_id: string
          secuencia?: number
          tipo: string
        }
        Update: {
          creado_at?: string
          creado_por?: string
          grupo?: string
          id?: string
          monto?: number
          motivo?: string | null
          periodo_id?: string
          persona_id?: string
          secuencia?: number
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "planilla_pago_persona_eventos_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planilla_pago_persona_eventos_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planilla_pago_persona_eventos_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "periodos_planilla"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planilla_pago_persona_eventos_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planilla_pago_persona_eventos_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      politica_salarial: {
        Row: {
          documento: string
          firma_empresa: string | null
          firmante_empresa_cargo: string | null
          firmante_empresa_id: string | null
          huella_cuadro: string
          notas: string | null
          publicada_at: string
          publicada_por: string | null
          version: number
        }
        Insert: {
          documento: string
          firma_empresa?: string | null
          firmante_empresa_cargo?: string | null
          firmante_empresa_id?: string | null
          huella_cuadro: string
          notas?: string | null
          publicada_at?: string
          publicada_por?: string | null
          version: number
        }
        Update: {
          documento?: string
          firma_empresa?: string | null
          firmante_empresa_cargo?: string | null
          firmante_empresa_id?: string | null
          huella_cuadro?: string
          notas?: string | null
          publicada_at?: string
          publicada_por?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "politica_salarial_publicada_por_fkey"
            columns: ["publicada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "politica_salarial_publicada_por_fkey"
            columns: ["publicada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      politica_salarial_acuses: {
        Row: {
          acusado_at: string
          nombre_declarado: string
          persona_id: string
          version: number
        }
        Insert: {
          acusado_at?: string
          nombre_declarado: string
          persona_id: string
          version: number
        }
        Update: {
          acusado_at?: string
          nombre_declarado?: string
          persona_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "politica_salarial_acuses_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "politica_salarial_acuses_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "politica_salarial_acuses_version_fkey"
            columns: ["version"]
            isOneToOne: false
            referencedRelation: "politica_salarial"
            referencedColumns: ["version"]
          },
        ]
      }
      polizas_seguro: {
        Row: {
          anulada_at: string | null
          anulada_motivo: string | null
          anulada_por: string | null
          aseguradora: string
          beneficio_accidente: number | null
          beneficio_enfermedad: number | null
          creada_at: string
          creada_por: string
          factura_recibida_el: string | null
          firmada_el: string | null
          id: string
          nota: string | null
          numero_poliza: string
          pagada_el: string | null
          persona_id: string
          plan: string | null
          prima_total: number
          prima_vence_el: string | null
          producto: string
          renueva_sola: boolean | null
          vigente_desde: string
          vigente_hasta: string
        }
        Insert: {
          anulada_at?: string | null
          anulada_motivo?: string | null
          anulada_por?: string | null
          aseguradora: string
          beneficio_accidente?: number | null
          beneficio_enfermedad?: number | null
          creada_at?: string
          creada_por: string
          factura_recibida_el?: string | null
          firmada_el?: string | null
          id?: string
          nota?: string | null
          numero_poliza: string
          pagada_el?: string | null
          persona_id: string
          plan?: string | null
          prima_total: number
          prima_vence_el?: string | null
          producto: string
          renueva_sola?: boolean | null
          vigente_desde: string
          vigente_hasta: string
        }
        Update: {
          anulada_at?: string | null
          anulada_motivo?: string | null
          anulada_por?: string | null
          aseguradora?: string
          beneficio_accidente?: number | null
          beneficio_enfermedad?: number | null
          creada_at?: string
          creada_por?: string
          factura_recibida_el?: string | null
          firmada_el?: string | null
          id?: string
          nota?: string | null
          numero_poliza?: string
          pagada_el?: string | null
          persona_id?: string
          plan?: string | null
          prima_total?: number
          prima_vence_el?: string | null
          producto?: string
          renueva_sola?: boolean | null
          vigente_desde?: string
          vigente_hasta?: string
        }
        Relationships: [
          {
            foreignKeyName: "polizas_seguro_anulada_por_fkey"
            columns: ["anulada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polizas_seguro_anulada_por_fkey"
            columns: ["anulada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polizas_seguro_creada_por_fkey"
            columns: ["creada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polizas_seguro_creada_por_fkey"
            columns: ["creada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polizas_seguro_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polizas_seguro_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polizas_seguro_producto_fkey"
            columns: ["producto"]
            isOneToOne: false
            referencedRelation: "seguros_tipos"
            referencedColumns: ["clave"]
          },
        ]
      }
      polizas_seguro_archivos: {
        Row: {
          bytes: number
          id: string
          mime: string
          nombre_archivo: string
          poliza_id: string
          retirado_at: string | null
          retirado_motivo: string | null
          retirado_por: string | null
          storage_path: string
          subido_at: string
          subido_por: string
          tipo: string
        }
        Insert: {
          bytes: number
          id?: string
          mime: string
          nombre_archivo: string
          poliza_id: string
          retirado_at?: string | null
          retirado_motivo?: string | null
          retirado_por?: string | null
          storage_path: string
          subido_at?: string
          subido_por: string
          tipo: string
        }
        Update: {
          bytes?: number
          id?: string
          mime?: string
          nombre_archivo?: string
          poliza_id?: string
          retirado_at?: string | null
          retirado_motivo?: string | null
          retirado_por?: string | null
          storage_path?: string
          subido_at?: string
          subido_por?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "polizas_seguro_archivos_poliza_id_fkey"
            columns: ["poliza_id"]
            isOneToOne: false
            referencedRelation: "polizas_seguro"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polizas_seguro_archivos_retirado_por_fkey"
            columns: ["retirado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polizas_seguro_archivos_retirado_por_fkey"
            columns: ["retirado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polizas_seguro_archivos_subido_por_fkey"
            columns: ["subido_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polizas_seguro_archivos_subido_por_fkey"
            columns: ["subido_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      polizas_seguro_eventos: {
        Row: {
          detalle: string
          evento: string
          hecho_at: string
          hecho_por: string
          id: string
          motivo: string | null
          poliza_id: string
        }
        Insert: {
          detalle: string
          evento: string
          hecho_at?: string
          hecho_por: string
          id?: string
          motivo?: string | null
          poliza_id: string
        }
        Update: {
          detalle?: string
          evento?: string
          hecho_at?: string
          hecho_por?: string
          id?: string
          motivo?: string | null
          poliza_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "polizas_seguro_eventos_hecho_por_fkey"
            columns: ["hecho_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polizas_seguro_eventos_hecho_por_fkey"
            columns: ["hecho_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "polizas_seguro_eventos_poliza_id_fkey"
            columns: ["poliza_id"]
            isOneToOne: false
            referencedRelation: "polizas_seguro"
            referencedColumns: ["id"]
          },
        ]
      }
      pruebas: {
        Row: {
          cerrada_at: string | null
          cerrada_fecha: string | null
          cerrada_por: string | null
          creada_at: string
          id: string
          inicio: string
          motivo: string | null
          persona_id: string
          resultado: string
        }
        Insert: {
          cerrada_at?: string | null
          cerrada_fecha?: string | null
          cerrada_por?: string | null
          creada_at?: string
          id?: string
          inicio: string
          motivo?: string | null
          persona_id: string
          resultado?: string
        }
        Update: {
          cerrada_at?: string | null
          cerrada_fecha?: string | null
          cerrada_por?: string | null
          creada_at?: string
          id?: string
          inicio?: string
          motivo?: string | null
          persona_id?: string
          resultado?: string
        }
        Relationships: [
          {
            foreignKeyName: "pruebas_cerrada_por_fkey"
            columns: ["cerrada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pruebas_cerrada_por_fkey"
            columns: ["cerrada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pruebas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pruebas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      renovaciones_decision: {
        Row: {
          borrador_id: string | null
          decision: string | null
          decision_at: string | null
          decision_por: string | null
          id: string
          meses: number
          persona_id: string
          propuesta: boolean | null
          propuesta_at: string | null
          propuesta_motivo: string | null
          propuesta_por: string | null
          vence: string
        }
        Insert: {
          borrador_id?: string | null
          decision?: string | null
          decision_at?: string | null
          decision_por?: string | null
          id?: string
          meses?: number
          persona_id: string
          propuesta?: boolean | null
          propuesta_at?: string | null
          propuesta_motivo?: string | null
          propuesta_por?: string | null
          vence: string
        }
        Update: {
          borrador_id?: string | null
          decision?: string | null
          decision_at?: string | null
          decision_por?: string | null
          id?: string
          meses?: number
          persona_id?: string
          propuesta?: boolean | null
          propuesta_at?: string | null
          propuesta_motivo?: string | null
          propuesta_por?: string | null
          vence?: string
        }
        Relationships: [
          {
            foreignKeyName: "renovaciones_decision_borrador_id_fkey"
            columns: ["borrador_id"]
            isOneToOne: false
            referencedRelation: "contratos_generados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "renovaciones_decision_decision_por_fkey"
            columns: ["decision_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "renovaciones_decision_decision_por_fkey"
            columns: ["decision_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "renovaciones_decision_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "renovaciones_decision_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "renovaciones_decision_propuesta_por_fkey"
            columns: ["propuesta_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "renovaciones_decision_propuesta_por_fkey"
            columns: ["propuesta_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      roles_acceso: {
        Row: {
          archivado_at: string | null
          creado_at: string
          creado_por: string | null
          descripcion: string | null
          es_sistema: boolean
          id: string
          nivel: Database["public"]["Enums"]["rol_usuario"]
          nombre: string
          pantalla_al_entrar: string | null
          version: number
        }
        Insert: {
          archivado_at?: string | null
          creado_at?: string
          creado_por?: string | null
          descripcion?: string | null
          es_sistema?: boolean
          id?: string
          nivel: Database["public"]["Enums"]["rol_usuario"]
          nombre: string
          pantalla_al_entrar?: string | null
          version?: number
        }
        Update: {
          archivado_at?: string | null
          creado_at?: string
          creado_por?: string | null
          descripcion?: string | null
          es_sistema?: boolean
          id?: string
          nivel?: Database["public"]["Enums"]["rol_usuario"]
          nombre?: string
          pantalla_al_entrar?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "roles_acceso_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roles_acceso_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roles_acceso_pantalla_al_entrar_fkey"
            columns: ["pantalla_al_entrar"]
            isOneToOne: false
            referencedRelation: "modulos_panel"
            referencedColumns: ["clave"]
          },
        ]
      }
      roles_acceso_apagados: {
        Row: {
          modulo: string
          rol_id: string
        }
        Insert: {
          modulo: string
          rol_id: string
        }
        Update: {
          modulo?: string
          rol_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "roles_acceso_apagados_modulo_fkey"
            columns: ["modulo"]
            isOneToOne: false
            referencedRelation: "modulos_panel"
            referencedColumns: ["clave"]
          },
          {
            foreignKeyName: "roles_acceso_apagados_rol_id_fkey"
            columns: ["rol_id"]
            isOneToOne: false
            referencedRelation: "roles_acceso"
            referencedColumns: ["id"]
          },
        ]
      }
      roles_acceso_historial: {
        Row: {
          accion: string
          detalle: Json
          hecho_at: string
          hecho_por: string
          id: number
          rol_id: string
        }
        Insert: {
          accion: string
          detalle?: Json
          hecho_at?: string
          hecho_por: string
          id?: never
          rol_id: string
        }
        Update: {
          accion?: string
          detalle?: Json
          hecho_at?: string
          hecho_por?: string
          id?: never
          rol_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "roles_acceso_historial_hecho_por_fkey"
            columns: ["hecho_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roles_acceso_historial_hecho_por_fkey"
            columns: ["hecho_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roles_acceso_historial_rol_id_fkey"
            columns: ["rol_id"]
            isOneToOne: false
            referencedRelation: "roles_acceso"
            referencedColumns: ["id"]
          },
        ]
      }
      roles_acceso_personas: {
        Row: {
          asignado_at: string
          asignado_por: string | null
          persona_id: string
          rol_id: string
        }
        Insert: {
          asignado_at?: string
          asignado_por?: string | null
          persona_id: string
          rol_id: string
        }
        Update: {
          asignado_at?: string
          asignado_por?: string | null
          persona_id?: string
          rol_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "roles_acceso_personas_asignado_por_fkey"
            columns: ["asignado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roles_acceso_personas_asignado_por_fkey"
            columns: ["asignado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roles_acceso_personas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: true
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roles_acceso_personas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: true
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roles_acceso_personas_rol_id_fkey"
            columns: ["rol_id"]
            isOneToOne: false
            referencedRelation: "roles_acceso"
            referencedColumns: ["id"]
          },
        ]
      }
      roles_acceso_recursos_apagados: {
        Row: {
          recurso: string
          rol_id: string
        }
        Insert: {
          recurso: string
          rol_id: string
        }
        Update: {
          recurso?: string
          rol_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "roles_acceso_recursos_apagados_rol_id_fkey"
            columns: ["rol_id"]
            isOneToOne: false
            referencedRelation: "roles_acceso"
            referencedColumns: ["id"]
          },
        ]
      }
      turno_cambios: {
        Row: {
          id: string
          fecha: string
          solicitante_id: string
          companera_id: string
          propuesto_por: string
          pedido_id: string | null
          sol_entrada: string
          sol_salida: string
          comp_entrada: string
          comp_salida: string
          comentario: string | null
          estado: string
          creado_at: string
          contestado_at: string | null
          respuesta_companera: string | null
          resuelto_por: string | null
          resuelto_at: string | null
          respuesta: string | null
        }
        Insert: {
          id?: string
          fecha: string
          solicitante_id: string
          companera_id: string
          propuesto_por: string
          pedido_id?: string | null
          sol_entrada: string
          sol_salida: string
          comp_entrada: string
          comp_salida: string
          comentario?: string | null
          estado?: string
          creado_at?: string
          contestado_at?: string | null
          respuesta_companera?: string | null
          resuelto_por?: string | null
          resuelto_at?: string | null
          respuesta?: string | null
        }
        Update: {
          id?: string
          fecha?: string
          solicitante_id?: string
          companera_id?: string
          propuesto_por?: string
          pedido_id?: string | null
          sol_entrada?: string
          sol_salida?: string
          comp_entrada?: string
          comp_salida?: string
          comentario?: string | null
          estado?: string
          creado_at?: string
          contestado_at?: string | null
          respuesta_companera?: string | null
          resuelto_por?: string | null
          resuelto_at?: string | null
          respuesta?: string | null
        }
        Relationships: []
      }
      turno_pedidos: {
        Row: {
          id: string
          persona_id: string
          fecha: string
          motivo: string
          propuesta: string
          comentario: string | null
          estado: string
          creado_at: string
          resuelto_por: string | null
          resuelto_at: string | null
          resolucion: string | null
          respuesta: string | null
        }
        Insert: {
          id?: string
          persona_id: string
          fecha: string
          motivo: string
          propuesta: string
          comentario?: string | null
          estado?: string
          creado_at?: string
          resuelto_por?: string | null
          resuelto_at?: string | null
          resolucion?: string | null
          respuesta?: string | null
        }
        Update: {
          id?: string
          persona_id?: string
          fecha?: string
          motivo?: string
          propuesta?: string
          comentario?: string | null
          estado?: string
          creado_at?: string
          resuelto_por?: string | null
          resuelto_at?: string | null
          resolucion?: string | null
          respuesta?: string | null
        }
        Relationships: []
      }
      disponibilidades: {
        Row: {
          id: string
          persona_id: string
          sustento: string | null
          tipo: string
          motivo: string | null
          nota: string | null
          vigente_desde: string
          vigente_hasta: string | null
          estado: string
          horario_fijo: boolean
          registrada_por: string
          creada_at: string
          resuelta_por: string | null
          resuelta_at: string | null
          respuesta: string | null
          registro_motivo: string | null
          registro_detalle: string | null
        }
        Insert: {
          id?: string
          persona_id: string
          sustento?: string | null
          tipo: string
          motivo?: string | null
          nota?: string | null
          vigente_desde: string
          vigente_hasta?: string | null
          estado?: string
          horario_fijo?: boolean
          registrada_por: string
          creada_at?: string
          resuelta_por?: string | null
          resuelta_at?: string | null
          respuesta?: string | null
          registro_motivo?: string | null
          registro_detalle?: string | null
        }
        Update: {
          id?: string
          persona_id?: string
          sustento?: string | null
          tipo?: string
          motivo?: string | null
          nota?: string | null
          vigente_desde?: string
          vigente_hasta?: string | null
          estado?: string
          horario_fijo?: boolean
          registrada_por?: string
          creada_at?: string
          resuelta_por?: string | null
          resuelta_at?: string | null
          respuesta?: string | null
          registro_motivo?: string | null
          registro_detalle?: string | null
        }
        Relationships: []
      }
      disponibilidad_bloques: {
        Row: {
          id: string
          disponibilidad_id: string
          dia_semana: number | null
          fecha: string | null
          desde: string | null
          hasta: string | null
          estado: string
        }
        Insert: {
          id?: string
          disponibilidad_id: string
          dia_semana?: number | null
          fecha?: string | null
          desde?: string | null
          hasta?: string | null
          estado: string
        }
        Update: {
          id?: string
          disponibilidad_id?: string
          dia_semana?: number | null
          fecha?: string | null
          desde?: string | null
          hasta?: string | null
          estado?: string
        }
        Relationships: []
      }
      puestos_planificados: {
        Row: {
          creado_por: string
          created_at: string
          desde: string | null
          fecha: string
          hasta: string | null
          id: string
          persona_id: string
        }
        Insert: {
          creado_por: string
          created_at?: string
          desde?: string | null
          fecha: string
          hasta?: string | null
          id?: string
          persona_id: string
        }
        Update: {
          creado_por?: string
          created_at?: string
          desde?: string | null
          fecha?: string
          hasta?: string | null
          id?: string
          persona_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "puestos_planificados_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "puestos_planificados_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "puestos_planificados_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "puestos_planificados_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      push_tokens: {
        Row: {
          activo: boolean
          expo_push_token: string
          id: string
          last_seen_at: string
          persona_id: string
          plataforma: string
        }
        Insert: {
          activo?: boolean
          expo_push_token: string
          id?: string
          last_seen_at?: string
          persona_id: string
          plataforma: string
        }
        Update: {
          activo?: boolean
          expo_push_token?: string
          id?: string
          last_seen_at?: string
          persona_id?: string
          plataforma?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_tokens_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "push_tokens_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      recepciones_cargos: {
        Row: {
          abierto_at: string
          expediente_id: string
          recibido_at: string | null
        }
        Insert: {
          abierto_at?: string
          expediente_id: string
          recibido_at?: string | null
        }
        Update: {
          abierto_at?: string
          expediente_id?: string
          recibido_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recepciones_cargos_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: true
            referencedRelation: "expediente_disciplinario"
            referencedColumns: ["id"]
          },
        ]
      }
      rendimiento_mensual: {
        Row: {
          anio: number
          created_at: string
          etiqueta_codigo: string | null
          mes: number
          nota: string | null
          persona_id: string
          porcentaje: number
          puesto_por: string | null
          updated_at: string
        }
        Insert: {
          anio: number
          created_at?: string
          etiqueta_codigo?: string | null
          mes: number
          nota?: string | null
          persona_id: string
          porcentaje: number
          puesto_por?: string | null
          updated_at?: string
        }
        Update: {
          anio?: number
          created_at?: string
          etiqueta_codigo?: string | null
          mes?: number
          nota?: string | null
          persona_id?: string
          porcentaje?: number
          puesto_por?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rendimiento_mensual_etiqueta_codigo_fkey"
            columns: ["etiqueta_codigo"]
            isOneToOne: false
            referencedRelation: "etiquetas_complemento"
            referencedColumns: ["codigo"]
          },
          {
            foreignKeyName: "rendimiento_mensual_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rendimiento_mensual_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rendimiento_mensual_puesto_por_fkey"
            columns: ["puesto_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rendimiento_mensual_puesto_por_fkey"
            columns: ["puesto_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      reporte_adjuntos: {
        Row: {
          bytes: number | null
          creado_at: string
          id: string
          interno: boolean
          mimetype: string | null
          reporte_id: string
          storage_path: string
          subido_por: string
        }
        Insert: {
          bytes?: number | null
          creado_at?: string
          id?: string
          interno?: boolean
          mimetype?: string | null
          reporte_id: string
          storage_path: string
          subido_por: string
        }
        Update: {
          bytes?: number | null
          creado_at?: string
          id?: string
          interno?: boolean
          mimetype?: string | null
          reporte_id?: string
          storage_path?: string
          subido_por?: string
        }
        Relationships: [
          {
            foreignKeyName: "reporte_adjuntos_reporte_id_fkey"
            columns: ["reporte_id"]
            isOneToOne: false
            referencedRelation: "reportes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reporte_adjuntos_subido_por_fkey"
            columns: ["subido_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reporte_adjuntos_subido_por_fkey"
            columns: ["subido_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      reporte_eventos: {
        Row: {
          at: string
          detalle: Json
          id: string
          por: string | null
          reporte_id: string
          tipo: string
        }
        Insert: {
          at?: string
          detalle?: Json
          id?: string
          por?: string | null
          reporte_id: string
          tipo: string
        }
        Update: {
          at?: string
          detalle?: Json
          id?: string
          por?: string | null
          reporte_id?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "reporte_eventos_por_fkey"
            columns: ["por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reporte_eventos_por_fkey"
            columns: ["por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reporte_eventos_reporte_id_fkey"
            columns: ["reporte_id"]
            isOneToOne: false
            referencedRelation: "reportes"
            referencedColumns: ["id"]
          },
        ]
      }
      reporte_medidas: {
        Row: {
          creada_por: string
          creado_at: string
          cumplida_at: string | null
          id: string
          instruccion: string
          para_persona_id: string
          reporte_id: string
          vigente_hasta: string | null
        }
        Insert: {
          creada_por: string
          creado_at?: string
          cumplida_at?: string | null
          id?: string
          instruccion: string
          para_persona_id: string
          reporte_id: string
          vigente_hasta?: string | null
        }
        Update: {
          creada_por?: string
          creado_at?: string
          cumplida_at?: string | null
          id?: string
          instruccion?: string
          para_persona_id?: string
          reporte_id?: string
          vigente_hasta?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reporte_medidas_creada_por_fkey"
            columns: ["creada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reporte_medidas_creada_por_fkey"
            columns: ["creada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reporte_medidas_para_persona_id_fkey"
            columns: ["para_persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reporte_medidas_para_persona_id_fkey"
            columns: ["para_persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reporte_medidas_reporte_id_fkey"
            columns: ["reporte_id"]
            isOneToOne: false
            referencedRelation: "reportes"
            referencedColumns: ["id"]
          },
        ]
      }
      reporte_mensajes: {
        Row: {
          autor_id: string
          creado_at: string
          id: string
          interno: boolean
          reporte_id: string
          texto: string
        }
        Insert: {
          autor_id: string
          creado_at?: string
          id?: string
          interno?: boolean
          reporte_id: string
          texto: string
        }
        Update: {
          autor_id?: string
          creado_at?: string
          id?: string
          interno?: boolean
          reporte_id?: string
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "reporte_mensajes_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reporte_mensajes_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reporte_mensajes_reporte_id_fkey"
            columns: ["reporte_id"]
            isOneToOne: false
            referencedRelation: "reportes"
            referencedColumns: ["id"]
          },
        ]
      }
      reporte_personas: {
        Row: {
          creado_at: string
          nivel: number
          papel: string
          persona_id: string
          reporte_id: string
          rol: Database["public"]["Enums"]["rol_usuario"] | null
        }
        Insert: {
          creado_at?: string
          nivel?: number
          papel: string
          persona_id: string
          reporte_id: string
          rol?: Database["public"]["Enums"]["rol_usuario"] | null
        }
        Update: {
          creado_at?: string
          nivel?: number
          papel?: string
          persona_id?: string
          reporte_id?: string
          rol?: Database["public"]["Enums"]["rol_usuario"] | null
        }
        Relationships: [
          {
            foreignKeyName: "reporte_personas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reporte_personas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reporte_personas_reporte_id_fkey"
            columns: ["reporte_id"]
            isOneToOne: false
            referencedRelation: "reportes"
            referencedColumns: ["id"]
          },
        ]
      }
      reporte_plazos: {
        Row: {
          anulado_at: string | null
          clave: string
          creado_at: string
          cumplido_at: string | null
          cumplido_por: string | null
          descripcion: string
          desde: string
          duena: string
          id: string
          norma: string
          nota: string | null
          reporte_id: string
          vence_at: string
        }
        Insert: {
          anulado_at?: string | null
          clave: string
          creado_at?: string
          cumplido_at?: string | null
          cumplido_por?: string | null
          descripcion: string
          desde: string
          duena: string
          id?: string
          norma: string
          nota?: string | null
          reporte_id: string
          vence_at: string
        }
        Update: {
          anulado_at?: string | null
          clave?: string
          creado_at?: string
          cumplido_at?: string | null
          cumplido_por?: string | null
          descripcion?: string
          desde?: string
          duena?: string
          id?: string
          norma?: string
          nota?: string | null
          reporte_id?: string
          vence_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reporte_plazos_cumplido_por_fkey"
            columns: ["cumplido_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reporte_plazos_cumplido_por_fkey"
            columns: ["cumplido_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reporte_plazos_reporte_id_fkey"
            columns: ["reporte_id"]
            isOneToOne: false
            referencedRelation: "reportes"
            referencedColumns: ["id"]
          },
        ]
      }
      reportes: {
        Row: {
          autor_id: string
          cerrado_at: string | null
          cierre_resultado: string | null
          cierre_texto: string | null
          codigo: string
          creado_at: string
          espera: string | null
          estado: string
          expediente_id: string | null
          fecha_hecho: string
          gestiona: string | null
          id: string
          nivel: number
          primera_vez: boolean | null
          relato: string
          sede_id: string
          ticket: string | null
          tipo: string
          urgente: boolean
          via: string
          ya_conversado: string | null
        }
        Insert: {
          autor_id: string
          cerrado_at?: string | null
          cierre_resultado?: string | null
          cierre_texto?: string | null
          codigo?: string
          creado_at?: string
          espera?: string | null
          estado?: string
          expediente_id?: string | null
          fecha_hecho: string
          gestiona?: string | null
          id?: string
          nivel?: number
          primera_vez?: boolean | null
          relato: string
          sede_id: string
          ticket?: string | null
          tipo: string
          urgente?: boolean
          via: string
          ya_conversado?: string | null
        }
        Update: {
          autor_id?: string
          cerrado_at?: string | null
          cierre_resultado?: string | null
          cierre_texto?: string | null
          codigo?: string
          creado_at?: string
          espera?: string | null
          estado?: string
          expediente_id?: string | null
          fecha_hecho?: string
          gestiona?: string | null
          id?: string
          nivel?: number
          primera_vez?: boolean | null
          relato?: string
          sede_id?: string
          ticket?: string | null
          tipo?: string
          urgente?: boolean
          via?: string
          ya_conversado?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reportes_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reportes_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reportes_expediente_id_fkey"
            columns: ["expediente_id"]
            isOneToOne: false
            referencedRelation: "expediente_disciplinario"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reportes_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      reversas_pago: {
        Row: {
          grupo: string | null
          id: string
          motivo: string
          pagado_at_previo: string | null
          periodo_id: string
          revertido_at: string
          revertido_por: string | null
          tipo: string
        }
        Insert: {
          grupo?: string | null
          id?: string
          motivo: string
          pagado_at_previo?: string | null
          periodo_id: string
          revertido_at?: string
          revertido_por?: string | null
          tipo?: string
        }
        Update: {
          grupo?: string | null
          id?: string
          motivo?: string
          pagado_at_previo?: string | null
          periodo_id?: string
          revertido_at?: string
          revertido_por?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "reversas_pago_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "periodos_planilla"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reversas_pago_revertido_por_fkey"
            columns: ["revertido_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reversas_pago_revertido_por_fkey"
            columns: ["revertido_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      revisiones_pedidas: {
        Row: {
          atendida_at: string | null
          atendida_por: string | null
          comentario: string
          fecha: string
          id: string
          pedida_at: string
          persona_id: string
          respuesta: string | null
        }
        Insert: {
          atendida_at?: string | null
          atendida_por?: string | null
          comentario: string
          fecha: string
          id?: string
          pedida_at?: string
          persona_id: string
          respuesta?: string | null
        }
        Update: {
          atendida_at?: string | null
          atendida_por?: string | null
          comentario?: string
          fecha?: string
          id?: string
          pedida_at?: string
          persona_id?: string
          respuesta?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "revisiones_pedidas_atendida_por_fkey"
            columns: ["atendida_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revisiones_pedidas_atendida_por_fkey"
            columns: ["atendida_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revisiones_pedidas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revisiones_pedidas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      sedes: {
        Row: {
          activa: boolean
          ciudad: string | null
          codigo: string
          id: string
          nombre: string
          tipo: string
        }
        Insert: {
          activa?: boolean
          ciudad?: string | null
          codigo: string
          id?: string
          nombre: string
          tipo?: string
        }
        Update: {
          activa?: boolean
          ciudad?: string | null
          codigo?: string
          id?: string
          nombre?: string
          tipo?: string
        }
        Relationships: []
      }
      seguimiento_planilla_por_solicitud: {
        Row: {
          campo: string
          creada_at: string
          descripcion: string
          estado: string
          id: string
          nota: string | null
          persona_id: string
          resuelta_at: string | null
          resuelta_por: string | null
          solicitud_id: string
        }
        Insert: {
          campo: string
          creada_at?: string
          descripcion: string
          estado?: string
          id?: string
          nota?: string | null
          persona_id: string
          resuelta_at?: string | null
          resuelta_por?: string | null
          solicitud_id: string
        }
        Update: {
          campo?: string
          creada_at?: string
          descripcion?: string
          estado?: string
          id?: string
          nota?: string | null
          persona_id?: string
          resuelta_at?: string | null
          resuelta_por?: string | null
          solicitud_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "seguimiento_planilla_por_solicitud_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seguimiento_planilla_por_solicitud_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seguimiento_planilla_por_solicitud_resuelta_por_fkey"
            columns: ["resuelta_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seguimiento_planilla_por_solicitud_resuelta_por_fkey"
            columns: ["resuelta_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seguimiento_planilla_por_solicitud_solicitud_id_fkey"
            columns: ["solicitud_id"]
            isOneToOne: true
            referencedRelation: "solicitudes_cambio_perfil"
            referencedColumns: ["id"]
          },
        ]
      }
      seguros_asignaciones: {
        Row: {
          cerrada_motivo: string | null
          cerrada_por: string | null
          creada_at: string
          creada_por: string
          desde: string
          hasta: string | null
          id: string
          motivo: string
          persona_id: string
          tipo: string
        }
        Insert: {
          cerrada_motivo?: string | null
          cerrada_por?: string | null
          creada_at?: string
          creada_por: string
          desde: string
          hasta?: string | null
          id?: string
          motivo: string
          persona_id: string
          tipo: string
        }
        Update: {
          cerrada_motivo?: string | null
          cerrada_por?: string | null
          creada_at?: string
          creada_por?: string
          desde?: string
          hasta?: string | null
          id?: string
          motivo?: string
          persona_id?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "seguros_asignaciones_cerrada_por_fkey"
            columns: ["cerrada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seguros_asignaciones_cerrada_por_fkey"
            columns: ["cerrada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seguros_asignaciones_creada_por_fkey"
            columns: ["creada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seguros_asignaciones_creada_por_fkey"
            columns: ["creada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seguros_asignaciones_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seguros_asignaciones_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seguros_asignaciones_tipo_fkey"
            columns: ["tipo"]
            isOneToOne: false
            referencedRelation: "seguros_tipos"
            referencedColumns: ["clave"]
          },
        ]
      }
      seguros_cambios: {
        Row: {
          a_tipo: string | null
          alta_hecha_el: string | null
          alta_hecha_por: string | null
          alta_nota: string | null
          baja_hecha_el: string | null
          baja_hecha_por: string | null
          baja_nota: string | null
          creado_at: string
          de_tipo: string | null
          detalle: string | null
          fecha: string
          id: string
          origen: string
          persona_id: string
          vinculo_antes: string | null
          vinculo_despues: string | null
        }
        Insert: {
          a_tipo?: string | null
          alta_hecha_el?: string | null
          alta_hecha_por?: string | null
          alta_nota?: string | null
          baja_hecha_el?: string | null
          baja_hecha_por?: string | null
          baja_nota?: string | null
          creado_at?: string
          de_tipo?: string | null
          detalle?: string | null
          fecha: string
          id?: string
          origen: string
          persona_id: string
          vinculo_antes?: string | null
          vinculo_despues?: string | null
        }
        Update: {
          a_tipo?: string | null
          alta_hecha_el?: string | null
          alta_hecha_por?: string | null
          alta_nota?: string | null
          baja_hecha_el?: string | null
          baja_hecha_por?: string | null
          baja_nota?: string | null
          creado_at?: string
          de_tipo?: string | null
          detalle?: string | null
          fecha?: string
          id?: string
          origen?: string
          persona_id?: string
          vinculo_antes?: string | null
          vinculo_despues?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "seguros_cambios_a_tipo_fkey"
            columns: ["a_tipo"]
            isOneToOne: false
            referencedRelation: "seguros_tipos"
            referencedColumns: ["clave"]
          },
          {
            foreignKeyName: "seguros_cambios_alta_hecha_por_fkey"
            columns: ["alta_hecha_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seguros_cambios_alta_hecha_por_fkey"
            columns: ["alta_hecha_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seguros_cambios_baja_hecha_por_fkey"
            columns: ["baja_hecha_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seguros_cambios_baja_hecha_por_fkey"
            columns: ["baja_hecha_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seguros_cambios_de_tipo_fkey"
            columns: ["de_tipo"]
            isOneToOne: false
            referencedRelation: "seguros_tipos"
            referencedColumns: ["clave"]
          },
          {
            foreignKeyName: "seguros_cambios_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seguros_cambios_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      seguros_tipos: {
        Row: {
          activo: boolean
          aplica_a_vinculos: string[]
          archivado_at: string | null
          archivado_motivo: string | null
          archivado_por: string | null
          clave: string
          con_poliza: boolean
          creado_at: string
          creado_por: string | null
          de_sistema: boolean
          descripcion: string | null
          nombre: string
          principal: boolean
          texto_alta: string | null
          texto_baja: string | null
        }
        Insert: {
          activo?: boolean
          aplica_a_vinculos?: string[]
          archivado_at?: string | null
          archivado_motivo?: string | null
          archivado_por?: string | null
          clave: string
          con_poliza: boolean
          creado_at?: string
          creado_por?: string | null
          de_sistema?: boolean
          descripcion?: string | null
          nombre: string
          principal: boolean
          texto_alta?: string | null
          texto_baja?: string | null
        }
        Update: {
          activo?: boolean
          aplica_a_vinculos?: string[]
          archivado_at?: string | null
          archivado_motivo?: string | null
          archivado_por?: string | null
          clave?: string
          con_poliza?: boolean
          creado_at?: string
          creado_por?: string | null
          de_sistema?: boolean
          descripcion?: string | null
          nombre?: string
          principal?: boolean
          texto_alta?: string | null
          texto_baja?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "seguros_tipos_archivado_por_fkey"
            columns: ["archivado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seguros_tipos_archivado_por_fkey"
            columns: ["archivado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seguros_tipos_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seguros_tipos_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      solicitudes_cambio_perfil: {
        Row: {
          campo: string
          creada_at: string
          estado: string
          id: string
          motivo: string | null
          persona_id: string
          resuelta_at: string | null
          resuelta_por: string | null
          rutas_adjuntas: string[]
          valor_anterior: Json
          valor_propuesto: Json
        }
        Insert: {
          campo: string
          creada_at?: string
          estado?: string
          id?: string
          motivo?: string | null
          persona_id: string
          resuelta_at?: string | null
          resuelta_por?: string | null
          rutas_adjuntas?: string[]
          valor_anterior: Json
          valor_propuesto: Json
        }
        Update: {
          campo?: string
          creada_at?: string
          estado?: string
          id?: string
          motivo?: string | null
          persona_id?: string
          resuelta_at?: string | null
          resuelta_por?: string | null
          rutas_adjuntas?: string[]
          valor_anterior?: Json
          valor_propuesto?: Json
        }
        Relationships: [
          {
            foreignKeyName: "solicitudes_cambio_perfil_campo_fkey"
            columns: ["campo"]
            isOneToOne: false
            referencedRelation: "catalogo_campos_perfil"
            referencedColumns: ["campo"]
          },
          {
            foreignKeyName: "solicitudes_cambio_perfil_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_cambio_perfil_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_cambio_perfil_resuelta_por_fkey"
            columns: ["resuelta_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_cambio_perfil_resuelta_por_fkey"
            columns: ["resuelta_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      solicitudes_vacaciones: {
        Row: {
          ausencia_id: string | null
          comentario: string | null
          estado: string
          fecha_fin: string
          fecha_inicio: string
          id: string
          pedida_at: string
          persona_id: string
          respuesta: string | null
          resuelta_at: string | null
          resuelta_por: string | null
        }
        Insert: {
          ausencia_id?: string | null
          comentario?: string | null
          estado?: string
          fecha_fin: string
          fecha_inicio: string
          id?: string
          pedida_at?: string
          persona_id: string
          respuesta?: string | null
          resuelta_at?: string | null
          resuelta_por?: string | null
        }
        Update: {
          ausencia_id?: string | null
          comentario?: string | null
          estado?: string
          fecha_fin?: string
          fecha_inicio?: string
          id?: string
          pedida_at?: string
          persona_id?: string
          respuesta?: string | null
          resuelta_at?: string | null
          resuelta_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "solicitudes_vacaciones_ausencia_id_fkey"
            columns: ["ausencia_id"]
            isOneToOne: false
            referencedRelation: "ausencias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_vacaciones_ausencia_id_fkey"
            columns: ["ausencia_id"]
            isOneToOne: false
            referencedRelation: "justificaciones_asistencia"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_vacaciones_ausencia_id_fkey"
            columns: ["ausencia_id"]
            isOneToOne: false
            referencedRelation: "vacaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_vacaciones_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_vacaciones_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_vacaciones_resuelta_por_fkey"
            columns: ["resuelta_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitudes_vacaciones_resuelta_por_fkey"
            columns: ["resuelta_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      tardanzas_justificadas: {
        Row: {
          creado_at: string
          creado_por: string
          fecha: string
          id: string
          motivo: string
          observacion: string | null
          persona_id: string
        }
        Insert: {
          creado_at?: string
          creado_por: string
          fecha: string
          id?: string
          motivo: string
          observacion?: string | null
          persona_id: string
        }
        Update: {
          creado_at?: string
          creado_por?: string
          fecha?: string
          id?: string
          motivo?: string
          observacion?: string | null
          persona_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tardanzas_justificadas_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tardanzas_justificadas_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tardanzas_justificadas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tardanzas_justificadas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      tarifas_hora: {
        Row: {
          creado_por: string | null
          created_at: string
          id: string
          nota: string | null
          persona_id: string
          tarifa_hora_soles: number
          vigente_desde: string
          vigente_hasta: string | null
        }
        Insert: {
          creado_por?: string | null
          created_at?: string
          id?: string
          nota?: string | null
          persona_id: string
          tarifa_hora_soles: number
          vigente_desde: string
          vigente_hasta?: string | null
        }
        Update: {
          creado_por?: string | null
          created_at?: string
          id?: string
          nota?: string | null
          persona_id?: string
          tarifa_hora_soles?: number
          vigente_desde?: string
          vigente_hasta?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tarifas_hora_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarifas_hora_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarifas_hora_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarifas_hora_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      tasas_pension: {
        Row: {
          aporte: number
          comision: number
          created_at: string
          grava_subsidio: boolean
          id: string
          nombre: string
          nota: string | null
          prima: number
          regimen: string
          vigente_desde: string
          vigente_hasta: string | null
        }
        Insert: {
          aporte: number
          comision?: number
          created_at?: string
          grava_subsidio?: boolean
          id?: string
          nombre: string
          nota?: string | null
          prima?: number
          regimen: string
          vigente_desde: string
          vigente_hasta?: string | null
        }
        Update: {
          aporte?: number
          comision?: number
          created_at?: string
          grava_subsidio?: boolean
          id?: string
          nombre?: string
          nota?: string | null
          prima?: number
          regimen?: string
          vigente_desde?: string
          vigente_hasta?: string | null
        }
        Relationships: []
      }
      terminales: {
        Row: {
          activo: boolean
          auth_user_id: string | null
          id: string
          nombre_dispositivo: string
          requiere_pin: boolean
          sede_id: string
          ultimo_visto_at: string | null
        }
        Insert: {
          activo?: boolean
          auth_user_id?: string | null
          id?: string
          nombre_dispositivo: string
          requiere_pin?: boolean
          sede_id: string
          ultimo_visto_at?: string | null
        }
        Update: {
          activo?: boolean
          auth_user_id?: string | null
          id?: string
          nombre_dispositivo?: string
          requiere_pin?: boolean
          sede_id?: string
          ultimo_visto_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "terminales_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
      tipos_ausencia: {
        Row: {
          activo: boolean
          alerta_desde: number | null
          codigo: string
          descuenta_vacaciones: boolean
          nombre: string
          orden: number
          paga: boolean
          requiere_aprobacion: boolean
          requiere_documento: boolean
          ventana_alerta_dias: number | null
        }
        Insert: {
          activo?: boolean
          alerta_desde?: number | null
          codigo: string
          descuenta_vacaciones?: boolean
          nombre: string
          orden?: number
          paga?: boolean
          requiere_aprobacion?: boolean
          requiere_documento?: boolean
          ventana_alerta_dias?: number | null
        }
        Update: {
          activo?: boolean
          alerta_desde?: number | null
          codigo?: string
          descuenta_vacaciones?: boolean
          nombre?: string
          orden?: number
          paga?: boolean
          requiere_aprobacion?: boolean
          requiere_documento?: boolean
          ventana_alerta_dias?: number | null
        }
        Relationships: []
      }
      topes_educacion_rango: {
        Row: {
          actualizado_at: string
          rango: string
          tope_mensual: number
        }
        Insert: {
          actualizado_at?: string
          rango: string
          tope_mensual: number
        }
        Update: {
          actualizado_at?: string
          rango?: string
          tope_mensual?: number
        }
        Relationships: []
      }
      turnos: {
        Row: {
          creado_por: string | null
          created_at: string | null
          es_descanso: boolean
          fecha: string
          hora_entrada: string | null
          hora_salida: string | null
          id: string
          origen: string
          persona_id: string
        }
        Insert: {
          creado_por?: string | null
          created_at?: string | null
          es_descanso?: boolean
          fecha: string
          hora_entrada?: string | null
          hora_salida?: string | null
          id?: string
          origen?: string
          persona_id: string
        }
        Update: {
          creado_por?: string | null
          created_at?: string | null
          es_descanso?: boolean
          fecha?: string
          hora_entrada?: string | null
          hora_salida?: string | null
          id?: string
          origen?: string
          persona_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "turnos_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "turnos_creado_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "turnos_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "turnos_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      turnos_borrador_dias: {
        Row: {
          borrador_id: string
          entrada: string | null
          fecha: string
          persona_id: string
          salida: string | null
        }
        Insert: {
          borrador_id: string
          entrada?: string | null
          fecha: string
          persona_id: string
          salida?: string | null
        }
        Update: {
          borrador_id?: string
          entrada?: string | null
          fecha?: string
          persona_id?: string
          salida?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "turnos_borrador_dias_borrador_id_fkey"
            columns: ["borrador_id"]
            isOneToOne: false
            referencedRelation: "turnos_borradores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "turnos_borrador_dias_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
        ]
      }
      turnos_borrador_notas: {
        Row: {
          borrador_id: string
          nota: string
          persona_id: string
        }
        Insert: {
          borrador_id: string
          nota: string
          persona_id: string
        }
        Update: {
          borrador_id?: string
          nota?: string
          persona_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "turnos_borrador_notas_borrador_id_fkey"
            columns: ["borrador_id"]
            isOneToOne: false
            referencedRelation: "turnos_borradores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "turnos_borrador_notas_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
        ]
      }
      turnos_borradores: {
        Row: {
          actualizado_at: string
          actualizado_por: string | null
          creado_at: string
          creado_por: string | null
          descartado_at: string | null
          descartado_por: string | null
          id: string
          lunes: string
          origen: string
          publicado_at: string | null
          publicado_por: string | null
          sede_id: string
        }
        Insert: {
          actualizado_at?: string
          actualizado_por?: string | null
          creado_at?: string
          creado_por?: string | null
          descartado_at?: string | null
          descartado_por?: string | null
          id?: string
          lunes: string
          origen?: string
          publicado_at?: string | null
          publicado_por?: string | null
          sede_id: string
        }
        Update: {
          actualizado_at?: string
          actualizado_por?: string | null
          creado_at?: string
          creado_por?: string | null
          descartado_at?: string | null
          descartado_por?: string | null
          id?: string
          lunes?: string
          origen?: string
          publicado_at?: string | null
          publicado_por?: string | null
          sede_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "turnos_borradores_sede_id_fkey"
            columns: ["sede_id"]
            isOneToOne: false
            referencedRelation: "sedes"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      justificaciones_asistencia: {
        Row: {
          creado_at: string | null
          creado_por: string | null
          fecha: string | null
          id: string | null
          motivo: string | null
          observacion: string | null
          persona_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ausencias_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ausencias_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ausencias_registrada_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ausencias_registrada_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ausencias_tipo_fkey"
            columns: ["motivo"]
            isOneToOne: false
            referencedRelation: "tipos_ausencia"
            referencedColumns: ["codigo"]
          },
        ]
      }
      terminal_roster: {
        Row: {
          apellidos: string | null
          foto_url: string | null
          id: string | null
          nombres: string | null
          prueba_dias: number | null
          prueba_plazo: number | null
          sede_codigo: string | null
          sede_nombre: string | null
        }
        Relationships: []
      }
      v_planilla_pagada: {
        Row: {
          aporte_essalud: number | null
          area_codigo: string | null
          asignacion_familiar: number | null
          bonos: number | null
          congelada_at: string | null
          congelada_por: string | null
          costo_total: number | null
          descuento_pension: number | null
          descuentos: number | null
          dias_trabajados: number | null
          fila: Json | null
          grupo: string | null
          horas_mes: number | null
          monto_descanso_semanal: number | null
          monto_educacion: number | null
          monto_feriados: number | null
          monto_movilidad: number | null
          monto_plus: number | null
          monto_sobretiempo: number | null
          nombre: string | null
          origen: string | null
          pago_base: number | null
          periodo_id: string | null
          persona_id: string | null
          provision_bonif_extraordinaria: number | null
          provision_cts: number | null
          provision_gratificacion: number | null
          provision_total: number | null
          provision_vacaciones: number | null
          rango: string | null
          retencion_4ta: number | null
          salario_ref: number | null
          sede_codigo: string | null
          total: number | null
          version: number | null
        }
        Insert: {
          aporte_essalud?: number | null
          area_codigo?: string | null
          asignacion_familiar?: number | null
          bonos?: number | null
          congelada_at?: string | null
          congelada_por?: string | null
          costo_total?: number | null
          descuento_pension?: number | null
          descuentos?: number | null
          dias_trabajados?: number | null
          fila?: Json | null
          grupo?: string | null
          horas_mes?: number | null
          monto_descanso_semanal?: number | null
          monto_educacion?: number | null
          monto_feriados?: number | null
          monto_movilidad?: number | null
          monto_plus?: number | null
          monto_sobretiempo?: number | null
          nombre?: string | null
          origen?: string | null
          pago_base?: number | null
          periodo_id?: string | null
          persona_id?: string | null
          provision_bonif_extraordinaria?: number | null
          provision_cts?: number | null
          provision_gratificacion?: number | null
          provision_total?: number | null
          provision_vacaciones?: number | null
          rango?: string | null
          retencion_4ta?: number | null
          salario_ref?: number | null
          sede_codigo?: string | null
          total?: number | null
          version?: number | null
        }
        Update: {
          aporte_essalud?: number | null
          area_codigo?: string | null
          asignacion_familiar?: number | null
          bonos?: number | null
          congelada_at?: string | null
          congelada_por?: string | null
          costo_total?: number | null
          descuento_pension?: number | null
          descuentos?: number | null
          dias_trabajados?: number | null
          fila?: Json | null
          grupo?: string | null
          horas_mes?: number | null
          monto_descanso_semanal?: number | null
          monto_educacion?: number | null
          monto_feriados?: number | null
          monto_movilidad?: number | null
          monto_plus?: number | null
          monto_sobretiempo?: number | null
          nombre?: string | null
          origen?: string | null
          pago_base?: number | null
          periodo_id?: string | null
          persona_id?: string | null
          provision_bonif_extraordinaria?: number | null
          provision_cts?: number | null
          provision_gratificacion?: number | null
          provision_total?: number | null
          provision_vacaciones?: number | null
          rango?: string | null
          retencion_4ta?: number | null
          salario_ref?: number | null
          sede_codigo?: string | null
          total?: number | null
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "planilla_pagada_detalle_congelada_por_fkey"
            columns: ["congelada_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planilla_pagada_detalle_congelada_por_fkey"
            columns: ["congelada_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planilla_pagada_detalle_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "periodos_planilla"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planilla_pagada_detalle_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planilla_pagada_detalle_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
      vacaciones: {
        Row: {
          creado_at: string | null
          creado_por: string | null
          fecha_fin: string | null
          fecha_inicio: string | null
          id: string | null
          observacion: string | null
          persona_id: string | null
        }
        Insert: {
          creado_at?: string | null
          creado_por?: string | null
          fecha_fin?: string | null
          fecha_inicio?: string | null
          id?: string | null
          observacion?: string | null
          persona_id?: string | null
        }
        Update: {
          creado_at?: string | null
          creado_por?: string | null
          fecha_fin?: string | null
          fecha_inicio?: string | null
          id?: string | null
          observacion?: string | null
          persona_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ausencias_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ausencias_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ausencias_registrada_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ausencias_registrada_por_fkey"
            columns: ["creado_por"]
            isOneToOne: false
            referencedRelation: "terminal_roster"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      fn_aceptar_incidencia: {
        Args: {
          p_fecha: string | null
          p_nota?: string | null
          p_persona_id: string | null
          p_tipo: string | null
          p_valor?: number | null
        }
        Returns: undefined
      }
      fn_aceptar_terminos: {
        Args: { p_modulo: string | null; p_texto: string | null; p_version: number | null }
        Returns: boolean
      }
      fn_acta_descanso: { Args: { p_referencia: string | null }; Returns: string }
      fn_acta_descanso_ubicacion: {
        Args: { p_referencia: string | null }
        Returns: {
          dataurl: string
          storage_path: string
        }[]
      }
      fn_actas_descanso: {
        Args: never
        Returns: {
          actualizado: string
          archivo_nombre: string
          peso_kb: number
          referencia: string
          registros: number
          tiene_archivo: boolean
        }[]
      }
      fn_actualizar_foto_perfil: {
        Args: { p_foto_url: string | null; p_persona_id: string | null }
        Returns: undefined
      }
      fn_acusar_documento: {
        Args: { p_documento_id: string | null; p_nombre_declarado: string | null }
        Returns: undefined
      }
      fn_acusar_politica_salarial: { Args: { p_nombre: string | null }; Returns: Json }
      fn_acuses_documento: {
        Args: { p_documento_id: string | null }
        Returns: {
          acusado_at: string
          nombre: string
          persona_id: string
          sede: string
          tiene_cuenta: boolean
          via: string
        }[]
      }
      fn_acuses_politica_salarial: {
        Args: { p_version?: number | null }
        Returns: Json
      }
      fn_agregar_marcaje: {
        Args: {
          p_motivo: string | null
          p_motivo_otro?: string | null
          p_persona_id: string | null
          p_tipo: Database["public"]["Enums"]["tipo_marca"] | null
          p_ts: string | null
        }
        Returns: {
          anulada_at: string | null
          anulada_motivo: string | null
          anulada_por: string | null
          client_uuid: string
          confirmo_sin_refrigerio: boolean | null
          estado_revision: Database["public"]["Enums"]["estado_revision"]
          fecha_jornada: string | null
          id: string
          motivo_otro: string | null
          origen: Database["public"]["Enums"]["origen_marca"]
          persona_id: string
          sede_id: string
          server_received_at: string
          terminal_id: string | null
          timestamp_marca: string
          tipo: Database["public"]["Enums"]["tipo_marca"]
        }
        SetofOptions: {
          from: "*"
          to: "marcajes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_agregar_movimiento: {
        Args: {
          p_categoria?: string | null
          p_concepto: string | null
          p_monto: number | null
          p_periodo_id: string | null
          p_periodo_origen_id?: string | null
          p_persona_id: string | null
          p_tipo: string | null
        }
        Returns: undefined
      }
      fn_ahora_servidor: { Args: never; Returns: string }
      fn_alerta_despachable: {
        Args: {
          p_created_at: string | null
          p_estado: string | null
          p_intentos: number | null
          p_procesando_desde: string | null
        }
        Returns: boolean
      }
      fn_alertas_despacho_resumen: { Args: never; Returns: Json }
      fn_alertas_email_pendientes: {
        Args: never
        Returns: {
          alerta_id: string
          destinatarios: string[]
          destinatarios_nombres: string[]
          estado_previo: string
          intentos: number
          payload: Json
          persona_nombre: string
          sede_codigo: string
          tipo: string
        }[]
      }
      fn_alertas_reservar: { Args: { p_id: string | null }; Returns: boolean }
      fn_alertas_resolver_fallidas: {
        Args: { p_ejecutar?: boolean | null }
        Returns: Json
      }
      fn_anular_anuncio: { Args: { p_id: string | null }; Returns: undefined }
      fn_anular_ausencia: {
        Args: { p_id: string | null; p_motivo: string | null }
        Returns: undefined
      }
      fn_anular_marcaje: {
        Args: { p_marcaje_id: string | null; p_motivo: string | null }
        Returns: {
          anulada_at: string | null
          anulada_motivo: string | null
          anulada_por: string | null
          client_uuid: string
          confirmo_sin_refrigerio: boolean | null
          estado_revision: Database["public"]["Enums"]["estado_revision"]
          fecha_jornada: string | null
          id: string
          motivo_otro: string | null
          origen: Database["public"]["Enums"]["origen_marca"]
          persona_id: string
          sede_id: string
          server_received_at: string
          terminal_id: string | null
          timestamp_marca: string
          tipo: Database["public"]["Enums"]["tipo_marca"]
        }
        SetofOptions: {
          from: "*"
          to: "marcajes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_anular_meta_cobertura: {
        Args: { p_periodo_id: string }
        Returns: undefined
      }
      fn_anuncios_vigentes: {
        Args: { p_incluir_anulados?: boolean | null }
        Returns: {
          anulado_at: string
          cuerpo: string
          id: string
          mi_leido_at: string
          publicado_at: string
          publicado_por_nombre: string
          sede_codigo: string
          sede_id: string
          titulo: string
          total_lectores: number
          estado: string
          audiencia_descripcion: string
          audiencia_total: number
        }[]
      }
      fn_anuncio_publicar_borrador: {
        Args: { p_cuerpo?: string | null; p_id: string | null; p_titulo?: string | null }
        Returns: undefined
      }
      fn_aplicar_cambio_perfil: {
        Args: { p_solicitud_id: string | null }
        Returns: undefined
      }
      fn_aprobar_ausencia: { Args: { p_id: string | null }; Returns: undefined }
      fn_archivo_empresa: {
        Args: never
        Returns: {
          bytes: number
          entidad: string
          estado: string
          fecha_documento: string
          id: string
          mime: string
          nombre_archivo: string
          nota: string
          numero: string
          reemplaza_a: string
          reemplazada_por: string
          retirado_at: string
          retirado_motivo: string
          retirado_por_nombre: string
          sede_id: string
          sede_nombre: string
          storage_path: string
          subido_at: string
          subido_por_nombre: string
          titulo: string
          vence_el: string
        }[]
      }
      fn_archivo_libre: { Args: { p_path: string | null }; Returns: boolean }
      fn_archivo_retirar: {
        Args: { p_id: string | null; p_motivo: string | null }
        Returns: undefined
      }
      fn_archivo_subir: {
        Args: {
          p_entidad: string | null
          p_fecha_documento: string | null
          p_nombre_archivo: string | null
          p_nota: string | null
          p_numero: string | null
          p_reemplaza_a?: string | null
          p_sede_id: string | null
          p_storage_path: string | null
          p_titulo: string | null
          p_vence_el: string | null
        }
        Returns: string
      }
      fn_area_activa: {
        Args: { p_activa: boolean | null; p_codigo: string | null }
        Returns: undefined
      }
      fn_areas: { Args: never; Returns: Json }
      fn_atender_revision: {
        Args: { p_id: string | null; p_respuesta: string | null }
        Returns: undefined
      }
      fn_atender_revision_contrato: {
        Args: { p_id: string | null; p_respuesta: string | null }
        Returns: undefined
      }
      fn_atender_revision_movilidad: {
        Args: { p_id: string | null; p_respuesta: string | null }
        Returns: undefined
      }
      fn_asistencia_serie: {
        Args: { p_desde: string | null; p_hasta: string | null; p_sede_id?: string | null }
        Returns: {
          dia_semana: number
          dias_trabajados: number
          faltas: number
          offsets: number[]
          sede_codigo: string
          semana: string
        }[]
      }
      fn_ausencia_adjuntar_certificado: {
        Args: { p_ausencia_id: string | null; p_storage_path: string | null }
        Returns: undefined
      }
      fn_ausencia_dias_con_jornada: {
        Args: {
          p_fecha_fin: string | null
          p_fecha_inicio: string | null
          p_persona_id: string | null
        }
        Returns: {
          fecha: string
          horas_trabajadas: number
        }[]
      }
      fn_ausencias: {
        Args: { p_desde: string | null; p_hasta: string | null; p_persona_id?: string | null }
        Returns: {
          anulada: boolean
          anulada_motivo: string
          aprobada: boolean
          dias: number
          doc_colegiatura: string
          doc_fecha: string
          doc_profesional: string
          fecha_fin: string
          fecha_inicio: string
          id: string
          motivo: string
          nombre: string
          paga: boolean
          persona_id: string
          registrada_at: string
          registrada_por_nombre: string
          registrada_tarde: boolean
          requiere_aprobacion: boolean
          sede: string
          tipo: string
          tipo_nombre: string
        }[]
      }
      fn_ausencias_alerta: {
        Args: { p_persona_id?: string | null }
        Returns: {
          nombre: string
          persona_id: string
          tipo: string
          tipo_nombre: string
          umbral: number
          veces: number
          ventana_dias: number
        }[]
      }
      fn_ausencias_resumen: {
        Args: { p_desde: string | null; p_hasta: string | null }
        Returns: {
          dias_no_pagados: number
          dias_pagados: number
          dias_total: number
          persona_id: string
          por_tipo: Json
          registros: number
        }[]
      }
      fn_ausencias_subsidio: {
        Args: { p_anio?: number | null }
        Returns: {
          avisar_desde: number
          con_certificado: number
          dias_calendario: number
          dias_para_el_umbral: number
          hay_que_avisar: boolean
          nombre: string
          persona_id: string
          sin_certificado: number
          umbral: number
        }[]
      }
      fn_auto_cierre: { Args: never; Returns: number }
      fn_avisos_vinculo: {
        Args: never
        Returns: {
          aviso: string
          cumple_el_mes: string
          dias: number
          fecha_ingreso: string
          persona: string
          persona_id: string
          sede: string
          tipo_vinculo: string
          ya_devenga: boolean
        }[]
      }
      fn_bandeja_marcar_visto: {
        Args: { p_item_id: string | null; p_tipo_item: string | null }
        Returns: undefined
      }
      fn_beneficio_ya_depositado: {
        Args: { p_anio: number | null; p_persona_id: string | null; p_ventana: string | null }
        Returns: number
      }
      fn_boleta_anulaciones: {
        Args: { p_boleta_id: string | null }
        Returns: {
          anulada_at: string
          anulada_por: string
          estado_previo: string
          id: string
          motivo: string
          restablecible_hasta: string
          restablecida_at: string
          restablecida_por: string
        }[]
      }
      fn_boleta_anular: {
        Args: { p_boleta_id: string | null; p_motivo: string | null }
        Returns: undefined
      }
      fn_boleta_archivo_libre: { Args: { p_path: string | null }; Returns: boolean }
      fn_boleta_confirmar_recibo: {
        Args: { p_version_id: string | null }
        Returns: undefined
      }
      fn_boleta_constancia: {
        Args: { p_version_id: string | null }
        Returns: {
          firma: string
          recibida_at: string
          version_id: string
          vista_at: string
        }[]
      }
      fn_boleta_datos_de_constancia: {
        Args: { p_version_id: string | null }
        Returns: {
          cargo: string
          documento: string
          nombre: string
          nombre_dni: string
          pagado_at: string
          sede_codigo: string
          tipo_documento: string
        }[]
      }
      fn_boleta_firmar: { Args: { p_version_id: string | null }; Returns: undefined }
      fn_boleta_guardar_version: {
        Args: {
          p_avisar?: boolean | null
          p_nota?: string | null
          p_partes: Json | null
          p_periodo_id: string | null
          p_persona_id: string | null
          p_tipo: string | null
        }
        Returns: string
      }
      fn_boleta_marcar_papel: {
        Args: { p_periodo_id: string | null; p_persona_id: string | null }
        Returns: string
      }
      fn_boleta_partes: {
        Args: { p_version_id: string | null }
        Returns: {
          bytes: number
          mime: string
          orden: number
          storage_path: string
        }[]
      }
      fn_boleta_puede_ver: { Args: { p_path: string | null }; Returns: boolean }
      fn_boleta_restablecer: {
        Args: { p_boleta_id: string | null }
        Returns: undefined
      }
      fn_boleta_versiones: {
        Args: { p_boleta_id: string | null }
        Returns: {
          avisar: boolean
          bytes: number
          creada_at: string
          creada_por: string
          n: number
          n_partes: number
          nota: string
          recibida_at: string
          tipo: string
          version_id: string
          vigente: boolean
          vista_at: string
        }[]
      }
      fn_boletas_publicar: {
        Args: { p_periodo_id: string | null; p_personas?: string[] | null }
        Returns: number
      }
      fn_boletas_tablero: {
        Args: { p_periodo_id: string | null }
        Returns: {
          actualizada: boolean
          anulada_at: string
          anulada_motivo: string
          boleta_id: string
          bytes: number
          cargo: string
          estado: string
          firmada: boolean
          grupo_pagado: boolean
          n_partes: number
          nombre: string
          persona_id: string
          publicada_at: string
          recibida_at: string
          restablecible_hasta: string
          sede_codigo: string
          tiene_cuenta: boolean
          tipo: string
          tipo_vinculo: string
          version_id: string
          version_n: number
          vista_at: string
        }[]
      }
      fn_bono_cumpleanos_de: {
        Args: { p_anio: number; p_persona_id: string }
        Returns: {
          documento_id: string
          entregado_el: string
          estado: string
          firmado_el: string
          mes: number
          monto: number
          periodo_fin: string
          plazo_hasta: string
          via: string
        }[]
      }
      fn_bono_cumpleanos_plazo: {
        Args: { p_anio: number; p_mes: number }
        Returns: string
      }
      fn_bono_monto_vigente: { Args: never; Returns: number }
      fn_bono_pasar_pedidos_de_practicantes_a_boleta: {
        Args: never
        Returns: number
      }
      fn_bonos_cumpleanos_del_anio: {
        Args: { p_anio?: number | null }
        Returns: {
          bono_entregado_el: string
          bono_estado: string
          bono_firmada_el: string
          bono_id: string
          bono_mes: number
          bono_monto: number
          bono_periodo_fin: string
          bono_plazo_hasta: string
          bono_via: string
          persona: string
          persona_id: string
          sede: string
        }[]
      }
      fn_bonos_por_transferir: {
        Args: never
        Returns: {
          anio: number
          documento_id: string
          monto: number
          pedido_at: string
          pedido_el: string
          persona: string
          persona_id: string
          sede: string
        }[]
      }
      fn_borrar_dni_de: {
        Args: { p_motivo: string | null; p_persona_id: string | null }
        Returns: {
          ruta: string
        }[]
      }
      fn_calcular_metricas_jornada: {
        Args: {
          p_entrada_ts: string | null
          p_fecha: string | null
          p_hora_entrada_prog: string | null
          p_hora_salida_prog: string | null
          p_horas_trabajadas: number | null
          p_refri_prog: number | null
          p_salida_final_origen: Database["public"]["Enums"]["origen_marca"] | null
          p_salida_final_revision: Database["public"]["Enums"]["estado_revision"] | null
          p_salida_final_ts: string | null
          p_sujeta_a_horario: boolean | null
        }
        Returns: {
          horas_extra_detectadas: number
          minutos_salida_temprana: number
          minutos_tarde: number
        }[]
      }
      fn_cambiar_regimen_pension: {
        Args: {
          p_desde: string | null
          p_nota?: string | null
          p_persona_id: string | null
          p_regimen: string | null
        }
        Returns: Json
      }
      fn_cancelar_solicitud_vacaciones: {
        Args: { p_id: string | null }
        Returns: undefined
      }
      fn_cambios_de_semana_guardar: {
        Args: {
          p_cambios: Json | null
          p_descansos?: boolean | null
          p_desde?: string | null
          p_hasta?: string | null
          p_lunes: string | null
          p_sede_id: string | null
        }
        Returns: number
      }
      fn_cambios_de_semana_plan: {
        Args: {
          p_cambios: Json | null
          p_descansos?: boolean | null
          p_desde: string | null
          p_hasta?: string | null
        }
        Returns: {
          antes: string | null
          dia: string
          persona_id: string
          que: string
        }[]
      }
      fn_cargo_de_rol: {
        Args: { p_rol: Database["public"]["Enums"]["rol_usuario"] | null }
        Returns: string
      }
      fn_cargos_reabrir_plazo_sin_info: {
        Args: { p_corte: string | null }
        Returns: number
      }
      fn_cargos_detalle: { Args: { p_id: string | null }; Returns: Json }
      fn_casos_resumen: {
        Args: { p_desde?: string | null }
        Returns: {
          estado: string
          mes: string
          sede_codigo: string
          sede_id: string
          tipo: string
          vencido: boolean
          via: string
        }[]
      }
      fn_causa_sede_guardar: {
        Args: { p_sede: string | null; p_texto: string | null }
        Returns: undefined
      }
      fn_cerrar_derechohabiente: {
        Args: { p_hasta?: string | null; p_id: string | null }
        Returns: undefined
      }
      fn_cesar_persona: {
        Args: {
          p_fecha_cese: string | null
          p_motivo: string | null
          p_persona_id: string | null
          p_tipo_vinculo?: string | null
        }
        Returns: undefined
      }
      fn_cese_aplicar: {
        Args: {
          p_actor: string | null
          p_fecha_cese: string | null
          p_motivo: string | null
          p_persona_id: string | null
          p_tipo_vinculo: string | null
        }
        Returns: undefined
      }
      fn_cierre_lima: { Args: { p_fecha: string | null }; Returns: string }
      fn_cobertura_por_venta: {
        Args: { p_sede_id: string }
        Returns: { minimo: number; ritmo: number }[]
      }
      fn_compras_por_hora: {
        Args: { p_desde: string; p_hasta: string; p_sede_id: string }
        Returns: { compras: number; fecha: string; hora: number }[]
      }
      fn_conducta_antecedentes: {
        Args: {
          p_fecha_hecho?: string | null
          p_literal: string | null
          p_numeral: string | null
          p_persona_id: string | null
        }
        Returns: Json
      }
      fn_confirmar_auto_cierre: {
        Args: { p_marcaje_id: string | null; p_motivo?: string | null }
        Returns: {
          anulada_at: string | null
          anulada_motivo: string | null
          anulada_por: string | null
          client_uuid: string
          confirmo_sin_refrigerio: boolean | null
          estado_revision: Database["public"]["Enums"]["estado_revision"]
          fecha_jornada: string | null
          id: string
          motivo_otro: string | null
          origen: Database["public"]["Enums"]["origen_marca"]
          persona_id: string
          sede_id: string
          server_received_at: string
          terminal_id: string | null
          timestamp_marca: string
          tipo: Database["public"]["Enums"]["tipo_marca"]
        }
        SetofOptions: {
          from: "*"
          to: "marcajes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_confirmar_entrega_bono: {
        Args: { p_documento_id: string | null; p_fecha: string | null }
        Returns: string
      }
      fn_confirmar_mi_bono_cumpleanos: { Args: never; Returns: string }
      fn_confirmar_mi_declaracion_ruta: {
        Args: {
          p_costo_pasaje?: number | null
          p_costo_taxi?: number | null
          p_distrito: string | null
          p_frecuencia_taxi?: number | null
          p_medios_ida: number | null
          p_medios_vuelta: number | null
          p_provincia: string | null
        }
        Returns: string
      }
      fn_confirmar_mi_firma_locacion: {
        Args: { p_id: string | null }
        Returns: undefined
      }
      fn_confirmar_mi_firma_contrato: {
        Args: { p_contrato_id: string | null }
        Returns: undefined
      }
      fn_contrato_anular: {
        Args: { p_id: string | null; p_motivo: string | null }
        Returns: undefined
      }
      fn_contrato_editar: {
        Args: {
          p_cargo?: string | null
          p_datos_formulario?: Json | null
          p_documento_html?: string | null
          p_fecha_fin?: string | null
          p_fecha_inicio?: string | null
          p_id?: string | null
          p_remuneracion_mensual?: number | null
          p_tipo?: string | null
        }
        Returns: string
      }
      fn_contrato_firmado_vigente_de: {
        Args: { p_persona_id: string | null }
        Returns: {
          anulado_at: string | null
          anulado_motivo: string | null
          anulado_por: string | null
          cargo: string
          comunicado_mtpe_at: string | null
          copia_entregada_at: string | null
          datos_formulario: Json | null
          documento_html: string
          editado_at: string | null
          editado_por: string | null
          fecha_fin: string | null
          fecha_firma: string | null
          fecha_inicio: string
          firma_persona: string | null
          firma_persona_confirmada_at: string | null
          generado_at: string
          generado_por: string
          horas_semanales: number | null
          id: string
          persona_id: string
          registrado_por: string | null
          remuneracion_mensual: number
          sede_id: string
          storage_path: string | null
          tipo: string
        }
        SetofOptions: {
          from: "*"
          to: "contratos_generados"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_contrato_liberar: { Args: { p_id: string | null }; Returns: undefined }
      fn_contrato_marcar_tramite: {
        Args: { p_fecha?: string | null; p_id: string | null; p_tramite: string | null }
        Returns: undefined
      }
      fn_contrato_puede_ver: { Args: { p_path: string | null }; Returns: boolean }
      fn_contrato_refrescar_vencimiento: {
        Args: {
          p_motivo: string | null
          p_persona_id: string | null
          p_puede_borrar?: boolean | null
        }
        Returns: string
      }
      fn_contrato_registrar: {
        Args: {
          p_cargo?: string | null
          p_datos_formulario?: Json | null
          p_documento_html?: string | null
          p_fecha_fin?: string | null
          p_fecha_firma?: string | null
          p_fecha_inicio?: string | null
          p_horas_semanales?: number | null
          p_id?: string | null
          p_persona_id?: string | null
          p_remuneracion_mensual?: number | null
          p_sede_id?: string | null
          p_storage_path?: string | null
          p_tipo?: string | null
        }
        Returns: string
      }
      fn_contrato_revisiones_pedidas: {
        Args: { p_solo_pendientes?: boolean | null }
        Returns: Json
      }
      fn_contratos_desnaturalizados: {
        Args: never
        Returns: {
          dias_marcados_despues: number
          fecha_fin_contrato: string
          nombre: string
          persona_id: string
          primer_dia_despues: string
          sede: string
          ultimo_dia_marcado: string
        }[]
      }
      fn_contratos_listar: {
        Args: { p_persona_id?: string | null }
        Returns: {
          anulado_at: string
          anulado_motivo: string
          cargo: string
          comunicado_mtpe_at: string
          copia_entregada_at: string
          editado_at: string
          editado_por: string
          fecha_fin: string
          fecha_firma: string
          fecha_inicio: string
          firma_persona_confirmada_at: string
          generado_at: string
          generado_por: string
          horas_semanales: number
          id: string
          persona: string
          persona_id: string
          remuneracion_mensual: number
          sede: string
          storage_path: string
          tipo: string
          vigente: boolean
        }[]
      }
      fn_contratos_por_vencer: {
        Args: { p_dias?: number | null }
        Returns: {
          dias_restantes: number
          fecha_fin_contrato: string
          nombre: string
          persona_id: string
          sede: string
          ya_vencio: boolean
        }[]
      }
      fn_contratos_tablero: {
        Args: never
        Returns: {
          comunicado_mtpe_at: string
          contrato_id: string
          copia_entregada_at: string
          copia_vence: string
          dias_marcados_despues: number
          dias_restantes: number
          estado: string
          fecha_fin_contrato: string
          fecha_firma: string
          mtpe_vence: string
          persona: string
          persona_id: string
          sede: string
          tipo: string
        }[]
      }
      fn_copiar_semana_anterior: {
        Args: { p_lunes_destino: string | null; p_sede_id: string | null }
        Returns: {
          fecha: string
          persona_id: string
          resultado: string
        }[]
      }
      fn_corregir_horario_retroactivo: {
        Args: {
          p_horario: Json | null
          p_motivo: string | null
          p_persona_id: string | null
          p_vigente_desde: string | null
        }
        Returns: undefined
      }
      fn_corregir_marca: {
        Args: {
          p_marcaje_id: string | null
          p_motivo?: string | null
          p_nuevo_tipo?: Database["public"]["Enums"]["tipo_marca"] | null
          p_nuevo_ts?: string | null
        }
        Returns: {
          anulada_at: string | null
          anulada_motivo: string | null
          anulada_por: string | null
          client_uuid: string
          confirmo_sin_refrigerio: boolean | null
          estado_revision: Database["public"]["Enums"]["estado_revision"]
          fecha_jornada: string | null
          id: string
          motivo_otro: string | null
          origen: Database["public"]["Enums"]["origen_marca"]
          persona_id: string
          sede_id: string
          server_received_at: string
          terminal_id: string | null
          timestamp_marca: string
          tipo: Database["public"]["Enums"]["tipo_marca"]
        }
        SetofOptions: {
          from: "*"
          to: "marcajes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_corregir_marcaje: {
        Args: { p_marcaje_id: string | null; p_motivo: string | null; p_nuevo_ts: string | null }
        Returns: {
          anulada_at: string | null
          anulada_motivo: string | null
          anulada_por: string | null
          client_uuid: string
          confirmo_sin_refrigerio: boolean | null
          estado_revision: Database["public"]["Enums"]["estado_revision"]
          fecha_jornada: string | null
          id: string
          motivo_otro: string | null
          origen: Database["public"]["Enums"]["origen_marca"]
          persona_id: string
          sede_id: string
          server_received_at: string
          terminal_id: string | null
          timestamp_marca: string
          tipo: Database["public"]["Enums"]["tipo_marca"]
        }
        SetofOptions: {
          from: "*"
          to: "marcajes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_costos_planilla: {
        Args: { p_desde: string | null; p_hasta: string | null }
        Returns: Json
      }
      fn_crear_periodo: {
        Args: { p_fecha_fin: string | null; p_fecha_ini?: string | null }
        Returns: Json
      }
      fn_crear_persona: {
        Args: {
          p_apellidos: string | null
          p_confirmo_distinta?: boolean | null
          p_documento?: string | null
          p_email: string | null
          p_es_estacion?: boolean | null
          p_funcion: string | null
          p_nombres: string | null
          p_pin_hash: string | null
          p_rol: string | null
          p_sede_base_id: string | null
          p_tipo_documento?: string | null
        }
        Returns: Json
      }
      fn_crear_solicitud_perfil: {
        Args: {
          p_campo: string | null
          p_rutas_adjuntas?: string[] | null
          p_valor_propuesto: Json | null
        }
        Returns: string
      }
      fn_cts_trunca: {
        Args: { p_fecha_cese: string | null; p_persona_id: string | null }
        Returns: Json
      }
      fn_cuadro_categorias: { Args: never; Returns: Json }
      fn_dcs_por_que_no_compensa: {
        Args: {
          p_fecha_descanso: string | null
          p_fecha_feriado: string | null
          p_persona_id: string | null
        }
        Returns: string
      }
      fn_devenga: {
        Args: { p_beneficio: string | null; p_persona_id: string | null }
        Returns: boolean
      }
      fn_devenga_algo: { Args: { p_persona_id: string | null }; Returns: boolean }
      fn_devenga_beneficios: { Args: { p_tipo: string | null }; Returns: boolean }
      fn_dia_con_expediente_formal: {
        Args: { p_fecha: string | null; p_persona_id: string | null }
        Returns: boolean
      }
      fn_dia_incoherente: {
        Args: { p_fecha: string | null; p_persona_id: string | null }
        Returns: boolean
      }
      fn_dia_suspendido: {
        Args: { p_fecha: string | null; p_persona_id: string | null }
        Returns: boolean
      }
      fn_dias_por_revisar: {
        Args: { p_limite?: number | null }
        Returns: {
          fecha: string
          marcas: number
          motivo: string
          nombre: string
          periodo_pagado: boolean
          persona_id: string
          sede: string
        }[]
      }
      fn_dias_suspension: {
        Args: { p_desde: string | null; p_dias: number | null; p_persona_id: string | null }
        Returns: {
          fecha: string
        }[]
      }
      fn_documento_anular: {
        Args: { p_id: string | null; p_motivo: string | null }
        Returns: undefined
      }
      fn_documento_error: {
        Args: { p_numero: string | null; p_tipo: string | null }
        Returns: string
      }
      fn_documento_forma_valida: {
        Args: { p_numero: string | null; p_tipo: string | null }
        Returns: boolean
      }
      fn_documento_puede_ver: { Args: { p_path: string | null }; Returns: boolean }
      fn_documento_registrar: {
        Args: {
          p_anio?: number | null
          p_es_negativa?: boolean | null
          p_fecha_firma: string | null
          p_id?: string | null
          p_monto_declarado?: number | null
          p_nota?: string | null
          p_persona_id?: string | null
          p_ruta_declarada?: string | null
          p_storage_path?: string | null
          p_tipo: string | null
        }
        Returns: string
      }
      fn_documentos_estado_politica: {
        Args: never
        Returns: {
          cargada: boolean
          fecha_firma: string
          id: string
          llego_tarde: boolean
          primer_pago: string
          storage_path: string
        }[]
      }
      fn_documentos_listar: {
        Args: { p_persona_id?: string | null }
        Returns: {
          alcance: string
          anio: number
          anulado_at: string
          anulado_motivo: string
          es_negativa: boolean
          fecha_firma: string
          firma_empresa: string
          firma_persona: string
          firmante_empresa_cargo: string
          firmante_empresa_nombre: string
          id: string
          monto_declarado: number
          nota: string
          persona: string
          persona_id: string
          registrado_por: string
          ruta_costo_pasaje: number
          ruta_costo_taxi: number
          ruta_declarada: string
          ruta_distrito: string
          ruta_frecuencia_taxi: number
          ruta_gasto_diario: number
          ruta_medios_ida: number
          ruta_medios_vuelta: number
          ruta_provincia: string
          storage_path: string
          tipo: string
          vigente: boolean
        }[]
      }
      fn_documentos_tablero: {
        Args: { p_solo_mi_fila?: boolean | null }
        Returns: {
          bono_anio: number
          bono_estado: string
          bono_firmada_el: string
          bono_id: string
          bono_mes: number
          estado: string
          fecha_ingreso: string
          persona: string
          persona_id: string
          ruta_desfasada: boolean
          ruta_firma_persona_confirmada_at: string
          ruta_firmada_el: string
          ruta_id: string
          ruta_monto: number
          ruta_negativa: boolean
          ruta_por_renovar: string
          ruta_tarifa_vigente: number
          sede: string
        }[]
      }
      fn_documentos_vigentes: {
        Args: never
        Returns: {
          documento: string
          documento_id: string
          etiqueta_version: string
          mi_acuse_at: string
          poblacion: number
          publicado_at: string
          requiere_acuse: boolean
          tipo: string
          tipo_nombre: string
          titulo: string
          total_acuses: number
          version: number
          vigente_desde: string
        }[]
      }
      fn_educacion_adjuntar_comprobante: {
        Args: {
          p_asignacion_id: string | null
          p_mes_cubierto: string | null
          p_nota?: string | null
          p_storage_path: string | null
        }
        Returns: string
      }
      fn_educacion_anular: {
        Args: { p_id: string | null; p_motivo: string | null }
        Returns: string
      }
      fn_educacion_anular_efecto: {
        Args: { p_id: string | null }
        Returns: {
          anula: number
          corta: number
          corte: string
          mensaje: string
          se_puede: boolean
        }[]
      }
      fn_educacion_anular_plan: {
        Args: { p_familia_id: string | null }
        Returns: {
          accion: string
          asignacion_id: string
          ultimo_pagado: string
        }[]
      }
      fn_educacion_apoyo_pagado: {
        Args: { p_desde: string | null }
        Returns: {
          mes: string
          monto: number
          persona_id: string
        }[]
      }
      fn_educacion_aprobadas_del_periodo: {
        Args: { p_periodo_id: string | null }
        Returns: {
          apaga_pago: boolean
          aprobada_at: string
          aprobada_por: string
          archivos: Json
          aviso: string
          beneficiario_nombre: string
          bloqueada: boolean
          entrega_id: string
          familia_id: string
          fecha_pago: string
          institucion: string
          origen: string
          persona: string
          persona_id: string
          sede: string
          tipo: string
        }[]
      }
      fn_educacion_atender_aviso_fin: {
        Args: { p_id: string | null; p_respuesta?: string | null }
        Returns: undefined
      }
      fn_educacion_avanzar_calendario: {
        Args: { p_entrega_id: string | null }
        Returns: undefined
      }
      fn_educacion_avisar_fin: {
        Args: {
          p_asignacion_id: string | null
          p_motivo: string | null
          p_ultimo_pago?: string | null
        }
        Returns: string
      }
      fn_educacion_avisos_fin_pendientes: {
        Args: never
        Returns: {
          asignacion_id: string
          creado_at: string
          familia_id: string
          id: string
          institucion: string
          motivo: string
          persona: string
          persona_id: string
          sede: string
          ultimo_pago: string
        }[]
      }
      fn_educacion_candidatos: {
        Args: never
        Returns: {
          persona: string
          persona_id: string
          rango: string
          sede: string
          tope: number
        }[]
      }
      fn_educacion_cerrar: {
        Args: { p_hasta: string | null; p_id: string | null; p_motivo?: string | null }
        Returns: undefined
      }
      fn_educacion_cobertura_mover_calendario: {
        Args: { p_entrega_id: string | null }
        Returns: undefined
      }
      fn_educacion_coberturas: {
        Args: never
        Returns: {
          entrega_id: string
          familia_id: string
          mes: string
          monto: number
          motivo: string
          origen: string
        }[]
      }
      fn_educacion_configurar: {
        Args: {
          p_dias_aviso_colab: number | null
          p_dias_aviso_do: number | null
          p_dias_plazo: number | null
          p_texto_valido: string | null
        }
        Returns: undefined
      }
      fn_educacion_desde_cuando_puede_regir: { Args: never; Returns: string }
      fn_educacion_entregas: {
        Args: { p_familia_id: string | null }
        Returns: {
          aprobada_at: string
          aprobada_por: string
          archivos: Json
          asignacion_id: string
          enviada_at: string
          enviada_por: string
          estado: string
          fecha_pago: string
          id: string
          motivo_categoria: string
          motivo_comentario: string
          nota: string
          origen: string
          proxima_fecha_pago: string
          reemplaza_a: string
          retirada_at: string
          revertida_at: string
          revertida_por: string
          revisada_at: string
          revisada_por: string
          tipo: string
        }[]
      }
      fn_educacion_entregas_pendientes: {
        Args: never
        Returns: {
          archivos: number
          enviada_at: string
          es_reenvio: boolean
          familia_id: string
          fecha_pago: string
          id: string
          institucion: string
          persona: string
          persona_id: string
          sede: string
          tipo: string
        }[]
      }
      fn_educacion_enviar_adelantado: {
        Args: {
          p_archivos: Json | null
          p_asignacion_id: string | null
          p_fecha_pago: string | null
          p_id: string | null
          p_meses: Json | null
          p_nota?: string | null
          p_reemplaza_a?: string | null
          p_tipo: string | null
        }
        Returns: string
      }
      fn_educacion_enviar_entrega: {
        Args: {
          p_archivos: Json | null
          p_asignacion_id: string | null
          p_fecha_pago: string | null
          p_id: string | null
          p_nota?: string | null
          p_proxima_fecha_pago: string | null
          p_reemplaza_a?: string | null
          p_tipo: string | null
        }
        Returns: string
      }
      fn_educacion_fecha_pagada: {
        Args: { p_fecha: string | null; p_persona_id: string | null }
        Returns: boolean
      }
      fn_educacion_fijar_calendario: {
        Args: {
          p_asignacion_id: string | null
          p_frecuencia: string | null
          p_proxima: string | null
        }
        Returns: undefined
      }
      fn_educacion_historial: {
        Args: { p_desde?: string | null; p_hasta?: string | null; p_persona_id?: string | null }
        Returns: {
          campo: string
          cubre_desde: string
          cubre_hasta: string
          entrega_id: string
          fuente: string
          motivo: string
          ocurrio_at: string
          persona: string
          persona_id: string
          quien: string
          sede: string
          valor_anterior: string
          valor_nuevo: string
        }[]
      }
      fn_educacion_limite_comprobante: {
        Args: never
        Returns: {
          limite_bytes: number
          tipos: string[]
        }[]
      }
      fn_educacion_listar: {
        Args: never
        Returns: {
          beneficiario: string
          beneficiario_nombre: string
          cobertura_pct: number
          comprobante_url: string
          costo_declarado: number
          dias_para_vencer: number
          id: string
          institucion: string
          meses_sin_papel: number
          monto: number
          nota: string
          paga: boolean
          papeles: number
          persona: string
          persona_id: string
          rango: string
          registrada_por: string
          sede: string
          semaforo: string
          vigente_desde: string
          vigente_hasta: string
        }[]
      }
      fn_educacion_mes_del_periodo: {
        Args: { p_fecha: string | null }
        Returns: string
      }
      fn_educacion_meses_del_tramo: {
        Args: { p_desde: string | null; p_hasta: string | null }
        Returns: string[]
      }
      fn_educacion_meses_sin_papel: {
        Args: { p_asignacion_id: string | null }
        Returns: string[]
      }
      fn_educacion_monto: {
        Args: {
          p_costo: number | null
          p_desde: string | null
          p_excluir?: string | null
          p_hasta: string | null
          p_persona_id: string | null
        }
        Returns: number
      }
      fn_educacion_papeles: {
        Args: { p_asignacion_id: string | null }
        Returns: {
          created_at: string
          id: string
          mes_cubierto: string
          nota: string
          storage_path: string
          subido_por: string
        }[]
      }
      fn_educacion_parametro: {
        Args: { p_clave: string | null; p_defecto: number | null }
        Returns: number
      }
      fn_educacion_plazo: { Args: { p_fecha_pago: string | null }; Returns: string }
      fn_educacion_por_atender: { Args: never; Returns: number }
      fn_educacion_puede_subir_entrega: {
        Args: { p_path: string | null }
        Returns: boolean
      }
      fn_educacion_puede_subir_solicitud: {
        Args: { p_path: string | null }
        Returns: boolean
      }
      fn_educacion_puede_ver: { Args: { p_path: string | null }; Returns: boolean }
      fn_educacion_quitar_comprobante: {
        Args: { p_id: string | null; p_motivo: string | null }
        Returns: undefined
      }
      fn_educacion_realinear: {
        Args: { p_actor?: string | null; p_desde: string | null; p_persona_id: string | null }
        Returns: number
      }
      fn_educacion_refrescar_espejo: {
        Args: { p_familia_id: string | null }
        Returns: undefined
      }
      fn_educacion_registrar: {
        Args: {
          p_beneficiario: string | null
          p_beneficiario_nombre?: string | null
          p_comprobante_url?: string | null
          p_costo_declarado: number | null
          p_id?: string | null
          p_institucion: string | null
          p_motivo?: string | null
          p_nota?: string | null
          p_persona_id: string | null
          p_vigente_desde: string | null
          p_vigente_hasta: string | null
        }
        Returns: string
      }
      fn_educacion_resolver_entrega: {
        Args: {
          p_aprobar: boolean | null
          p_categoria?: string | null
          p_comentario?: string | null
          p_id: string | null
        }
        Returns: undefined
      }
      fn_educacion_resolver_solicitud: {
        Args: { p_aprobar: boolean | null; p_id: string | null; p_motivo?: string | null }
        Returns: string
      }
      fn_educacion_retirar_entrega: {
        Args: { p_id: string | null }
        Returns: undefined
      }
      fn_educacion_retirar_solicitud: {
        Args: { p_id: string | null }
        Returns: undefined
      }
      fn_educacion_revertir_aprobacion: {
        Args: { p_categoria: string | null; p_comentario: string | null; p_id: string | null }
        Returns: undefined
      }
      fn_educacion_revertir_efecto: {
        Args: { p_id: string | null }
        Returns: {
          apaga_pago: boolean
          bloqueada: boolean
          mensaje: string
        }[]
      }
      fn_educacion_ruta_congelada: {
        Args: { p_path: string | null }
        Returns: boolean
      }
      fn_educacion_saldo: {
        Args: {
          p_desde: string | null
          p_excluir?: string | null
          p_hasta: string | null
          p_persona_id: string | null
        }
        Returns: number
      }
      fn_educacion_situacion: {
        Args: never
        Returns: {
          aprobadas: number
          asignacion_id: string
          aviso_fin_id: string
          aviso_fin_motivo: string
          beneficiario: string
          beneficiario_nombre: string
          dias_para_pago: number
          dias_para_plazo: number
          entrega_archivos: number
          entrega_enviada_at: string
          entrega_estado: string
          entrega_id: string
          estado_constancia: string
          familia_id: string
          fecha_pago_constancia: string
          frecuencia_pago: string
          institucion: string
          monto: number
          motivo_categoria: string
          motivo_comentario: string
          paga: boolean
          pago_proximo: boolean
          persona: string
          persona_id: string
          plazo: string
          proxima_fecha_pago: string
          rango: string
          sede: string
          vigencia: string
          vigente_desde: string
          vigente_hasta: string
        }[]
      }
      fn_educacion_solicitar: {
        Args: {
          p_beneficiario: string | null
          p_beneficiario_nombre?: string | null
          p_comprobante_url?: string | null
          p_costo_declarado: number | null
          p_institucion: string | null
          p_nota?: string | null
          p_vigente_desde?: string | null
          p_vigente_hasta?: string | null
        }
        Returns: string
      }
      fn_educacion_solicitud_adjuntar: {
        Args: { p_id: string | null; p_ruta: string | null }
        Returns: undefined
      }
      fn_educacion_solicitudes_pendientes: {
        Args: never
        Returns: {
          comprobante_url: string
          costo_declarado: number
          enviada_at: string
          id: string
          institucion: string
          persona: string
          persona_id: string
          sede: string
          vigente_desde: string
          vigente_hasta: string
        }[]
      }
      fn_educacion_tope: {
        Args: { p_fecha: string | null; p_persona_id: string | null }
        Returns: number
      }
      fn_eliminar_marcaje: {
        Args: { p_marcaje_id: string | null; p_motivo: string | null }
        Returns: undefined
      }
      fn_eliminar_periodo: {
        Args: { p_periodo_id: string | null }
        Returns: undefined
      }
      fn_enviar_mensaje_encargada: {
        Args: { p_mensaje: string | null }
        Returns: string
      }
      fn_es_admin: { Args: never; Returns: boolean }
      fn_es_admin_o_lider: { Args: never; Returns: boolean }
      fn_es_dia_laborable: {
        Args: { p_fecha: string | null; p_persona_id: string | null }
        Returns: boolean
      }
      fn_exigir_admin: { Args: never; Returns: string }
      fn_expediente_adjuntar: {
        Args: {
          p_documento_id: string | null
          p_fecha_entrega?: string | null
          p_nota?: string | null
          p_path: string | null
          p_tipo?: string | null
        }
        Returns: string
      }
      fn_expediente_anular: {
        Args: { p_id: string | null; p_motivo: string | null }
        Returns: undefined
      }
      fn_expediente_cerrar_sin_entrega: {
        Args: { p_id: string | null; p_motivo?: string | null }
        Returns: undefined
      }
      fn_expediente_comunicar_cargos: {
        Args: { p_dias?: number | null; p_id: string | null; p_nota?: string | null }
        Returns: string
      }
      fn_expediente_correlativo: {
        Args: { p_prefijo: string | null }
        Returns: string
      }
      fn_expediente_crear_borrador: {
        Args: {
          p_doc_previo_id?: string | null
          p_hechos?: Json | null
          p_nivel: string | null
          p_observacion?: string | null
          p_periodo_desde?: string | null
          p_periodo_hasta?: string | null
          p_persona_id: string | null
          p_suspension_desde?: string | null
          p_suspension_dias?: number | null
          p_suspension_hasta?: string | null
          p_tipo_causal: string | null
        }
        Returns: string
      }
      fn_expediente_crear_conducta: {
        Args: {
          p_conocido_el: string | null
          p_fecha_hecho: string | null
          p_literal: string | null
          p_nivel: string | null
          p_numeral: string | null
          p_persona_id: string | null
          p_relato: string | null
        }
        Returns: string
      }
      fn_expediente_declarar_cargos_comunicados: {
        Args: {
          p_constancia: string | null
          p_dias?: number | null
          p_fecha: string | null
          p_id: string | null
        }
        Returns: string
      }
      fn_expediente_devolver_caso: {
        Args: { p_id: string | null; p_motivo: string | null }
        Returns: undefined
      }
      fn_expediente_doc_code: {
        Args: { p_nivel: string | null; p_tipo: string | null }
        Returns: string
      }
      fn_expediente_editar_borrador: {
        Args: {
          p_fecha_cese?: string | null
          p_hechos?: Json | null
          p_id: string | null
          p_observacion?: string | null
          p_suspension_desde?: string | null
          p_suspension_dias?: number | null
          p_suspension_hasta?: string | null
        }
        Returns: undefined
      }
      fn_expediente_entregar: {
        Args: {
          p_fecha?: string | null
          p_id: string | null
          p_medio: string | null
          p_testigo_id?: string | null
          p_testigo_nombre?: string | null
        }
        Returns: undefined
      }
      fn_expediente_enviar_a_info: {
        Args: { p_id: string | null }
        Returns: undefined
      }
      fn_expediente_firmante_motivo: {
        Args: { p_firmante: string | null; p_nivel: string | null; p_persona: string | null }
        Returns: string
      }
      fn_expediente_firmantes: {
        Args: { p_id: string | null }
        Returns: {
          cargo: string
          nombre: string
          persona_id: string
          tiene_firma: boolean
        }[]
      }
      fn_expediente_firmar: {
        Args: { p_firmante_id?: string | null; p_id: string | null }
        Returns: string
      }
      fn_expediente_generar_falta: {
        Args: { p_persona_id: string | null }
        Returns: string
      }
      fn_expediente_generar_tardanza: {
        Args: { p_mes?: string | null; p_persona_id: string | null }
        Returns: string
      }
      fn_expediente_puede_actuar: {
        Args: { p_nivel: string | null; p_persona_id: string | null }
        Returns: boolean
      }
      fn_expediente_puede_adjuntar: {
        Args: { p_path: string | null }
        Returns: boolean
      }
      fn_expediente_puede_recibir_descargo: {
        Args: { p_id: string | null }
        Returns: boolean
      }
      fn_expediente_puede_suscribir: {
        Args: { p_nivel: string | null; p_rol: string | null }
        Returns: boolean
      }
      fn_expediente_reabrir: { Args: { p_id: string | null }; Returns: undefined }
      fn_expediente_resolver: {
        Args: { p_id: string | null; p_motivo: string | null; p_resultado: string | null }
        Returns: undefined
      }
      fn_expediente_retirar_de_info: {
        Args: { p_id: string | null }
        Returns: undefined
      }
      fn_expediente_set_suspension: {
        Args: { p_desde: string | null; p_dias: number | null; p_id: string | null }
        Returns: {
          fecha: string
        }[]
      }
      fn_expediente_tomar_caso: {
        Args: { p_id: string | null; p_motivo: string | null }
        Returns: undefined
      }
      fn_expediente_valorar_descargo: {
        Args: { p_acogido: string | null; p_id: string | null; p_valoracion: string | null }
        Returns: undefined
      }
      fn_falta_contadores: {
        Args: { p_desde: string | null; p_persona_id: string | null }
        Returns: {
          consecutivas: number
          en_180: number
          en_30: number
          fechas: string[]
        }[]
      }
      fn_faltas: {
        Args: { p_desde: string | null; p_hasta: string | null }
        Returns: {
          fecha: string
          justificada: boolean
          motivo: string
          nombre: string
          persona_id: string
          sede: string
        }[]
      }
      fn_faltas_resumen: {
        Args: { p_as_of?: string | null }
        Returns: {
          consecutivas: number
          en_180: number
          en_30: number
          nivel: string
          nombre: string
          persona_id: string
          sede: string
        }[]
      }
      fn_familia_marca: {
        Args: { p_tipo: Database["public"]["Enums"]["tipo_marca"] | null }
        Returns: string
      }
      fn_fecha_de_jornada: {
        Args: { p_fecha_jornada: string | null; p_timestamp_marca: string | null }
        Returns: string
      }
      fn_fecha_en_periodo_pagado: {
        Args: { p_fecha: string | null; p_persona_id: string | null }
        Returns: boolean
      }
      fn_fecha_limite_asistencia: {
        Args: { p_persona_id: string | null }
        Returns: string
      }
      fn_feriado_devengado: {
        Args: {
          p_desde: string | null
          p_dias: number | null
          p_hasta: string | null
          p_persona: string | null
          p_salario_asof?: string | null
        }
        Returns: Json
      }
      fn_feriado_devengado_nucleo: {
        Args: {
          p_desde: string | null
          p_dias: number | null
          p_hasta: string | null
          p_persona: string | null
          p_salario_asof?: string | null
        }
        Returns: Json
      }
      fn_feriados: { Args: { p_anio: number | null }; Returns: Json }
      fn_feriados_cobertura: {
        Args: never
        Returns: {
          mensaje: string
          meses_restantes: number
          nivel: string
          ultimo_feriado: string
        }[]
      }
      fn_feriados_laborados: {
        Args: { p_desde: string | null; p_hasta: string | null }
        Returns: {
          acta_ref: string
          dcs_id: string
          estado: string
          fecha_descanso: string
          fecha_feriado: string
          feriado_nombre: string
          horas: number
          motivo_fuera_de_plazo: string
          no_compensa_porque: string
          nombre: string
          persona_id: string
          sede: string
          sobretasa: number
        }[]
      }
      fn_fijar_base_declarada: {
        Args: {
          p_monto: number | null
          p_omitir?: string[] | null
          p_rango: string | null
          p_vigente_desde: string | null
        }
        Returns: {
          base_anterior: number
          persona_id: string
          salario_anterior: number
        }[]
      }
      fn_firma_de_memo: { Args: { p_doc_id: string | null }; Returns: string }
      fn_firma_empresa: { Args: never; Returns: string }
      fn_firma_persona: { Args: { p_persona_id: string | null }; Returns: string }
      fn_firmantes_disponibles: {
        Args: never
        Returns: {
          id: string
          nombre: string
        }[]
      }
      fn_firmar_memo_como_sancionado: {
        Args: { p_id: string | null }
        Returns: undefined
      }
      fn_foto_perfil_puede_escribir: {
        Args: { p_path: string | null }
        Returns: boolean
      }
      fn_generar_alertas_vencimiento: { Args: never; Returns: number }
      fn_gerencia_general_id: { Args: never; Returns: string }
      fn_grati_cts_agregar_pendientes: {
        Args: { p_periodo_id: string | null }
        Returns: Json
      }
      fn_grati_cts_periodo: { Args: { p_periodo_id: string | null }; Returns: Json }
      fn_grati_trunca: {
        Args: { p_fecha_cese: string | null; p_persona_id: string | null }
        Returns: Json
      }
      fn_grati_trunca_bruta: {
        Args: { p_fecha_cese: string | null; p_persona_id: string | null }
        Returns: Json
      }
      fn_guardar_area: {
        Args: {
          p_codigo: string | null
          p_nombre: string | null
          p_operativa: boolean | null
          p_orden?: number | null
        }
        Returns: undefined
      }
      fn_guardar_meta_cobertura: {
        Args: {
          p_desde: string | null
          p_hasta: string | null
          p_nombre: string | null
          p_periodo_id: string | null
          p_rangos: Json
          p_sede_id: string
        }
        Returns: string
      }
      fn_guardar_sede: {
        Args: {
          p_codigo: string | null
          p_es_alta?: boolean | null
          p_id?: string | null
          p_nombre: string | null
          p_tipo?: string | null
        }
        Returns: undefined
      }
      fn_historial_salario: {
        Args: { p_persona_id: string | null }
        Returns: {
          asignado_por: string
          created_at: string
          nota: string
          rango: string
          salario_mensual_soles: number
          vigente_desde: string
          vigente_hasta: string
        }[]
      }
      fn_horario_base_guardar: {
        Args: {
          p_cambios: Json | null
          p_descansos?: boolean | null
          p_desde: string | null
          p_motivo?: string | null
        }
        Returns: number
      }
      fn_horario_del_equipo: {
        Args: { p_lunes: string | null }
        Returns: {
          apellidos: string
          entrada: string | null
          es_lider: boolean
          estado: string
          fecha: string
          nombres: string
          persona_id: string
          salida: string | null
          se_puede_cambiar: boolean
          soy_yo: boolean
        }[]
      }
      fn_horario_en_fechas_plan: {
        Args: {
          p_desde: string | null
          p_descansos?: boolean | null
          p_dia_abierto?: string | null
          p_dias: number[] | null
          p_entrada: string | null
          p_hasta?: string | null
          p_persona_id: string | null
          p_refrigerio?: number | null
          p_salida: string | null
        }
        Returns: {
          antes: string | null
          dia: string
          minutos: number | null
          que: string
        }[]
      }
      fn_horario_retroactivo_preview: {
        Args: { p_horario: Json | null; p_persona_id: string | null; p_vigente_desde: string | null }
        Returns: {
          fecha: string
          horas_extra_actual: number
          horas_extra_nuevo: number
          horas_trabajadas_actual: number
          horas_trabajadas_nuevo: number
          minutos_salida_temprana_actual: number
          minutos_salida_temprana_nuevo: number
          minutos_tarde_actual: number
          minutos_tarde_nuevo: number
          tiene_expediente_formal: boolean
        }[]
      }
      fn_horarios_ventanas: {
        Args: { p_sede_id?: string | null }
        Returns: {
          desde: string | null
          entra_por: string | null
          hasta: string | null
          persona_id: string
          puede_decidir: boolean
          situacion: string
          vence: string | null
        }[]
      }
      fn_hoy_lima: { Args: never; Returns: string }
      fn_ingresos: { Args: never; Returns: Json }
      fn_jornadas_extra: {
        Args: { p_desde: string | null; p_hasta: string | null; p_persona_id?: string | null }
        Returns: Json
      }
      fn_justificar_falta: {
        Args: {
          p_fecha: string | null
          p_motivo: string | null
          p_observacion?: string | null
          p_persona_id: string | null
        }
        Returns: undefined
      }
      fn_levantar_sello_si_el_dia_cuadra: {
        Args: { p_fecha: string | null; p_persona_id: string | null }
        Returns: number
      }
      fn_levantar_tardanza: {
        Args: {
          p_fecha: string | null
          p_motivo: string | null
          p_observacion?: string | null
          p_persona_id: string | null
        }
        Returns: undefined
      }
      fn_limite_meses_maximo: { Args: never; Returns: number }
      fn_liquidacion: {
        Args: { p_fecha_cese?: string | null; p_persona_id: string | null }
        Returns: Json
      }
      fn_liquidacion_anular: {
        Args: { p_motivo: string | null; p_persona_id: string | null }
        Returns: Json
      }
      fn_liquidacion_constancia_estado: {
        Args: { p_persona_id: string | null }
        Returns: {
          anterior: Json
          cabeza_id: string
          filas: Json
          hay_real: boolean
          huella: string
          motivo_no: string
          puede_constatar: boolean
          sentido: string
          version: number
          vigente: Json
        }[]
      }
      fn_liquidacion_constatar: {
        Args: {
          p_apoyo: string | null
          p_decision: string | null
          p_huella: string | null
          p_motivo: string | null
          p_persona_id: string | null
          p_reemplaza_id?: string | null
          p_version: number | null
        }
        Returns: Json
      }
      fn_liquidacion_descuentos_del_cese: {
        Args: { p_persona_id: string | null }
        Returns: {
          concepto: string
          monto: number
          periodo_estado: string
          periodo_fin: string
          periodo_id: string
          periodo_ini: string
          registrado_el: string
        }[]
      }
      fn_liquidacion_diferencias: {
        Args: { p_persona_id: string | null }
        Returns: {
          ahora: number
          concepto: string
          diferencia: number
          origen: string
          pagado: number
        }[]
      }
      fn_liquidacion_huella: {
        Args: { p_real: Json | null }
        Returns: string
      }
      fn_liquidacion_pagar: {
        Args: { p_fecha_pago?: string | null; p_nota?: string | null; p_persona_id: string | null }
        Returns: Json
      }
      fn_liquidacion_periodos_anteriores: {
        Args: { p_fecha_cese?: string | null; p_persona_id: string | null }
        Returns: {
          estado: string
          fecha_fin: string
          fecha_ini: string
          periodo_id: string
          total: number
        }[]
      }
      fn_liquidaciones_del_periodo: {
        Args: { p_periodo_id: string | null }
        Returns: Json
      }
      fn_liquidaciones_lista: {
        Args: never
        Returns: {
          dias_restantes: number
          fecha_cese: string
          fecha_ingreso: string
          pagada: boolean
          persona: string
          persona_id: string
          sede: string
          total: number
          vence_el: string
          vencido: boolean
        }[]
      }
      fn_liquidaciones_pendientes: {
        Args: never
        Returns: {
          descuadra: boolean
          descuadra_real: boolean
          dias_restantes: number
          fecha_cese: string
          fecha_ingreso: string
          pagada: boolean
          persona: string
          persona_id: string
          sede: string
          total: number
          vence_el: string
          vencido: boolean
        }[]
      }
      fn_liquidaciones_vencidas_bandeja: {
        Args: never
        Returns: {
          dias_restantes: number
          fecha_cese: string
          pagada: boolean
          persona: string
          persona_id: string
          sede: string
          total: number
          vence_el: string
          vencido: boolean
        }[]
      }
      fn_locacion_anular: {
        Args: { p_id: string | null; p_motivo: string | null }
        Returns: undefined
      }
      fn_locacion_documento: {
        Args: { p_id: string | null }
        Returns: {
          documento_html: string
          firma_empresa: string
          firma_persona: string
          firmado_at: string
          generado_at: string
        }[]
      }
      fn_locacion_es_mia: { Args: { p_path: string | null }; Returns: boolean }
      fn_locacion_generar: {
        Args: {
          p_documento_html: string | null
          p_fecha_fin: string | null
          p_fecha_inicio: string | null
          p_honorarios: number | null
          p_periodicidad: string | null
          p_persona_id: string | null
          p_ruc_locador: string | null
          p_servicio: string | null
        }
        Returns: string
      }
      fn_locacion_libre: { Args: { p_path: string | null }; Returns: boolean }
      fn_locacion_registrar: {
        Args: {
          p_fecha_fin: string | null
          p_fecha_firma: string | null
          p_fecha_inicio: string | null
          p_nombre_archivo: string | null
          p_persona_id: string | null
          p_servicio: string | null
          p_storage_path: string | null
        }
        Returns: string
      }
      fn_locacion_terminar: {
        Args: { p_fecha: string | null; p_id: string | null; p_motivo: string | null }
        Returns: undefined
      }
      fn_locaciones_listar: {
        Args: { p_persona_id?: string | null }
        Returns: {
          anulado_at: string
          anulado_motivo: string
          anulado_por_nombre: string
          bytes: number
          es_digital: boolean
          estado: string
          fecha_fin: string
          fecha_firma: string
          fecha_inicio: string
          honorarios: number
          id: string
          mime: string
          nombre_archivo: string
          periodicidad: string
          persona: string
          persona_id: string
          registrado_at: string
          registrado_por_nombre: string
          servicio: string
          storage_path: string
          terminado_el: string
          terminado_motivo: string
          terminado_por_nombre: string
        }[]
      }
      fn_locaciones_tablero: {
        Args: never
        Returns: {
          contrato_id: string
          cubierto_hasta: string
          dias_restantes: number
          estado: string
          fecha_inicio: string
          n_contratos: number
          pendiente_firma: boolean
          persona: string
          persona_id: string
          sede: string
          servicio: string
          vinculo_actual: string
        }[]
      }
      fn_marca_apartada_reportar: {
        Args: {
          p_client_uuid: string | null
          p_motivo_otro?: string | null
          p_persona_id: string | null
          p_terminal_id?: string | null
          p_timestamp_cliente: string | null
          p_tipo: Database["public"]["Enums"]["tipo_marca"] | null
          p_ultimo_error?: string | null
        }
        Returns: string
      }
      fn_marca_apartada_resolver: {
        Args: { p_id: string | null; p_motivo: string | null; p_resolucion: string | null }
        Returns: Json
      }
      fn_marcar_alerta_resultado: {
        Args: { p_exito: boolean | null; p_id: string | null; p_nota?: string | null }
        Returns: undefined
      }
      fn_marcar_anuncio_leido: { Args: { p_id: string | null }; Returns: undefined }
      fn_marcar_memo_leido: { Args: { p_id: string | null }; Returns: string }
      fn_marcar_novedad_vista: {
        Args: { p_novedad_id: string | null }
        Returns: undefined
      }
      fn_marcas_apartadas: {
        Args: never
        Returns: {
          client_uuid: string
          fecha: string
          id: string
          persona: string
          persona_id: string
          reportada_at: string
          sede: string
          timestamp_cliente: string
          tipo: string
          ultimo_error: string
        }[]
      }
      fn_marcas_apartadas_resueltas: {
        Args: { p_client_uuids: string[] | null }
        Returns: string[]
      }
      fn_memos_recientes_respuesta_sancionado: {
        Args: { p_dias?: number | null }
        Returns: {
          correlativo: string
          firmado_at: string
          id: string
          nivel: string
          persona: string
          rechazado_at: string
          tipo_causal: string
        }[]
      }
      fn_mes_planilla_pagado: {
        Args: { p_anio: number | null; p_mes: number | null }
        Returns: boolean
      }
      fn_meses_y_dias: {
        Args: { p_desde: string | null; p_hasta: string | null }
        Returns: {
          dias: number
          meses: number
        }[]
      }
      fn_metas_cobertura: {
        Args: { p_desde: string; p_hasta: string; p_sede_id: string | null }
        Returns: {
          desde_min: number
          es_predeterminada: boolean
          fecha: string
          hasta_min: number
          lideres: number | null
          periodo_id: string
          periodo_nombre: string
          personal: number | null
          sede_id: string
        }[]
      }
      fn_mi_acceso: {
        Args: never
        Returns: {
          es_sistema: boolean
          modulos: string[]
          nivel: Database["public"]["Enums"]["rol_usuario"]
          pantalla_al_entrar: string
          rol_id: string
          rol_nombre: string
        }[]
      }
      fn_mi_bono_cumpleanos: {
        Args: never
        Returns: {
          anio: number
          documento_id: string
          entregado_el: string
          estado: string
          mes_cumpleanos: number
          monto: number
          pedido_el: string
          periodo_fin: string
          plazo_hasta: string
          via: string
        }[]
      }
      fn_mi_cuenta_de_tardanzas: { Args: { p_al?: string | null }; Returns: Json }
      fn_mi_disciplina: { Args: never; Returns: Json }
      fn_mi_firma: { Args: never; Returns: string }
      fn_mi_firma_config: {
        Args: never
        Returns: {
          estilo: string
          imagen: string
          tipo: string
        }[]
      }
      fn_mi_memo: { Args: { p_id: string | null }; Returns: Json }
      fn_mi_rango_actual: { Args: never; Returns: string }
      fn_mi_seguro: {
        Args: never
        Returns: {
          con_poliza: boolean
          cubre_hoy: boolean
          tipo: string
          tipo_nombre: string
        }[]
      }
      fn_mis_aceptaciones_terminos: {
        Args: never
        Returns: {
          aceptado_at: string
          modulo: string
          version: number
        }[]
      }
      fn_mis_boletas: {
        Args: never
        Returns: {
          actualizada: boolean
          boleta_id: string
          bytes: number
          estado: string
          fecha_fin: string
          fecha_ini: string
          firmada: boolean
          n_partes: number
          periodo_id: string
          publicada_at: string
          recibida_at: string
          tipo: string
          version_id: string
          version_n: number
          vista_at: string
        }[]
      }
      fn_mis_cargos: { Args: never; Returns: Json }
      fn_mis_medidas: {
        Args: never
        Returns: {
          creado_at: string
          cumplida_at: string
          id: string
          instruccion: string
          vigente_hasta: string
        }[]
      }
      fn_mis_memos: {
        Args: never
        Returns: {
          correlativo: string
          entregado_at: string
          firma_sancionado_confirmada_at: string
          id: string
          medio_entrega: string
          nivel: string
          sancionado_rechazo_firma_at: string
          tipo_causal: string
        }[]
      }
      fn_mis_memos_por_recibir: {
        Args: never
        Returns: {
          enviado_a_info_at: string
          id: string
        }[]
      }
      fn_mis_polizas: {
        Args: never
        Returns: {
          archivos: Json
          aseguradora: string
          beneficio_accidente: number
          beneficio_enfermedad: number
          cubre_hoy: boolean
          numero_poliza: string
          plan: string
          poliza_id: string
          producto: string
          producto_nombre: string
          vigente_desde: string
          vigente_hasta: string
        }[]
      }
      fn_mis_polizas_avisos: {
        Args: never
        Returns: {
          archivo_id: string
          archivo_subido_at: string
          creada_at: string
          poliza_id: string
          producto_nombre: string
        }[]
      }
      fn_mis_solicitudes_perfil: {
        Args: never
        Returns: {
          campo: string
          creada_at: string
          estado: string
          etiqueta: string
          id: string
          motivo: string
          resuelta_at: string
          valor_anterior: Json
          valor_propuesto: Json
        }[]
      }
      fn_mis_subvenciones_practicante: {
        Args: never
        Returns: {
          descanso_cumple: string
          descanso_devengado: number
          descanso_ganado: boolean
          descanso_pagado: number
          descanso_saldo: number
          media_sub_devengado: number
          media_sub_pagado: number
          media_sub_saldo: number
          semestre_desde: string
          semestre_hasta: string
          semestres_cumplidos: number
          sin_subvencion: boolean
          subvencion_mensual: number
        }[]
      }
      fn_modulos_de_rol: { Args: { p_rol_id: string | null }; Returns: string[] }
      fn_movilidad_revisiones_pedidas: {
        Args: { p_solo_pendientes?: boolean | null }
        Returns: Json
      }
      fn_nombre_clave: { Args: { p_texto: string | null }; Returns: string[] }
      fn_nombres_compatibles: {
        Args: { g1: string[] | null; g2: string[] | null; s1: string[] | null; s2: string[] | null }
        Returns: boolean
      }
      fn_nombres_parecidos: {
        Args: {
          p_apellidos_a: string | null
          p_apellidos_b: string | null
          p_nombres_a: string | null
          p_nombres_b: string | null
        }
        Returns: boolean
      }
      fn_objetivo_agregar: {
        Args: {
          p_anio: number | null
          p_descripcion: string | null
          p_indicaciones?: string | null
          p_mes: number | null
          p_persona_id: string | null
        }
        Returns: Json
      }
      fn_objetivo_editar: {
        Args: {
          p_descripcion: string | null
          p_indicaciones?: string | null
          p_item_id: string | null
        }
        Returns: undefined
      }
      fn_objetivo_eliminar: { Args: { p_item_id: string | null }; Returns: undefined }
      fn_objetivo_marcar: {
        Args: { p_cumplido: boolean | null; p_item_id: string | null }
        Returns: undefined
      }
      fn_objetivos_checklist: {
        Args: { p_anio: number | null; p_mes: number | null; p_persona_id?: string | null }
        Returns: Json
      }
      fn_objetivos_copiar_mes_anterior: {
        Args: { p_anio: number | null; p_mes: number | null; p_persona_id: string | null }
        Returns: Json
      }
      fn_objetivos_historial: {
        Args: {
          p_anio: number | null
          p_mes: number | null
          p_meses?: number | null
          p_persona_id: string | null
        }
        Returns: Json
      }
      fn_objetivos_resumen: {
        Args: { p_anio: number | null; p_mes: number | null }
        Returns: Json
      }
      fn_objetivos_sync_mes: {
        Args: { p_anio: number | null; p_mes: number | null; p_persona_id: string | null }
        Returns: undefined
      }
      fn_organo_titulo_x_cerrar: {
        Args: { p_hasta: string | null; p_id: string | null; p_motivo: string | null }
        Returns: undefined
      }
      fn_organo_titulo_x_guardar: {
        Args: {
          p_acta: string | null
          p_desde: string | null
          p_papel: string | null
          p_persona: string | null
          p_sede: string | null
        }
        Returns: string
      }
      fn_organigrama: { Args: never; Returns: Json }
      fn_organigrama_guardar: {
        Args: {
          p_bloque: string | null
          p_color?: string | null
          p_columna?: number | null
          p_discreto?: boolean | null
          p_distintivo?: string | null
          p_etiqueta?: string | null
          p_funcion: string | null
          p_nivel: number | null
          p_orden?: number | null
          p_persona_id: string | null
        }
        Returns: undefined
      }
      fn_organigrama_linea: {
        Args: { p_desde: string | null; p_hasta: string | null; p_tipo?: string | null }
        Returns: undefined
      }
      fn_organigrama_publicar: { Args: { p_publicar: boolean | null }; Returns: undefined }
      fn_organigrama_quitar: { Args: { p_persona_id: string | null }; Returns: undefined }
      fn_organos_titulo_x: {
        Args: never
        Returns: {
          acta: string
          desde: string
          hasta: string
          id: string
          nombre: string
          papel: string
          persona_id: string
          sede_codigo: string
          sede_nombre: string
        }[]
      }
      fn_otorgar_descanso_sustitutorio: {
        Args: {
          p_acta_ref?: string | null
          p_estado?: string | null
          p_fecha_descanso: string | null
          p_fecha_feriado: string | null
          p_motivo_fuera_de_plazo?: string | null
          p_persona_id: string | null
        }
        Returns: string
      }
      fn_pago_persona_desmarcar: {
        Args: { p_motivo: string | null; p_periodo_id: string | null; p_persona_id: string | null }
        Returns: undefined
      }
      fn_pago_persona_marcar: {
        Args: { p_periodo_id: string | null; p_persona_id: string | null }
        Returns: { creado_at: string; monto: number }[]
      }
      fn_pago_personas_estado: {
        Args: { p_periodo_id: string | null }
        Returns: {
          grupo: string
          marcado: boolean
          marcado_at: string | null
          marcado_por_nombre: string | null
          monto: number
          persona_id: string
        }[]
      }
      fn_papeles_cese: { Args: { p_persona_id: string | null }; Returns: Json }
      fn_parametro_cambiar: {
        Args: { p_motivo: string | null; p_parametro: string | null; p_valor: number | null }
        Returns: undefined
      }
      fn_parametro_comunicado: {
        Args: { p_antes: number | null; p_desde: string | null; p_nuevo: number | null; p_parametro: string | null }
        Returns: string
      }
      fn_parametro_cambiar_vigencia: {
        Args: {
          p_desde: string | null
          p_motivo: string | null
          p_parametro: string | null
          p_valor: number | null
        }
        Returns: undefined
      }
      fn_parametro_numero_en: {
        Args: { p_ruta: string[] | null; p_valor: Json | null }
        Returns: number
      }
      fn_parametro_periodo_pagado_desde: {
        Args: { p_alcance: string | null; p_desde: string | null }
        Returns: string
      }
      fn_parametro_valor_en: {
        Args: { p_fecha: string | null; p_parametro: string | null }
        Returns: number
      }
      fn_parametro_vista_previa: {
        Args: { p_desde: string | null; p_parametro: string | null; p_valor: number | null }
        Returns: {
          detalle: string
          persona: string
          vinculo: string
        }[]
      }
      fn_parametros_historial: {
        Args: { p_limite?: number | null; p_parametro?: string | null }
        Returns: {
          cambiado_at: string
          cambiado_por: string
          editable: boolean
          id: string
          motivo: string
          nombre: string
          origen: string
          parametro: string
          unidad: string
          valor_anterior: number
          valor_nuevo: number
        }[]
      }
      fn_parametros_listar: {
        Args: never
        Returns: {
          base: string
          clase: string
          descripcion: string
          editable: boolean
          es_defecto: boolean
          nombre: string
          parametro: string
          tipo_valor: string
          ultimo_cambio_at: string
          ultimo_cambio_por: string
          ultimo_motivo: string
          ultimo_origen: string
          roles_cambia: string[]
          puede_cambiar: boolean
          rige_por_fechas: boolean
          vigente_desde: string
          proximo_valor: number
          proximo_desde: string
          unidad: string
          valor_actual: number
          valor_defecto: number
          valor_max: number
          valor_min: number
        }[]
      }
      fn_pase_a_planilla_aplicar: {
        Args: { p_id: string | null }
        Returns: undefined
      }
      fn_pase_a_planilla_cancelar: {
        Args: { p_id: string | null; p_motivo: string | null }
        Returns: undefined
      }
      fn_pase_a_planilla_opciones: {
        Args: { p_persona_id: string | null }
        Returns: {
          aplicable_hoy: boolean
          choca_fin: string
          choca_ini: string
          clase: string
          desde: string
          falta_fecha: boolean
          imposible: string
          periodo_fin: string
          periodo_ini: string
          por_pagar: Json
        }[]
      }
      fn_pase_a_planilla_programar: {
        Args: { p_desde: string | null; p_persona_id: string | null }
        Returns: Json
      }
      fn_pases_a_planilla_tablero: {
        Args: never
        Returns: {
          aplicado_at: string
          aplicado_solo: boolean
          choca_fin: string
          choca_ini: string
          clase: string
          desde: string
          estado: string
          falta_fecha: boolean
          id: string
          imposible: string
          persona: string
          persona_id: string
          por_pagar: Json
          programado_at: string
          programado_por: string
          sede: string
        }[]
      }
      fn_pedir_revision: {
        Args: { p_comentario: string | null; p_fecha: string | null }
        Returns: undefined
      }
      fn_pedir_revision_contrato: {
        Args: { p_motivo: string | null }
        Returns: undefined
      }
      fn_pedir_revision_movilidad: {
        Args: { p_motivo: string | null }
        Returns: undefined
      }
      fn_periodo_grupos_estado: {
        Args: { p_periodo_id: string | null }
        Returns: {
          estado: string
          grupo: string
          pagado_at: string
          pagado_por_nombre: string
          personas: number
        }[]
      }
      fn_periodo_pagado: {
        Args: { p_grupo?: string | null; p_pagado: boolean | null; p_periodo_id: string | null }
        Returns: undefined
      }
      fn_periodos: { Args: never; Returns: Json }
      fn_permitir_bono_regular: {
        Args: { p_motivo: string | null; p_persona_id: string | null }
        Returns: string
      }
      fn_persona_actual_id: { Args: never; Returns: string }
      fn_persona_en_roster_terminal: {
        Args: { p_persona_id: string | null }
        Returns: boolean
      }
      fn_persona_le_corresponde_bono: {
        Args: { p_persona_id: string | null }
        Returns: boolean
      }
      fn_persona_le_corresponde_movilidad: {
        Args: { p_persona_id: string | null }
        Returns: boolean
      }
      fn_persona_liquidada: { Args: { p_persona_id: string | null }; Returns: boolean }
      fn_persona_marca_en_sede: {
        Args: { p_persona_id: string | null; p_sede_id: string | null }
        Returns: boolean
      }
      fn_personas_funciones: { Args: never; Returns: Json }
      fn_personas_parecidas: {
        Args: { p_apellidos: string | null; p_nombres: string | null }
        Returns: {
          apellidos: string
          estado: string
          fecha_cese: string
          fecha_ingreso: string
          nombres: string
          persona_id: string
          sede_codigo: string
        }[]
      }
      fn_personas_sin_horario_vigente: {
        Args: { p_dias?: number | null }
        Returns: {
          dias: number
          nombre: string
          nunca_tuvo_horario: boolean
          persona_id: string
          primer_dia: string
          sede: string
          ultimo_dia: string
        }[]
      }
      fn_planilla_calcular: {
        Args: { p_fin: string | null; p_ini: string | null; p_periodo_id?: string | null }
        Returns: Json
      }
      fn_planilla_calcular_nucleo: {
        Args: { p_fin: string | null; p_ini: string | null; p_periodo_id?: string | null }
        Returns: Json
      }
      fn_planilla_calcular_persona: {
        Args: { p_periodo_id: string | null; p_persona_id: string | null }
        Returns: Json
      }
      fn_planilla_congelar: {
        Args: {
          p_autor: string | null
          p_grupo?: string | null
          p_origen: string | null
          p_periodo_id: string | null
        }
        Returns: number
      }
      fn_planilla_congelar_pendientes: { Args: never; Returns: number }
      fn_planilla_foto_diferencias: {
        Args: { p_periodo_id: string | null }
        Returns: {
          diferencia: number
          nombre: string
          persona_id: string
          total_ahora: number
          total_foto: number
        }[]
      }
      fn_planilla_variacion: {
        Args: { p_periodo_id: string | null; p_previo_id?: string | null }
        Returns: Json
      }
      fn_poblacion_obligada: { Args: never; Returns: string[] }
      fn_politica_firmar_con_firma_empresa: {
        Args: {
          p_documento_html: string | null
          p_fecha_firma: string | null
          p_nota?: string | null
        }
        Returns: string
      }
      fn_politica_salarial_vigente: { Args: never; Returns: Json }
      fn_presentar_descargo: {
        Args: { p_id: string | null; p_texto: string | null }
        Returns: string
      }
      fn_provisiones: {
        Args: { p_as_of?: string | null; p_salario_asof?: string | null }
        Returns: Json
      }
      fn_proyeccion_periodo: { Args: { p_periodo_id: string | null }; Returns: Json }
      fn_proyeccion_planilla: {
        Args: { p_anio: number | null; p_mes: number | null }
        Returns: Json
      }
      fn_prueba_cargar_dni: {
        Args: { p_anverso: string | null; p_consentimiento: string | null; p_persona_id: string | null; p_reverso: string | null }
        Returns: string
      }
      fn_prueba_cerrar: {
        Args: {
          p_fecha_cese?: string | null
          p_motivo: string | null
          p_persona_id: string | null
          p_resultado: string | null
        }
        Returns: string
      }
      fn_prueba_dias_plazo: { Args: never; Returns: number }
      fn_prueba_dias_trabajados: {
        Args: { p_desde: string | null; p_hasta?: string | null; p_persona_id: string | null }
        Returns: number
      }
      fn_prueba_puede_actuar: {
        Args: { p_persona_id: string | null }
        Returns: boolean
      }
      fn_pruebas_abiertas: {
        Args: never
        Returns: {
          apellidos: string
          dias_plazo: number
          dias_trabajados: number
          dni_cargado: boolean
          horas_marcadas: number
          inicio: string
          nombres: string
          persona_id: string
          prueba_id: string
          registrada: boolean
          sede_codigo: string
          sede_id: string
          situacion: string
          ultima_jornada: string
        }[]
      }
      fn_pruebas_cierres_recientes: {
        Args: { p_horas?: number | null }
        Returns: {
          apellidos: string
          cerrada_at: string
          cerrada_fecha: string
          decidida_por: string
          dias_trabajados: number
          horas_marcadas: number
          motivo: string
          nombres: string
          persona_id: string
          prueba_id: string
          resultado: string
          sede_codigo: string
        }[]
      }
      fn_publicar_anuncio: {
        Args: { p_cuerpo: string | null; p_sede_id?: string | null; p_titulo: string | null }
        Returns: string
      }
      fn_publicar_documento: {
        Args: {
          p_documento: string | null
          p_etiqueta?: string | null
          p_notas?: string | null
          p_tipo: string | null
          p_titulo: string | null
          p_vigente_desde?: string | null
        }
        Returns: number
      }
      fn_publicar_semana: {
        Args: { p_lunes: string; p_motivo?: string | null; p_sede_id: string; p_turnos: Json }
        Returns: number
      }
      fn_puestos_del_dia: {
        Args: { p_fecha: string | null; p_sede_id: string | null }
        Returns: {
          desde: string | null
          hasta: string | null
          persona_id: string
        }[]
      }
      fn_puestos_resueltos: {
        Args: { p_desde: string; p_hasta: string }
        Returns: {
          desde: string | null
          fecha: string
          hasta: string | null
          origen: string
          persona_id: string
        }[]
      }
      fn_publicar_politica_salarial: {
        Args: { p_documento: string | null; p_notas?: string | null }
        Returns: Json
      }
      fn_puede_gestionar_objetivos: {
        Args: { p_persona_id: string | null }
        Returns: boolean
      }
      fn_quitar_aceptacion: {
        Args: {
          p_fecha: string | null
          p_motivo: string | null
          p_persona_id: string | null
          p_tipo: string | null
        }
        Returns: undefined
      }
      fn_quitar_descanso_sustitutorio: {
        Args: { p_id: string | null }
        Returns: undefined
      }
      fn_quitar_feriado: { Args: { p_fecha: string | null }; Returns: undefined }
      fn_quitar_justificacion: {
        Args: { p_fecha: string | null; p_persona_id: string | null }
        Returns: undefined
      }
      fn_quitar_levantamiento: {
        Args: { p_fecha: string | null; p_persona_id: string | null }
        Returns: undefined
      }
      fn_quitar_movimiento: {
        Args: { p_movimiento_id: string | null }
        Returns: undefined
      }
      fn_quitar_rendimiento: {
        Args: { p_anio: number | null; p_mes: number | null; p_persona_id: string | null }
        Returns: undefined
      }
      fn_quitar_revision: { Args: { p_fecha: string | null }; Returns: undefined }
      fn_quitar_turno: {
        Args: { p_fecha: string | null; p_persona_id: string | null }
        Returns: undefined
      }
      fn_quitar_vacaciones: { Args: { p_id: string | null }; Returns: undefined }
      fn_reabrir_dia: {
        Args: { p_motivo: string | null; p_persona_id: string | null }
        Returns: Json
      }
      fn_reactivar_marcaje: {
        Args: { p_marcaje_id: string | null; p_motivo: string | null }
        Returns: {
          anulada_at: string | null
          anulada_motivo: string | null
          anulada_por: string | null
          client_uuid: string
          confirmo_sin_refrigerio: boolean | null
          estado_revision: Database["public"]["Enums"]["estado_revision"]
          fecha_jornada: string | null
          id: string
          motivo_otro: string | null
          origen: Database["public"]["Enums"]["origen_marca"]
          persona_id: string
          sede_id: string
          server_received_at: string
          terminal_id: string | null
          timestamp_marca: string
          tipo: Database["public"]["Enums"]["tipo_marca"]
        }
        SetofOptions: {
          from: "*"
          to: "marcajes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_reactivar_persona: {
        Args: { p_persona_id: string | null }
        Returns: undefined
      }
      fn_recalcular_jornada: {
        Args: { p_fecha: string | null; p_persona_id: string | null }
        Returns: undefined
      }
      fn_rechazar_firma_memo: { Args: { p_id: string | null }; Returns: undefined }
      fn_recibir_cargos: { Args: { p_id: string | null }; Returns: string }
      fn_recibir_memo_digital: {
        Args: { p_firmar: boolean | null; p_id: string | null }
        Returns: undefined
      }
      fn_regenerar_pin: { Args: { p_persona_id: string | null }; Returns: string }
      fn_regimen_pension_divergentes: {
        Args: never
        Returns: {
          dice_la_ficha: string
          estado: string
          nombre: string
          paga_la_planilla: string
          persona_id: string
          tramo_desde: string
        }[]
      }
      fn_registrar_acta_descanso: {
        Args: { p_nombre?: string | null; p_path: string | null; p_referencia: string | null }
        Returns: string
      }
      fn_registrar_acuse_papel: {
        Args: {
          p_acusado_at?: string | null
          p_documento_id: string | null
          p_nota?: string | null
          p_path: string | null
          p_persona_id: string | null
        }
        Returns: undefined
      }
      fn_registrar_apertura_memo: { Args: { p_id: string | null }; Returns: undefined }
      fn_registrar_ausencia: {
        Args: {
          p_doc_colegiatura?: string | null
          p_doc_fecha?: string | null
          p_doc_profesional?: string | null
          p_fecha_fin: string | null
          p_fecha_inicio: string | null
          p_motivo?: string | null
          p_persona_id: string | null
          p_tipo: string | null
        }
        Returns: string
      }
      fn_registrar_desembolso: {
        Args: {
          p_anio: number | null
          p_fecha_pago: string | null
          p_monto: number | null
          p_nota?: string | null
          p_origen: string | null
          p_persona_id: string | null
          p_ventana: string | null
        }
        Returns: string
      }
      fn_registrar_marcaje: {
        Args: {
          p_client_uuid: string | null
          p_confirmo_sin_refrigerio?: boolean | null
          p_motivo_otro?: string | null
          p_origen?: Database["public"]["Enums"]["origen_marca"] | null
          p_persona_id: string | null
          p_sede_id?: string | null
          p_terminal_id?: string | null
          p_timestamp_cliente: string | null
          p_tipo: Database["public"]["Enums"]["tipo_marca"] | null
        }
        Returns: {
          anulada_at: string | null
          anulada_motivo: string | null
          anulada_por: string | null
          client_uuid: string
          confirmo_sin_refrigerio: boolean | null
          estado_revision: Database["public"]["Enums"]["estado_revision"]
          fecha_jornada: string | null
          id: string
          motivo_otro: string | null
          origen: Database["public"]["Enums"]["origen_marca"]
          persona_id: string
          sede_id: string
          server_received_at: string
          terminal_id: string | null
          timestamp_marca: string
          tipo: Database["public"]["Enums"]["tipo_marca"]
        }
        SetofOptions: {
          from: "*"
          to: "marcajes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      fn_registrar_mi_consentimiento: {
        Args: { p_finalidad: string | null; p_texto: string | null }
        Returns: undefined
      }
      fn_reglamento_no_acusado: {
        Args: { p_fecha: string | null; p_persona_id: string | null }
        Returns: string
      }
      fn_remuneracion_computable: {
        Args: {
          p_beneficio?: string | null
          p_fecha_ref: string | null
          p_persona_id: string | null
        }
        Returns: Json
      }
      fn_renovacion_bloqueo: {
        Args: { p_meses: number | null; p_persona: string | null }
        Returns: string
      }
      fn_renovacion_decidir: {
        Args: { p_decision: string | null; p_meses?: number | null; p_persona: string | null }
        Returns: undefined
      }
      fn_renovacion_deshacer: {
        Args: { p_persona: string | null }
        Returns: undefined
      }
      fn_renovacion_proponer: {
        Args: { p_motivo: string | null; p_persona: string | null; p_propone: boolean | null }
        Returns: undefined
      }
      fn_renovacion_registrar_borrador: {
        Args: {
          p_cargo: string | null
          p_datos: Json | null
          p_fin: string | null
          p_html: string | null
          p_inicio: string | null
          p_persona: string | null
          p_remuneracion: number | null
        }
        Returns: string
      }
      fn_renovaciones_de_mi_sede: {
        Args: never
        Returns: {
          cargo: string
          persona: string
          persona_id: string
          propuesta: boolean
          propuesta_motivo: string
          vence: string
        }[]
      }
      fn_renovaciones_tablero: {
        Args: never
        Returns: {
          bloqueo: string
          borrador_firmado: boolean
          borrador_id: string
          borrador_liberado: boolean
          cargo: string
          decision: string
          meses: number
          persona: string
          persona_id: string
          propuesta: boolean
          propuesta_motivo: string
          propuesta_por: string
          sede: string
          sede_id: string
          vence: string
        }[]
      }
      fn_repagar_periodo: {
        Args: { p_grupo?: string | null; p_motivo: string | null; p_periodo_id: string | null }
        Returns: Json
      }
      fn_reporte_abrir: { Args: { p_reporte: string | null }; Returns: string }
      fn_reporte_acceso: {
        Args: {
          p_autor: string | null
          p_contra_do: boolean | null
          p_mencionadas: string[] | null
          p_nivel: number | null
          p_sede: string | null
          p_via: string | null
          p_viewer: string | null
        }
        Returns: string
      }
      fn_reporte_adjuntar: {
        Args: { p_interno?: boolean | null; p_path: string | null; p_reporte: string | null }
        Returns: string
      }
      fn_reporte_adjuntos: {
        Args: { p_reporte: string | null }
        Returns: {
          bytes: number
          creado_at: string
          es_mio: boolean
          id: string
          interno: boolean
          mimetype: string
          storage_path: string
        }[]
      }
      fn_reporte_anotar_accion: {
        Args: { p_accion: string | null; p_nota: string | null; p_reporte: string | null }
        Returns: undefined
      }
      fn_reporte_archivo_libre: { Args: { p_path: string | null }; Returns: boolean }
      fn_reporte_cerrar: {
        Args: { p_reporte: string | null; p_resultado: string | null; p_texto: string | null }
        Returns: undefined
      }
      fn_reporte_crear: {
        Args: {
          p_espera?: string | null
          p_fecha_hecho: string | null
          p_involucradas?: string[] | null
          p_primera_vez?: boolean | null
          p_relato: string | null
          p_sede: string | null
          p_testigos?: string[] | null
          p_ticket?: string | null
          p_tipo: string | null
          p_urgente?: boolean | null
          p_via: string | null
          p_ya_conversado?: string | null
        }
        Returns: {
          codigo: string
          id: string
        }[]
      }
      fn_reporte_de_ruta: { Args: { p_path: string | null }; Returns: string }
      fn_reporte_derivar: {
        Args: { p_expediente: string | null; p_reporte: string | null }
        Returns: undefined
      }
      fn_reporte_detalle: {
        Args: { p_reporte: string | null }
        Returns: {
          autora: string
          cerrado_at: string
          cierre_resultado: string
          cierre_texto: string
          codigo: string
          creado_at: string
          espera: string
          estado: string
          fecha_hecho: string
          gestiona: string
          id: string
          mi_papel: string
          relato: string
          respuesta_vence_at: string
          sede_codigo: string
          tipo: string
          urgente: boolean
          via: string
        }[]
      }
      fn_reporte_en_revision: {
        Args: { p_reporte: string | null }
        Returns: undefined
      }
      fn_reporte_es_autor: { Args: { p_reporte: string | null }; Returns: boolean }
      fn_reporte_escalar: {
        Args: { p_motivo: string | null; p_reporte: string | null }
        Returns: undefined
      }
      fn_reporte_evento: {
        Args: { p_detalle?: Json | null; p_reporte: string | null; p_tipo: string | null }
        Returns: undefined
      }
      fn_reporte_eventos: {
        Args: { p_reporte: string | null }
        Returns: {
          at: string
          detalle: Json
          id: string
          quien: string
          tipo: string
        }[]
      }
      fn_reporte_expedientes: {
        Args: { p_reporte: string | null }
        Returns: {
          correlativo: string
          creado_at: string
          estado: string
          id: string
          nivel: string
          persona: string
        }[]
      }
      fn_reporte_gestora_inicial: {
        Args: { p_reporte: string | null }
        Returns: string
      }
      fn_reporte_hay_quien: {
        Args: { p_motivo: string | null; p_reporte: string | null }
        Returns: boolean
      }
      fn_reporte_hilo: {
        Args: { p_reporte: string | null }
        Returns: {
          creado_at: string
          es_mio: boolean
          id: string
          interno: boolean
          quien: string
          texto: string
        }[]
      }
      fn_reporte_indicios_delito: {
        Args: { p_nota: string | null; p_reporte: string | null }
        Returns: undefined
      }
      fn_reporte_lideres: {
        Args: { p_reporte: string | null }
        Returns: {
          id: string
          nombre: string
          sede_codigo: string
        }[]
      }
      fn_reporte_medida: {
        Args: {
          p_hasta?: string | null
          p_instruccion: string | null
          p_para: string | null
          p_reporte: string | null
        }
        Returns: string
      }
      fn_reporte_medida_cumplida: {
        Args: { p_medida: string | null }
        Returns: undefined
      }
      fn_reporte_medidas: {
        Args: { p_reporte: string | null }
        Returns: {
          creado_at: string
          cumplida_at: string
          id: string
          instruccion: string
          para: string
          vigente_hasta: string
        }[]
      }
      fn_reporte_mensaje: {
        Args: {
          p_interno?: boolean | null
          p_reporte: string | null
          p_responde_para?: string | null
          p_texto: string | null
        }
        Returns: string
      }
      fn_reporte_motivo: { Args: { p_reporte: string | null }; Returns: string }
      fn_reporte_motivo_de: {
        Args: { p_reporte: string | null; p_viewer: string | null }
        Returns: string
      }
      fn_reporte_nivel_persona: { Args: { p_persona: string | null }; Returns: number }
      fn_reporte_padron: {
        Args: never
        Returns: {
          cargo: string
          id: string
          nombre: string
          sede_codigo: string
        }[]
      }
      fn_reporte_personas: {
        Args: { p_reporte: string | null }
        Returns: {
          nombre: string
          papel: string
          persona_id: string
        }[]
      }
      fn_reporte_plazo_abrir: {
        Args: {
          p_clave: string | null
          p_desde: string | null
          p_reporte: string | null
          p_vence?: string | null
        }
        Returns: string
      }
      fn_reporte_plazo_cumplir: {
        Args: { p_clave: string | null; p_nota: string | null; p_reporte: string | null }
        Returns: undefined
      }
      fn_reporte_plazos: {
        Args: { p_reporte: string | null }
        Returns: {
          anulado_at: string
          clave: string
          cumplido_at: string
          descripcion: string
          duena: string
          norma: string
          nota: string
          vence_at: string
        }[]
      }
      fn_reporte_plazos_de_via: {
        Args: { p_reporte: string | null }
        Returns: undefined
      }
      fn_reporte_puede_gestionar: {
        Args: { p_reporte: string | null }
        Returns: boolean
      }
      fn_reporte_puede_ver: { Args: { p_reporte: string | null }; Returns: boolean }
      fn_reporte_puede_ver_archivo: {
        Args: { p_path: string | null }
        Returns: boolean
      }
      fn_reporte_quien_lo_leera: {
        Args: {
          p_involucradas: string[] | null
          p_sede: string | null
          p_testigos: string[] | null
          p_via: string | null
        }
        Returns: {
          cargo: string
        }[]
      }
      fn_reporte_reclasificar: {
        Args: { p_motivo: string | null; p_reporte: string | null; p_via: string | null }
        Returns: undefined
      }
      fn_reportes_bandeja: {
        Args: never
        Returns: {
          autora: string
          codigo: string
          creado_at: string
          estado: string
          gestiona: string
          id: string
          mi_motivo: string
          plazos_vencidos: number
          proximo_norma: string
          proximo_plazo: string
          proximo_vence_at: string
          sede_codigo: string
          semaforo: string
          tipo: string
          urgente: boolean
          via: string
        }[]
      }
      fn_reportes_mios: {
        Args: never
        Returns: {
          cerrado_at: string
          cierre_texto: string
          codigo: string
          creado_at: string
          estado: string
          id: string
          mensajes: number
          respuesta_vence_at: string
          sin_leer: number
          tipo: string
          ultimo_mensaje_at: string
          via: string
        }[]
      }
      fn_resellar_dia: {
        Args: { p_fecha: string | null; p_persona_id: string | null }
        Returns: undefined
      }
      fn_resolver_seguimiento_planilla: {
        Args: { p_id: string | null; p_nota?: string | null }
        Returns: undefined
      }
      fn_resolver_solicitud_perfil: {
        Args: { p_aprobar: boolean | null; p_id: string | null; p_motivo?: string | null }
        Returns: undefined
      }
      fn_resolver_solicitud_vacaciones: {
        Args: { p_aprobar: boolean | null; p_id: string | null; p_respuesta?: string | null }
        Returns: undefined
      }
      fn_responder_mensaje_encargada: {
        Args: { p_id: string | null; p_respuesta: string | null }
        Returns: undefined
      }
      fn_restaurar_documento: {
        Args: { p_documento_id: string | null }
        Returns: number
      }
      fn_revertir_pago: {
        Args: { p_grupo?: string | null; p_motivo: string | null; p_periodo_id: string | null }
        Returns: undefined
      }
      fn_revisiones_pedidas: {
        Args: { p_solo_pendientes?: boolean | null }
        Returns: Json
      }
      fn_rol_acceso_archivar: { Args: { p_rol_id: string | null }; Returns: undefined }
      fn_rol_acceso_asignar: {
        Args: { p_persona_id: string | null; p_rol_id: string | null }
        Returns: undefined
      }
      fn_rol_acceso_crear: {
        Args: {
          p_copiar_de?: string | null
          p_descripcion: string | null
          p_nivel: Database["public"]["Enums"]["rol_usuario"] | null
          p_nombre: string | null
        }
        Returns: string
      }
      fn_rol_acceso_de: {
        Args: {
          p_nivel: Database["public"]["Enums"]["rol_usuario"] | null
          p_persona_id: string | null
        }
        Returns: string
      }
      fn_rol_acceso_exigir_mio: {
        Args: { p_modulos: string[] | null }
        Returns: undefined
      }
      fn_rol_acceso_exigir_tocar: {
        Args: { p_rol_id: string | null }
        Returns: string
      }
      fn_rol_acceso_guardar: {
        Args: {
          p_modulos: string[] | null
          p_pantalla: string | null
          p_rol_id: string | null
          p_version: number | null
        }
        Returns: number
      }
      fn_rol_acceso_nombre_libre: {
        Args: { p_nombre: string | null; p_salvo: string | null }
        Returns: string
      }
      fn_rol_acceso_renombrar: {
        Args: { p_descripcion: string | null; p_nombre: string | null; p_rol_id: string | null }
        Returns: undefined
      }
      fn_rol_acceso_restaurar: {
        Args: { p_rol_id: string | null }
        Returns: undefined
      }
      fn_rol_actual: {
        Args: never
        Returns: Database["public"]["Enums"]["rol_usuario"]
      }
      fn_roles_acceso_actividad: {
        Args: { p_limite?: number | null }
        Returns: {
          accion: string
          antes: string
          clave: string
          despues: string
          detalle: Json
          hecho_at: string
          persona: string
          quien: string
          rol: string
        }[]
      }
      fn_roles_acceso_cuentas: {
        Args: never
        Returns: {
          con_cuenta: boolean
          foto_url: string
          nivel: Database["public"]["Enums"]["rol_usuario"]
          nombre: string
          persona_id: string
          rol_id: string
          sede: string
        }[]
      }
      fn_roles_acceso_listar: {
        Args: never
        Returns: {
          archivado: boolean
          descripcion: string
          es_sistema: boolean
          id: string
          modulos: string[]
          nivel: Database["public"]["Enums"]["rol_usuario"]
          nombre: string
          pantalla_al_entrar: string
          version: number
        }[]
      }
      fn_roles_acceso_recalcular: {
        Args: { p_rol_id?: string | null }
        Returns: undefined
      }
      fn_ruta_por_renovar: {
        Args: {
          p_costo_pasaje: number | null
          p_es_negativa: boolean | null
          p_fecha_firma: string | null
          p_firma_digital_at: string | null
        }
        Returns: string
      }
      fn_salarios_vigentes: {
        Args: never
        Returns: {
          persona_id: string
          rango: string
          salario_mensual_soles: number
          vigente_desde: string
        }[]
      }
      fn_sede_activa: {
        Args: { p_activa: boolean | null; p_codigo: string | null }
        Returns: undefined
      }
      fn_sede_actual_persona: { Args: never; Returns: string }
      fn_sede_actual_terminal: { Args: never; Returns: string }
      fn_seguro_adjuntar: {
        Args: {
          p_nombre_archivo: string | null
          p_poliza_id: string | null
          p_storage_path: string | null
          p_tipo: string | null
        }
        Returns: string
      }
      fn_seguro_anular: {
        Args: { p_id: string | null; p_motivo: string | null }
        Returns: undefined
      }
      fn_seguro_archivo_es_mio: { Args: { p_path: string | null }; Returns: boolean }
      fn_seguro_archivo_libre: { Args: { p_path: string | null }; Returns: boolean }
      fn_seguro_archivos: {
        Args: { p_poliza_id: string | null }
        Returns: {
          bytes: number
          id: string
          mime: string
          nombre_archivo: string
          retirado_at: string
          retirado_motivo: string
          retirado_por_nombre: string
          storage_path: string
          subido_at: string
          subido_por_nombre: string
          tipo: string
        }[]
      }
      fn_seguro_asegurados: {
        Args: { p_con_remuneracion?: boolean | null; p_producto: string | null }
        Returns: {
          activa: boolean
          apellidos: string
          aseguradora: string
          documento: string
          fecha_ingreso: string
          fecha_nacimiento: string
          nombre_segun_dni: string
          nombres: string
          numero_poliza: string
          persona_id: string
          poliza_id: string
          remuneracion: number
          sede: string
          tipo_documento: string
          tipo_vinculo: string
          vigente_desde: string
          vigente_hasta: string
        }[]
      }
      fn_seguro_asignar: {
        Args: {
          p_desde: string | null
          p_motivo: string | null
          p_persona_id: string | null
          p_tipo: string | null
        }
        Returns: string
      }
      fn_seguro_cambio_marcar: {
        Args: { p_fecha: string | null; p_id: string | null; p_nota?: string | null; p_paso: string | null }
        Returns: undefined
      }
      fn_seguro_corregir: {
        Args: {
          p_aseguradora: string | null
          p_beneficio_accidente: number | null
          p_beneficio_enfermedad: number | null
          p_id: string | null
          p_motivo: string | null
          p_nota: string | null
          p_numero_poliza: string | null
          p_plan: string | null
          p_prima_total: number | null
          p_prima_vence_el: string | null
          p_renueva_sola: boolean | null
          p_vigente_desde: string | null
          p_vigente_hasta: string | null
        }
        Returns: undefined
      }
      fn_seguro_datos_validos: {
        Args: {
          p_aseguradora: string | null
          p_beneficio_accidente: number | null
          p_beneficio_enfermedad: number | null
          p_nota: string | null
          p_numero_poliza: string | null
          p_plan: string | null
          p_prima_total: number | null
          p_prima_vence_el: string | null
          p_vigente_desde: string | null
          p_vigente_hasta: string | null
        }
        Returns: undefined
      }
      fn_seguro_historial: {
        Args: { p_id: string | null }
        Returns: {
          detalle: string
          evento: string
          hecho_at: string
          hecho_por: string
          motivo: string
        }[]
      }
      fn_seguro_marcar_paso: {
        Args: {
          p_fecha: string | null
          p_id: string | null
          p_motivo?: string | null
          p_paso: string | null
        }
        Returns: undefined
      }
      fn_seguro_registrar: {
        Args: {
          p_aseguradora: string | null
          p_beneficio_accidente: number | null
          p_beneficio_enfermedad: number | null
          p_nota: string | null
          p_numero_poliza: string | null
          p_persona_id: string | null
          p_plan: string | null
          p_prima_total: number | null
          p_prima_vence_el: string | null
          p_producto: string | null
          p_renueva_sola: boolean | null
          p_vigente_desde: string | null
          p_vigente_hasta: string | null
        }
        Returns: string
      }
      fn_seguro_registrar_varias: {
        Args: {
          p_aseguradora: string | null
          p_beneficio_accidente: number | null
          p_beneficio_enfermedad: number | null
          p_nota: string | null
          p_numero_poliza: string | null
          p_personas: string[] | null
          p_plan: string | null
          p_prima_total: number | null
          p_prima_vence_el: string | null
          p_producto: string | null
          p_renueva_sola: boolean | null
          p_vigente_desde: string | null
          p_vigente_hasta: string | null
        }
        Returns: {
          persona_id: string
          poliza_id: string
        }[]
      }
      fn_seguro_retirar_archivo: {
        Args: { p_id: string | null; p_motivo: string | null }
        Returns: undefined
      }
      fn_seguro_tipo_activar: {
        Args: { p_activo: boolean | null; p_clave: string | null; p_motivo: string | null }
        Returns: undefined
      }
      fn_seguro_tipo_crear: {
        Args: {
          p_con_poliza: boolean | null
          p_descripcion: string | null
          p_nombre: string | null
          p_principal: boolean | null
          p_texto_alta: string | null
          p_texto_baja: string | null
        }
        Returns: string
      }
      fn_seguro_tipo_editar: {
        Args: {
          p_clave: string | null
          p_descripcion: string | null
          p_nombre: string | null
          p_texto_alta: string | null
          p_texto_baja: string | null
        }
        Returns: undefined
      }
      fn_seguro_tipo_por_vinculo: {
        Args: { p_vinculo: string | null }
        Returns: string
      }
      fn_seguro_tipo_principal: {
        Args: { p_fecha: string | null; p_persona_id: string | null }
        Returns: string
      }
      fn_seguro_volver_al_automatico: {
        Args: { p_asignacion_id: string | null; p_hasta: string | null; p_motivo: string | null }
        Returns: undefined
      }
      fn_seguros_cambios: {
        Args: { p_persona_id?: string | null; p_solo_pendientes?: boolean | null }
        Returns: {
          a_nombre: string
          a_tipo: string
          alta_hecha_el: string
          alta_nota: string
          alta_pendiente: boolean
          alta_texto: string
          baja_hecha_el: string
          baja_nota: string
          baja_pendiente: boolean
          baja_texto: string
          creado_at: string
          de_nombre: string
          de_tipo: string
          detalle: string
          fecha: string
          id: string
          origen: string
          persona: string
          persona_activa: boolean
          persona_id: string
          sede: string
          vinculo_antes: string
          vinculo_despues: string
        }[]
      }
      fn_seguros_equipo: {
        Args: never
        Returns: {
          activa: boolean
          asignacion_desde: string
          asignacion_id: string
          asignacion_motivo: string
          con_poliza: boolean
          cubre_hoy: boolean
          en_planilla: boolean
          hueco: boolean
          origen: string
          persona: string
          persona_id: string
          practicante_modalidad: string
          sede: string
          tipo: string
          tipo_automatico: string
          tipo_automatico_nombre: string
          tipo_nombre: string
          tipo_vinculo: string
        }[]
      }
      fn_seguros_tablero: {
        Args: never
        Returns: {
          archivos: number
          aseguradora: string
          beneficio_accidente: number
          beneficio_enfermedad: number
          creada_at: string
          cubre_hoy: boolean
          factura_recibida_el: string
          firmada_el: string
          nota: string
          numero_poliza: string
          pagada_el: string
          persona: string
          persona_activa: boolean
          persona_id: string
          plan: string
          poliza_id: string
          prima_total: number
          prima_vence_el: string
          producto: string
          producto_nombre: string
          producto_principal: boolean
          renueva_sola: boolean
          sede: string
          vigente_desde: string
          vigente_hasta: string
        }[]
      }
      fn_seguros_tipos: {
        Args: never
        Returns: {
          activo: boolean
          aplica_a_vinculos: string[]
          archivado_motivo: string
          clave: string
          con_poliza: boolean
          de_sistema: boolean
          descripcion: string
          nombre: string
          personas: number
          polizas_vigentes: number
          principal: boolean
          texto_alta: string
          texto_baja: string
        }[]
      }
      fn_set_almuerzo_del_dia: {
        Args: {
          p_desde: string | null
          p_fecha: string
          p_minutos?: number | null
          p_persona_id: string
        }
        Returns: undefined
      }
      fn_set_almacen_del_dia: {
        Args: {
          p_fecha: string | null
          p_persona_id: string | null
          p_todo_el_turno: boolean | null
          p_tramos?: Json | null
        }
        Returns: undefined
      }
      fn_set_cargo: {
        Args: { p_cargo: string | null; p_persona_id: string | null }
        Returns: undefined
      }
      fn_set_categoria: {
        Args: {
          p_criterio: string | null
          p_funciones: string | null
          p_proposito: string | null
          p_rango: string | null
          p_requisitos: string | null
          p_salario_declarado: number | null
        }
        Returns: undefined
      }
      fn_set_con_hijos: {
        Args: { p_con_hijos: boolean | null; p_persona_id: string | null }
        Returns: undefined
      }
      fn_set_cuenta_de_servicio: {
        Args: { p_motivo?: string | null; p_persona_id: string | null; p_valor: boolean | null }
        Returns: undefined
      }
      fn_set_datos_personales: {
        Args: {
          p_celular?: string | null
          p_cuspp?: string | null
          p_direccion?: string | null
          p_discapacidad?: boolean | null
          p_discapacidad_conadis?: string | null
          p_emergencia_nombre?: string | null
          p_emergencia_telefono?: string | null
          p_emergencia_vinculo?: string | null
          p_entidad_bancaria?: string | null
          p_estado_civil?: string | null
          p_fecha_nacimiento?: string | null
          p_foto_dni_url?: string | null
          p_foto_personal_url?: string | null
          p_foto_profesional_url?: string | null
          p_genero?: string | null
          p_grado_instruccion?: string | null
          p_hijos_menores?: boolean | null
          p_nombre_dni?: string | null
          p_numero_cuenta?: string | null
          p_persona_id: string | null
        }
        Returns: undefined
      }
      fn_set_derechohabiente: {
        Args: {
          p_apellidos: string | null
          p_documento?: string | null
          p_essalud?: boolean | null
          p_fecha_nacimiento?: string | null
          p_id: string | null
          p_nombres: string | null
          p_nota?: string | null
          p_persona_id: string | null
          p_vida_ley?: boolean | null
          p_vinculo: string | null
        }
        Returns: string
      }
      fn_set_descanso: {
        Args: { p_fecha: string | null; p_persona_id: string | null }
        Returns: undefined
      }
      fn_set_devenga_beneficio: {
        Args: { p_beneficio: string | null; p_devenga: boolean | null; p_persona_id: string | null }
        Returns: undefined
      }
      fn_set_devenga_beneficios: {
        Args: { p_devenga: boolean | null; p_hasta?: string | null; p_persona_id: string | null }
        Returns: undefined
      }
      fn_set_documento: {
        Args: {
          p_documento: string | null
          p_motivo: string | null
          p_persona_id: string | null
          p_tipo_documento?: string | null
        }
        Returns: undefined
      }
      fn_set_email: {
        Args: { p_email: string | null; p_persona_id: string | null }
        Returns: undefined
      }
      fn_set_encargada_piso: {
        Args: { p_persona_id: string | null; p_valor: boolean | null }
        Returns: undefined
      }
      fn_set_fecha_ingreso: {
        Args: { p_fecha: string | null; p_persona_id: string | null }
        Returns: undefined
      }
      fn_set_feriado: {
        Args: { p_fecha: string | null; p_nombre: string | null }
        Returns: undefined
      }
      fn_set_fin_contrato: {
        Args: { p_fecha: string | null; p_motivo?: string | null; p_persona_id: string | null }
        Returns: undefined
      }
      fn_set_fin_contrato_nucleo: {
        Args: { p_fecha: string | null; p_motivo: string | null; p_persona_id: string | null }
        Returns: undefined
      }
      fn_set_funcion: {
        Args: { p_funcion: string | null; p_persona_id: string | null }
        Returns: undefined
      }
      fn_disponibilidad_enviar: {
        Args: {
          p_bloques: Json
          p_desde: string
          p_hasta: string | null
          p_motivo: string | null
          p_nota?: string | null
          p_tipo: string
        }
        Returns: string
      }
      fn_disponibilidad_registrar: {
        Args: {
          p_bloques: Json
          p_desde: string
          p_hasta: string | null
          p_horario_fijo?: boolean
          p_motivo: string | null
          p_nota?: string | null
          p_persona_id: string
          p_registro_detalle?: string | null
          p_registro_motivo?: string | null
          p_sustento?: string | null
          p_tipo: string
        }
        Returns: string
      }
      fn_disponibilidad_resolver: {
        Args: {
          p_decision: string
          p_horario_fijo?: boolean
          p_id: string
          p_respuesta?: string | null
          p_sustento?: string | null
        }
        Returns: undefined
      }
      fn_turno_cambio_candidatas: {
        Args: { p_fecha: string; p_persona_id?: string | null }
        Returns: { persona_id: string; nombre: string; hora_entrada: string; hora_salida: string }[]
      }
      fn_turno_cambio_contestar: {
        Args: { p_acepta: boolean; p_id: string; p_respuesta?: string | null }
        Returns: undefined
      }
      fn_turno_cambio_proponer: {
        Args: { p_comentario?: string | null; p_companera_id: string; p_fecha: string }
        Returns: string
      }
      fn_turno_cambio_proponer_por_pedido: {
        Args: { p_companera_id: string; p_pedido_id: string }
        Returns: string
      }
      fn_turno_cambio_resolver: {
        Args: { p_aprueba: boolean; p_id: string; p_respuesta?: string | null }
        Returns: undefined
      }
      fn_turno_cambio_retirar: {
        Args: { p_id: string }
        Returns: undefined
      }
      fn_turno_cambios_mios: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string; fecha: string; soy: string; otra_nombre: string
          mi_entrada: string; mi_salida: string; otra_entrada: string; otra_salida: string
          estado: string; comentario: string | null; respuesta_companera: string | null; respuesta: string | null
          lo_propuso_su_lider: boolean; creado_at: string; contestado_at: string | null; resuelto_at: string | null
        }[]
      }
      fn_turno_pedido_con_do: {
        Args: { p_creado_at: string; p_estado: string }
        Returns: boolean
      }
      fn_turno_pedido_crear: {
        Args: { p_comentario?: string | null; p_fecha: string; p_motivo: string; p_propuesta: string }
        Returns: string
      }
      fn_turno_pedido_responder: {
        Args: { p_id: string; p_resolucion: string; p_respuesta?: string | null }
        Returns: undefined
      }
      fn_turno_pedido_retirar: {
        Args: { p_id: string }
        Returns: undefined
      }
      fn_disponibilidad_retirar: {
        Args: { p_id: string }
        Returns: undefined
      }
      fn_disponibilidad_vigente: {
        Args: {
          p_aprobada_antes?: string | null
          p_desde: string
          p_hasta: string
          p_sede_id?: string | null
        }
        Returns: {
          desde: string | null
          estado: string
          fecha: string
          hasta: string | null
          persona_id: string
        }[]
      }
      fn_puede_resolver_disponibilidad: {
        Args: { p_persona_id: string }
        Returns: boolean
      }
      fn_sede_ventana_semanal: {
        Args: { p_sede_id: string }
        Returns: {
          abre: string
          cierra: string
          dia: number
        }[]
      }
      fn_autorizar_horas: {
        Args: {
          p_fecha: string
          p_horas: number | null
          p_motivo: string
          p_persona_id: string
          p_tipo: string | null
        }
        Returns: undefined
      }
      fn_set_jornada_pactada: {
        Args: {
          p_desde: string
          p_horas: number | null
          p_motivo: string
          p_persona_id: string
        }
        Returns: undefined
      }
      fn_horas_programadas_dia: {
        Args: { p_fecha: string; p_persona: string }
        Returns: number
      }
      fn_jornada_pactada_en: {
        Args: { p_dias: number; p_ini: string; p_persona: string }
        Returns: {
          base_periodo: number
          horas_semana: number
        }[]
      }
      fn_set_jornada: {
        Args: { p_horas: number | null; p_motivo: string; p_persona_id: string }
        Returns: undefined
      }
      fn_set_horario_en_fechas: {
        Args: {
          p_desde: string | null
          p_descansos?: boolean | null
          p_dia_abierto?: string | null
          p_dias: number[] | null
          p_entrada: string | null
          p_hasta?: string | null
          p_persona_id: string | null
          p_refrigerio?: number | null
          p_salida: string | null
        }
        Returns: number
      }
      fn_set_horario_semanal: {
        Args: {
          p_horario: Json | null
          p_motivo: string | null
          p_persona_id: string | null
          p_vigente_desde: string | null
        }
        Returns: undefined
      }
      fn_set_justificacion: {
        Args: {
          p_fecha: string | null
          p_motivo: string | null
          p_observacion?: string | null
          p_persona_id: string | null
        }
        Returns: undefined
      }
      fn_set_meta_cobertura:
        | {
            Args: { p_dia_semana: number | null; p_meta: number | null; p_sede_id: string | null }
            Returns: undefined
          }
        | {
            Args: {
              p_dia_semana: number | null
              p_meta_manana: number | null
              p_meta_tarde: number | null
              p_sede_id: string | null
            }
            Returns: undefined
          }
      fn_set_meta_encargadas: {
        Args: { p_dia_semana: number | null; p_meta: number | null; p_sede_id: string | null }
        Returns: undefined
      }
      fn_set_mi_firma: {
        Args: { p_dataurl: string | null; p_estilo?: string | null; p_tipo?: string | null }
        Returns: undefined
      }
      fn_set_objetivos: {
        Args: {
          p_anio: number | null
          p_cumplidos: number | null
          p_mes: number | null
          p_persona_id: string | null
          p_total?: number | null
        }
        Returns: undefined
      }
      fn_set_practicante_modalidad: {
        Args: { p_modalidad: string | null; p_persona_id: string | null }
        Returns: undefined
      }
      fn_set_puesto_base: {
        Args: { p_desde: string; p_motivo?: string | null; p_persona_id: string; p_puesto: string }
        Returns: undefined
      }
      fn_set_regimen_pension: {
        Args: { p_persona_id: string | null; p_regimen: string | null }
        Returns: undefined
      }
      fn_set_rendimiento: {
        Args: {
          p_anio: number | null
          p_etiqueta_codigo?: string | null
          p_mes: number | null
          p_persona_id: string | null
          p_porcentaje: number | null
        }
        Returns: undefined
      }
      fn_set_retencion_4ta: {
        Args: {
          p_constancia_hasta?: string | null
          p_modo: string | null
          p_persona_id: string | null
        }
        Returns: undefined
      }
      fn_set_rol: {
        Args: {
          p_nuevo_rol: Database["public"]["Enums"]["rol_usuario"] | null
          p_persona_id: string | null
        }
        Returns: undefined
      }
      fn_set_salario: {
        Args: {
          p_nota?: string | null
          p_persona_id: string | null
          p_rango: string | null
          p_salario: number | null
          p_vigente_desde: string | null
        }
        Returns: undefined
      }
      fn_set_sede_base: {
        Args: { p_persona_id: string | null; p_sede_id: string | null }
        Returns: undefined
      }
      fn_set_sueldo_base_legal: {
        Args: { p_monto: number | null; p_persona_id: string | null }
        Returns: undefined
      }
      fn_set_prueba_pactada: {
        Args: { p_dias: number | null; p_motivo: string | null; p_persona_id: string | null }
        Returns: undefined
      }
      fn_set_tipo_vinculo: {
        Args: { p_persona_id: string | null; p_tipo: string | null }
        Returns: undefined
      }
      fn_set_turno: {
        Args: {
          p_fecha: string | null
          p_hora_entrada: string | null
          p_hora_salida: string | null
          p_persona_id: string | null
        }
        Returns: undefined
      }
      fn_set_vacaciones: {
        Args: {
          p_fecha_fin: string | null
          p_fecha_inicio: string | null
          p_observacion?: string | null
          p_persona_id: string | null
        }
        Returns: string
      }
      fn_set_visible_todas_sedes: {
        Args: { p_persona_id: string | null; p_valor: boolean | null }
        Returns: undefined
      }
      fn_siguiente_tipo_esperado: {
        Args: { p_fecha: string | null; p_persona_id: string | null }
        Returns: Database["public"]["Enums"]["tipo_marca"]
      }
      fn_simular_planilla: {
        Args: { p_fin: string | null; p_ini: string | null }
        Returns: Json
      }
      fn_sin_constancia_del_reglamento: {
        Args: never
        Returns: {
          motivo: string
          persona_id: string
        }[]
      }
      fn_snapshot_valor_actual: {
        Args: { p_campo: string | null; p_persona_id: string | null }
        Returns: Json
      }
      fn_solicitar_vacaciones: {
        Args: {
          p_comentario?: string | null
          p_fecha_fin: string | null
          p_fecha_inicio: string | null
        }
        Returns: string
      }
      fn_solicitud_perfil_puede_escribir: {
        Args: { p_path: string | null }
        Returns: boolean
      }
      fn_solicitud_perfil_puede_leer: {
        Args: { p_path: string | null }
        Returns: boolean
      }
      fn_solicitud_perfil_ruta_congelada: {
        Args: { p_path: string | null }
        Returns: boolean
      }
      fn_solicitudes_perfil_pendientes: {
        Args: never
        Returns: {
          campo: string
          creada_at: string
          etiqueta: string
          id: string
          nombre: string
          persona_id: string
          rutas_adjuntas: string[]
          sede: string
          solo_do: boolean
          valor_anterior: Json
          valor_propuesto: Json
        }[]
      }
      fn_solicitudes_vacaciones: {
        Args: { p_solo_pendientes?: boolean | null }
        Returns: {
          comentario: string
          dias: number
          estado: string
          fecha_fin: string
          fecha_inicio: string
          id: string
          nombre: string
          pedida_at: string
          persona_id: string
          respuesta: string
          resuelta_at: string
          resuelta_por_nombre: string
          sede: string
        }[]
      }
      fn_subir_acta_descanso: {
        Args: { p_dataurl: string | null; p_nombre?: string | null; p_referencia: string | null }
        Returns: string
      }
      fn_subvenciones_practicante: { Args: { p_as_of?: string | null }; Returns: Json }
      fn_sumar_dias_habiles: {
        Args: { p_desde: string | null; p_dias: number | null }
        Returns: string
      }
      fn_sueldo_grupo_cambiar: {
        Args: { p_desde: string | null; p_grupo: string | null; p_monto: number | null; p_motivo: string | null; p_personas: string[] | null }
        Returns: Json
      }
      fn_sueldo_grupo_vista_previa: {
        Args: { p_grupo: string | null }
        Returns: { es_por_defecto: boolean; nombre: string; persona_id: string; rango: string; sueldo_actual: number }[]
      }
      fn_tardanza_es_medible: { Args: { p_minutos: number | null }; Returns: boolean }
      fn_tardanza_escalon: {
        Args: { p_persona_id: string | null }
        Returns: {
          bloqueado: boolean
          corte: string
          doc_previo: string
          minimo: number
          nivel_siguiente: string
          suspension_previa_dias: number
        }[]
      }
      fn_tardanza_escalon_al: {
        Args: { p_al: string | null; p_persona_id: string | null }
        Returns: {
          bloqueado: boolean
          corte: string
          doc_previo: string
          minimo: number
          nivel_siguiente: string
          suspension_previa_dias: number
        }[]
      }
      fn_tardanza_ya_documentada: {
        Args: { p_fecha: string | null; p_persona_id: string | null }
        Returns: boolean
      }
      fn_tardanzas_resumen: {
        Args: { p_as_of?: string | null }
        Returns: {
          minimo: number
          nivel_siguiente: string
          nombre: string
          persona_id: string
          sede: string
          sin_medir: number
          tardanzas_mes: number
          ultima_fecha: string
          umbral: string
        }[]
      }
      fn_terminal_prueba_dias: {
        Args: { p_persona_id: string | null }
        Returns: number
      }
      fn_tipeo_de_una_letra: {
        Args: { p_a: string | null; p_b: string | null }
        Returns: boolean
      }
      fn_tipos_ausencia: {
        Args: never
        Returns: {
          activo: boolean
          alerta_desde: number | null
          codigo: string
          descuenta_vacaciones: boolean
          nombre: string
          orden: number
          paga: boolean
          requiere_aprobacion: boolean
          requiere_documento: boolean
          ventana_alerta_dias: number | null
        }[]
        SetofOptions: {
          from: "*"
          to: "tipos_ausencia"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      fn_turno_texto: {
        Args: { p_entrada: string | null; p_es_descanso: boolean | null; p_salida: string | null }
        Returns: string
      }
      fn_vacaciones_por_atender: { Args: never; Returns: number }
      fn_turnos_borrador_descartar: {
        Args: { p_lunes: string; p_sede_id: string }
        Returns: boolean
      }
      fn_turnos_borrador_guardar: {
        Args: { p_dias: Json; p_lunes: string; p_notas?: Json; p_origen?: string; p_sede_id: string }
        Returns: string
      }
      fn_turnos_borrador_publicar: {
        Args: { p_lunes: string; p_motivo?: string | null; p_sede_id: string; p_turnos: Json }
        Returns: number
      }
      fn_vacaciones_por_vencer: {
        Args: { p_as_of?: string | null; p_dias?: number | null }
        Returns: {
          dias_para_vencer: number
          dias_pendientes: number
          fecha_ingreso: string
          persona: string
          persona_id: string
          records_sin_gozar: number
          records_vencidos: number
          sede: string
          vence_el: string
        }[]
      }
      fn_vacaciones_resumen: { Args: { p_as_of?: string | null }; Returns: Json }
      fn_vacaciones_saldo: {
        Args: { p_as_of?: string | null; p_persona_id: string | null }
        Returns: Json
      }
      fn_vacaciones_saldo_interno: {
        Args: { p_as_of?: string | null; p_persona_id: string | null }
        Returns: Json
      }
      fn_vacaciones_truncas: {
        Args: { p_fecha_cese: string | null; p_persona_id: string | null }
        Returns: Json
      }
      fn_validar_valor_propuesto: {
        Args: { p_campo: string | null; p_valor: Json | null }
        Returns: undefined
      }
      fn_ve_casos: { Args: never; Returns: boolean }
      fn_ventanas_de_regularidad: {
        Args: { p_fecha: string | null }
        Returns: {
          fin: string
          ini: string
          nombre: string
        }[]
      }
      fn_verificar_corrector: {
        Args: { p_persona_objetivo: string | null }
        Returns: string
      }
    }
    Enums: {
      estado_jornada:
        | "abierta"
        | "en_pausa"
        | "cerrada"
        | "auto_cerrada_pendiente"
        | "revisada"
      estado_revision: "normal" | "pendiente_revision" | "revisada"
      origen_marca:
        | "terminal"
        | "admin_correccion"
        | "auto_cierre"
        | "import_historico"
      rol_usuario: "integrante" | "supervisor_sede" | "lider_do" | "admin"
      tipo_marca:
        | "entrada"
        | "salida_final"
        | "salida_almuerzo"
        | "retorno_almuerzo"
        | "salida_personal"
        | "retorno_personal"
        | "salida_tramite"
        | "retorno_tramite"
        | "salida_medico"
        | "retorno_medico"
        | "salida_otro"
        | "retorno_otro"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      estado_jornada: [
        "abierta",
        "en_pausa",
        "cerrada",
        "auto_cerrada_pendiente",
        "revisada",
      ],
      estado_revision: ["normal", "pendiente_revision", "revisada"],
      origen_marca: [
        "terminal",
        "admin_correccion",
        "auto_cierre",
        "import_historico",
      ],
      rol_usuario: ["integrante", "supervisor_sede", "lider_do", "admin"],
      tipo_marca: [
        "entrada",
        "salida_final",
        "salida_almuerzo",
        "retorno_almuerzo",
        "salida_personal",
        "retorno_personal",
        "salida_tramite",
        "retorno_tramite",
        "salida_medico",
        "retorno_medico",
        "salida_otro",
        "retorno_otro",
      ],
    },
  },
} as const

