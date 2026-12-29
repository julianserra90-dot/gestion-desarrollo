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
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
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
      acopio_retiro_items: {
        Row: {
          cantidad: number
          id: string
          material_id: string
          orden: number
          precio_unitario: number | null
          retiro_id: string
        }
        Insert: {
          cantidad: number
          id?: string
          material_id: string
          orden?: number
          precio_unitario?: number | null
          retiro_id: string
        }
        Update: {
          cantidad?: number
          id?: string
          material_id?: string
          orden?: number
          precio_unitario?: number | null
          retiro_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "acopio_retiro_items_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materiales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acopio_retiro_items_retiro_id_fkey"
            columns: ["retiro_id"]
            isOneToOne: false
            referencedRelation: "acopio_retiros"
            referencedColumns: ["id"]
          },
        ]
      }
      acopio_retiros: {
        Row: {
          archivo_drive_id: string | null
          archivo_mime: string | null
          archivo_nombre: string | null
          archivo_tamano: number | null
          automatico: boolean
          creado_en: string
          deposito_id: string | null
          fecha: string
          gasto_id: string
          id: string
          numero: string | null
          observaciones: string | null
        }
        Insert: {
          archivo_drive_id?: string | null
          archivo_mime?: string | null
          archivo_nombre?: string | null
          archivo_tamano?: number | null
          automatico?: boolean
          creado_en?: string
          deposito_id?: string | null
          fecha: string
          gasto_id: string
          id?: string
          numero?: string | null
          observaciones?: string | null
        }
        Update: {
          archivo_drive_id?: string | null
          archivo_mime?: string | null
          archivo_nombre?: string | null
          archivo_tamano?: number | null
          automatico?: boolean
          creado_en?: string
          deposito_id?: string | null
          fecha?: string
          gasto_id?: string
          id?: string
          numero?: string | null
          observaciones?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "acopio_retiros_deposito_id_fkey"
            columns: ["deposito_id"]
            isOneToOne: false
            referencedRelation: "depositos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acopio_retiros_gasto_id_fkey"
            columns: ["gasto_id"]
            isOneToOne: false
            referencedRelation: "gastos"
            referencedColumns: ["id"]
          },
        ]
      }
      depositos: {
        Row: {
          creado_en: string
          direccion: string | null
          id: string
          nombre: string
        }
        Insert: {
          creado_en?: string
          direccion?: string | null
          id?: string
          nombre: string
        }
        Update: {
          creado_en?: string
          direccion?: string | null
          id?: string
          nombre?: string
        }
        Relationships: []
      }
      traslado_items: {
        Row: {
          cantidad: number
          gasto_id: string
          id: string
          material_id: string
          orden: number
          traslado_id: string
        }
        Insert: {
          cantidad: number
          gasto_id: string
          id?: string
          material_id: string
          orden?: number
          traslado_id: string
        }
        Update: {
          cantidad?: number
          gasto_id?: string
          id?: string
          material_id?: string
          orden?: number
          traslado_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "traslado_items_gasto_id_fkey"
            columns: ["gasto_id"]
            isOneToOne: false
            referencedRelation: "gastos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "traslado_items_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materiales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "traslado_items_traslado_id_fkey"
            columns: ["traslado_id"]
            isOneToOne: false
            referencedRelation: "traslados"
            referencedColumns: ["id"]
          },
        ]
      }
      traslados: {
        Row: {
          archivo_drive_id: string | null
          archivo_mime: string | null
          archivo_nombre: string | null
          archivo_tamano: number | null
          creado_en: string
          deposito_id: string
          fecha: string
          id: string
          numero: string | null
          obra_id: string
          observaciones: string | null
        }
        Insert: {
          archivo_drive_id?: string | null
          archivo_mime?: string | null
          archivo_nombre?: string | null
          archivo_tamano?: number | null
          creado_en?: string
          deposito_id: string
          fecha: string
          id?: string
          numero?: string | null
          obra_id: string
          observaciones?: string | null
        }
        Update: {
          archivo_drive_id?: string | null
          archivo_mime?: string | null
          archivo_nombre?: string | null
          archivo_tamano?: number | null
          creado_en?: string
          deposito_id?: string
          fecha?: string
          id?: string
          numero?: string | null
          obra_id?: string
          observaciones?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "traslados_deposito_id_fkey"
            columns: ["deposito_id"]
            isOneToOne: false
            referencedRelation: "depositos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "traslados_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      avances: {
        Row: {
          actualizado_en: string
          actualizado_por: string | null
          actualizado_por_nombre: string | null
          comentario: string | null
          desde_el_plano: boolean
          fecha_desde: string
          fecha_hasta: string
          id: string
          obra_id: string
          porcentaje: number
          rubro_id: string
        }
        Insert: {
          actualizado_en?: string
          actualizado_por?: string | null
          actualizado_por_nombre?: string | null
          comentario?: string | null
          desde_el_plano?: boolean
          fecha_desde?: string
          fecha_hasta?: string
          id?: string
          obra_id: string
          porcentaje?: number
          rubro_id: string
        }
        Update: {
          actualizado_en?: string
          actualizado_por?: string | null
          actualizado_por_nombre?: string | null
          comentario?: string | null
          desde_el_plano?: boolean
          fecha_desde?: string
          fecha_hasta?: string
          id?: string
          obra_id?: string
          porcentaje?: number
          rubro_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "avances_actualizado_por_fkey"
            columns: ["actualizado_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avances_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_caja"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "avances_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_resumen"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "avances_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avances_rubro_id_fkey"
            columns: ["rubro_id"]
            isOneToOne: false
            referencedRelation: "obra_presupuesto"
            referencedColumns: ["rubro_id"]
          },
          {
            foreignKeyName: "avances_rubro_id_fkey"
            columns: ["rubro_id"]
            isOneToOne: false
            referencedRelation: "rubros"
            referencedColumns: ["id"]
          },
        ]
      }
      avances_de_tarea: {
        Row: {
          cantidad: number
          comentario: string | null
          creado_en: string
          creado_por: string | null
          fecha: string
          fecha_inicio: string | null
          id: string
          obra_id: string
          piso: number | null
          tarea_id: string
        }
        Insert: {
          cantidad: number
          comentario?: string | null
          creado_en?: string
          creado_por?: string | null
          fecha?: string
          fecha_inicio?: string | null
          id?: string
          obra_id: string
          piso?: number | null
          tarea_id: string
        }
        Update: {
          cantidad?: number
          comentario?: string | null
          creado_en?: string
          creado_por?: string | null
          fecha?: string
          fecha_inicio?: string | null
          id?: string
          obra_id?: string
          piso?: number | null
          tarea_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "avances_de_tarea_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_caja"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "avances_de_tarea_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_resumen"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "avances_de_tarea_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avances_de_tarea_tarea_id_fkey"
            columns: ["tarea_id"]
            isOneToOne: false
            referencedRelation: "tareas"
            referencedColumns: ["id"]
          },
        ]
      }
      avances_del_plano: {
        Row: {
          cantidad: number
          creado_en: string
          creado_por: string | null
          fecha: string
          fecha_inicio: string | null
          id: string
          objeto: string
          obra_id: string
          piso: number
          planta_id: string
          tarea_id: string
        }
        Insert: {
          cantidad: number
          creado_en?: string
          creado_por?: string | null
          fecha?: string
          fecha_inicio?: string | null
          id?: string
          objeto: string
          obra_id: string
          piso: number
          planta_id: string
          tarea_id: string
        }
        Update: {
          cantidad?: number
          creado_en?: string
          creado_por?: string | null
          fecha?: string
          fecha_inicio?: string | null
          id?: string
          objeto?: string
          obra_id?: string
          piso?: number
          planta_id?: string
          tarea_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "avances_del_plano_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_caja"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "avances_del_plano_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_resumen"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "avances_del_plano_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avances_del_plano_planta_id_fkey"
            columns: ["planta_id"]
            isOneToOne: false
            referencedRelation: "plantas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avances_del_plano_tarea_id_fkey"
            columns: ["tarea_id"]
            isOneToOne: false
            referencedRelation: "tareas"
            referencedColumns: ["id"]
          },
        ]
      }
      certificado_rubros: {
        Row: {
          id: string
          certificado_id: string
          rubro_id: string
          cotizado: number
          avance_anterior: number
          avance_periodo: number
          avance_cargado: number | null
          cac_factor: number
          cac_mes: string | null
        }
        Insert: {
          id?: string
          certificado_id: string
          rubro_id: string
          cotizado: number
          avance_anterior?: number
          avance_periodo?: number
          avance_cargado?: number | null
          cac_factor?: number
          cac_mes?: string | null
        }
        Update: {
          id?: string
          certificado_id?: string
          rubro_id?: string
          cotizado?: number
          avance_anterior?: number
          avance_periodo?: number
          avance_cargado?: number | null
          cac_factor?: number
          cac_mes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "certificado_rubros_certificado_id_fkey"
            columns: ["certificado_id"]
            isOneToOne: false
            referencedRelation: "certificados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "certificado_rubros_rubro_id_fkey"
            columns: ["rubro_id"]
            isOneToOne: false
            referencedRelation: "rubros"
            referencedColumns: ["id"]
          },
        ]
      }
      certificados: {
        Row: {
          id: string
          obra_id: string
          proveedor_id: string
          numero: number
          desde: string
          hasta: string
          estado: string
          fondo_reparo_pct: number
          anticipo_descontado: number
          observaciones: string | null
          aprobado_en: string | null
          creado_por: string | null
          creado_en: string
        }
        Insert: {
          id?: string
          obra_id: string
          proveedor_id: string
          numero: number
          desde: string
          hasta: string
          estado?: string
          fondo_reparo_pct?: number
          anticipo_descontado?: number
          observaciones?: string | null
          aprobado_en?: string | null
          creado_por?: string | null
          creado_en?: string
        }
        Update: {
          id?: string
          obra_id?: string
          proveedor_id?: string
          numero?: number
          desde?: string
          hasta?: string
          estado?: string
          fondo_reparo_pct?: number
          anticipo_descontado?: number
          observaciones?: string | null
          aprobado_en?: string | null
          creado_por?: string | null
          creado_en?: string
        }
        Relationships: [
          {
            foreignKeyName: "certificados_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "certificados_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "proveedores"
            referencedColumns: ["id"]
          },
        ]
      }
      computo_item_desglose: {
        Row: {
          cantidad: number
          consumo: number | null
          consumo_unidad: string | null
          creado_en: string
          descripcion: string
          id: string
          item_id: string
          material_id: string | null
          orden: number
          precio_unitario: number
          presupuesto_id: string | null
          tipo: string
          unidad: string
          usar_cotizado: boolean
        }
        Insert: {
          cantidad?: number
          consumo?: number | null
          consumo_unidad?: string | null
          creado_en?: string
          descripcion: string
          id?: string
          item_id: string
          material_id?: string | null
          orden?: number
          precio_unitario?: number
          presupuesto_id?: string | null
          tipo: string
          unidad?: string
          usar_cotizado?: boolean
        }
        Update: {
          cantidad?: number
          consumo?: number | null
          consumo_unidad?: string | null
          creado_en?: string
          descripcion?: string
          id?: string
          item_id?: string
          material_id?: string | null
          orden?: number
          precio_unitario?: number
          presupuesto_id?: string | null
          tipo?: string
          unidad?: string
          usar_cotizado?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "computo_item_desglose_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "computo_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "computo_item_desglose_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materiales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "computo_item_desglose_presupuesto_id_fkey"
            columns: ["presupuesto_id"]
            isOneToOne: false
            referencedRelation: "presupuestos"
            referencedColumns: ["id"]
          },
        ]
      }
      computo_item_medicion: {
        Row: {
          a: number | null
          b: number | null
          c: number | null
          cantidad: number
          creado_en: string
          etiqueta: string | null
          forma: string
          id: string
          item_id: string
          nivel: string | null
          orden: number
          origen: string
          unidades: number
        }
        Insert: {
          a?: number | null
          b?: number | null
          c?: number | null
          cantidad?: number
          creado_en?: string
          etiqueta?: string | null
          forma?: string
          id?: string
          item_id: string
          nivel?: string | null
          orden?: number
          origen?: string
          unidades?: number
        }
        Update: {
          a?: number | null
          b?: number | null
          c?: number | null
          cantidad?: number
          creado_en?: string
          etiqueta?: string | null
          forma?: string
          id?: string
          item_id?: string
          nivel?: string | null
          orden?: number
          origen?: string
          unidades?: number
        }
        Relationships: [
          {
            foreignKeyName: "computo_item_medicion_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "computo_items"
            referencedColumns: ["id"]
          },
        ]
      }
      computo_items: {
        Row: {
          cantidad: number
          creado_en: string
          id: string
          nombre: string
          obra_id: string
          orden: number
          precio_integrado: number
          precio_mano_obra: number
          precio_materiales: number
          rubro_id: string
          subrubro: string | null
          tarea_id: string | null
          unidad: string
          usa_integrado: boolean
          usa_mano_obra: boolean
          usa_materiales: boolean
        }
        Insert: {
          cantidad?: number
          creado_en?: string
          id?: string
          nombre: string
          obra_id: string
          orden?: number
          precio_integrado?: number
          precio_mano_obra?: number
          precio_materiales?: number
          rubro_id: string
          subrubro?: string | null
          tarea_id?: string | null
          unidad: string
          usa_integrado?: boolean
          usa_mano_obra?: boolean
          usa_materiales?: boolean
        }
        Update: {
          cantidad?: number
          creado_en?: string
          id?: string
          nombre?: string
          obra_id?: string
          orden?: number
          precio_integrado?: number
          precio_mano_obra?: number
          precio_materiales?: number
          rubro_id?: string
          subrubro?: string | null
          tarea_id?: string | null
          unidad?: string
          usa_integrado?: boolean
          usa_mano_obra?: boolean
          usa_materiales?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "computo_items_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "computos"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "computo_items_rubro_id_fkey"
            columns: ["rubro_id"]
            isOneToOne: false
            referencedRelation: "obra_presupuesto"
            referencedColumns: ["rubro_id"]
          },
          {
            foreignKeyName: "computo_items_rubro_id_fkey"
            columns: ["rubro_id"]
            isOneToOne: false
            referencedRelation: "rubros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "computo_items_tarea_id_fkey"
            columns: ["tarea_id"]
            isOneToOne: false
            referencedRelation: "tareas"
            referencedColumns: ["id"]
          },
        ]
      }
      computos: {
        Row: {
          creado_en: string
          mes_precios: string
          obra_id: string
          observaciones: string | null
        }
        Insert: {
          creado_en?: string
          mes_precios?: string
          obra_id: string
          observaciones?: string | null
        }
        Update: {
          creado_en?: string
          mes_precios?: string
          obra_id?: string
          observaciones?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "computos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: true
            referencedRelation: "obra_caja"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "computos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: true
            referencedRelation: "obra_resumen"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "computos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: true
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      detalles: {
        Row: {
          ambito: string
          creado_en: string
          id: string
          nombre: string
        }
        Insert: {
          ambito?: string
          creado_en?: string
          id?: string
          nombre: string
        }
        Update: {
          ambito?: string
          creado_en?: string
          id?: string
          nombre?: string
        }
        Relationships: []
      }
      documento_archivos: {
        Row: {
          creado_en: string
          documento_id: string
          drive_file_id: string
          id: string
          mime_type: string | null
          nombre: string
          tamano: number | null
          tipo: string | null
        }
        Insert: {
          creado_en?: string
          documento_id: string
          drive_file_id: string
          id?: string
          mime_type?: string | null
          nombre: string
          tamano?: number | null
          tipo?: string | null
        }
        Update: {
          creado_en?: string
          documento_id?: string
          drive_file_id?: string
          id?: string
          mime_type?: string | null
          nombre?: string
          tamano?: number | null
          tipo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documento_archivos_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "documentos"
            referencedColumns: ["id"]
          },
        ]
      }
      documentos: {
        Row: {
          ambito: string
          creado_en: string
          estado: string
          fecha: string
          id: string
          nombre: string
          obra_id: string
          reemplaza_a: string | null
          rubro_id: string | null
          storage_path: string | null
          subido_por: string | null
          subido_por_nombre: string | null
          titulo: string | null
          version: string | null
        }
        Insert: {
          ambito: string
          creado_en?: string
          estado?: string
          fecha?: string
          id?: string
          nombre: string
          obra_id: string
          reemplaza_a?: string | null
          rubro_id?: string | null
          storage_path?: string | null
          subido_por?: string | null
          subido_por_nombre?: string | null
          titulo?: string | null
          version?: string | null
        }
        Update: {
          ambito?: string
          creado_en?: string
          estado?: string
          fecha?: string
          id?: string
          nombre?: string
          obra_id?: string
          reemplaza_a?: string | null
          rubro_id?: string | null
          storage_path?: string | null
          subido_por?: string | null
          subido_por_nombre?: string | null
          titulo?: string | null
          version?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documentos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_caja"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "documentos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_resumen"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "documentos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_reemplaza_a_fkey"
            columns: ["reemplaza_a"]
            isOneToOne: false
            referencedRelation: "documentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_rubro_id_fkey"
            columns: ["rubro_id"]
            isOneToOne: false
            referencedRelation: "obra_presupuesto"
            referencedColumns: ["rubro_id"]
          },
          {
            foreignKeyName: "documentos_rubro_id_fkey"
            columns: ["rubro_id"]
            isOneToOne: false
            referencedRelation: "rubros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_subido_por_fkey"
            columns: ["subido_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
        ]
      }
      edificios_referencia: {
        Row: {
          analizado_en: string | null
          ascensor: boolean | null
          barrio: string | null
          cocheras: number | null
          creado_en: string
          direccion: string
          esquina: boolean
          estudio: string
          etiqueta: string | null
          fondo_m: number | null
          frente_a_parque: boolean
          frente_m: number | null
          id: string
          ingreso: string | null
          link: string | null
          local_pb: boolean | null
          notas: string | null
          nucleo: string | null
          patios: string | null
          plantas_sobre_pb: number | null
          superficie_lote_m2: number | null
          tipologias: string | null
          unidades_funcionales: number | null
          unidades_por_planta: number | null
        }
        Insert: {
          analizado_en?: string | null
          ascensor?: boolean | null
          barrio?: string | null
          cocheras?: number | null
          creado_en?: string
          direccion: string
          esquina?: boolean
          estudio: string
          etiqueta?: string | null
          fondo_m?: number | null
          frente_a_parque?: boolean
          frente_m?: number | null
          id?: string
          ingreso?: string | null
          link?: string | null
          local_pb?: boolean | null
          notas?: string | null
          nucleo?: string | null
          patios?: string | null
          plantas_sobre_pb?: number | null
          superficie_lote_m2?: number | null
          tipologias?: string | null
          unidades_funcionales?: number | null
          unidades_por_planta?: number | null
        }
        Update: {
          analizado_en?: string | null
          ascensor?: boolean | null
          barrio?: string | null
          cocheras?: number | null
          creado_en?: string
          direccion?: string
          esquina?: boolean
          estudio?: string
          etiqueta?: string | null
          fondo_m?: number | null
          frente_a_parque?: boolean
          frente_m?: number | null
          id?: string
          ingreso?: string | null
          link?: string | null
          local_pb?: boolean | null
          notas?: string | null
          nucleo?: string | null
          patios?: string | null
          plantas_sobre_pb?: number | null
          superficie_lote_m2?: number | null
          tipologias?: string | null
          unidades_funcionales?: number | null
          unidades_por_planta?: number | null
        }
        Relationships: []
      }
      empresas: {
        Row: {
          creado_en: string
          id: string
          nombre: string
        }
        Insert: {
          creado_en?: string
          id?: string
          nombre: string
        }
        Update: {
          creado_en?: string
          id?: string
          nombre?: string
        }
        Relationships: []
      }
      foto_registros: {
        Row: {
          creado_en: string
          descripcion: string | null
          estado: string
          fecha: string
          id: string
          obra_id: string
          rubro_id: string | null
          subido_por: string | null
          subido_por_nombre: string | null
        }
        Insert: {
          creado_en?: string
          descripcion?: string | null
          estado?: string
          fecha: string
          id?: string
          obra_id: string
          rubro_id?: string | null
          subido_por?: string | null
          subido_por_nombre?: string | null
        }
        Update: {
          creado_en?: string
          descripcion?: string | null
          estado?: string
          fecha?: string
          id?: string
          obra_id?: string
          rubro_id?: string | null
          subido_por?: string | null
          subido_por_nombre?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "foto_registros_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_caja"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "foto_registros_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_resumen"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "foto_registros_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "foto_registros_rubro_id_fkey"
            columns: ["rubro_id"]
            isOneToOne: false
            referencedRelation: "obra_presupuesto"
            referencedColumns: ["rubro_id"]
          },
          {
            foreignKeyName: "foto_registros_rubro_id_fkey"
            columns: ["rubro_id"]
            isOneToOne: false
            referencedRelation: "rubros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "foto_registros_subido_por_fkey"
            columns: ["subido_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fotos: {
        Row: {
          creado_en: string
          drive_file_id: string | null
          id: string
          mime_type: string | null
          nombre: string | null
          orden: number
          registro_id: string
          storage_path: string | null
          tamano: number | null
        }
        Insert: {
          creado_en?: string
          drive_file_id?: string | null
          id?: string
          mime_type?: string | null
          nombre?: string | null
          orden?: number
          registro_id: string
          storage_path?: string | null
          tamano?: number | null
        }
        Update: {
          creado_en?: string
          drive_file_id?: string | null
          id?: string
          mime_type?: string | null
          nombre?: string | null
          orden?: number
          registro_id?: string
          storage_path?: string | null
          tamano?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fotos_registro_id_fkey"
            columns: ["registro_id"]
            isOneToOne: false
            referencedRelation: "foto_registros"
            referencedColumns: ["id"]
          },
        ]
      }
      gasto_facturas: {
        Row: {
          comprobante_drive_id: string | null
          comprobante_mime: string | null
          comprobante_nombre: string | null
          comprobante_tamano: number | null
          creado_en: string
          empresa_id: string
          gasto_id: string
          id: string
          monto: number
          monto_usd: number | null
          numero: string | null
          orden: number
        }
        Insert: {
          comprobante_drive_id?: string | null
          comprobante_mime?: string | null
          comprobante_nombre?: string | null
          comprobante_tamano?: number | null
          creado_en?: string
          empresa_id: string
          gasto_id: string
          id?: string
          monto: number
          monto_usd?: number | null
          numero?: string | null
          orden?: number
        }
        Update: {
          comprobante_drive_id?: string | null
          comprobante_mime?: string | null
          comprobante_nombre?: string | null
          comprobante_tamano?: number | null
          creado_en?: string
          empresa_id?: string
          gasto_id?: string
          id?: string
          monto?: number
          monto_usd?: number | null
          numero?: string | null
          orden?: number
        }
        Relationships: [
          {
            foreignKeyName: "gasto_facturas_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gasto_facturas_gasto_id_fkey"
            columns: ["gasto_id"]
            isOneToOne: false
            referencedRelation: "gastos"
            referencedColumns: ["id"]
          },
        ]
      }
      gasto_materiales: {
        Row: {
          cantidad: number
          creado_en: string
          gasto_id: string
          id: string
          material_id: string
          orden: number
          precio_unitario: number | null
        }
        Insert: {
          cantidad: number
          creado_en?: string
          gasto_id: string
          id?: string
          material_id: string
          orden?: number
          precio_unitario?: number | null
        }
        Update: {
          cantidad?: number
          creado_en?: string
          gasto_id?: string
          id?: string
          material_id?: string
          orden?: number
          precio_unitario?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "gasto_materiales_gasto_id_fkey"
            columns: ["gasto_id"]
            isOneToOne: false
            referencedRelation: "gastos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gasto_materiales_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materiales"
            referencedColumns: ["id"]
          },
        ]
      }
      gastos: {
        Row: {
          alicuota_iva: number | null
          caja_ars: number
          certificado_id: string | null
          caja_usd: number
          cargado_por: string | null
          compartido: boolean
          comprobante_drive_id: string | null
          comprobante_mime: string | null
          comprobante_nombre: string | null
          comprobante_path: string | null
          comprobante_tamano: number | null
          concepto: string | null
          cotizacion: number | null
          cotizacion_manual: boolean
          creado_en: string
          descuento_detalle: number
          empresa_factura_id: string | null
          empresa_pagadora_id: string | null
          empresa_receptora_id: string | null
          es_acopio: boolean
          estado: string
          fecha: string
          id: string
          iva: number | null
          moneda: string
          monto: number
          monto_caja: number | null
          monto_usd: number | null
          numero_factura: string | null
          obra_id: string
          observaciones: string | null
          pesos_con_dolares: boolean
          precios_con_iva: boolean
          presupuesto_id: string | null
          proveedor_id: string | null
          rubro_id: string | null
          tipo_factura: string | null
          tipo_gasto: string
          tipo_pago: string
        }
        Insert: {
          alicuota_iva?: number | null
          caja_ars?: number
          certificado_id?: string | null
          caja_usd?: number
          cargado_por?: string | null
          compartido?: boolean
          comprobante_drive_id?: string | null
          comprobante_mime?: string | null
          comprobante_nombre?: string | null
          comprobante_path?: string | null
          comprobante_tamano?: number | null
          concepto?: string | null
          cotizacion?: number | null
          cotizacion_manual?: boolean
          creado_en?: string
          descuento_detalle?: number
          empresa_factura_id?: string | null
          empresa_pagadora_id?: string | null
          empresa_receptora_id?: string | null
          es_acopio?: boolean
          estado?: string
          fecha: string
          id?: string
          iva?: number | null
          moneda?: string
          monto: number
          monto_caja?: number | null
          monto_usd?: number | null
          numero_factura?: string | null
          obra_id: string
          observaciones?: string | null
          pesos_con_dolares?: boolean
          precios_con_iva?: boolean
          presupuesto_id?: string | null
          proveedor_id?: string | null
          rubro_id?: string | null
          tipo_factura?: string | null
          tipo_gasto?: string
          tipo_pago?: string
        }
        Update: {
          alicuota_iva?: number | null
          caja_ars?: number
          certificado_id?: string | null
          caja_usd?: number
          cargado_por?: string | null
          compartido?: boolean
          comprobante_drive_id?: string | null
          comprobante_mime?: string | null
          comprobante_nombre?: string | null
          comprobante_path?: string | null
          comprobante_tamano?: number | null
          concepto?: string | null
          cotizacion?: number | null
          cotizacion_manual?: boolean
          creado_en?: string
          descuento_detalle?: number
          empresa_factura_id?: string | null
          empresa_pagadora_id?: string | null
          empresa_receptora_id?: string | null
          es_acopio?: boolean
          estado?: string
          fecha?: string
          id?: string
          iva?: number | null
          moneda?: string
          monto?: number
          monto_caja?: number | null
          monto_usd?: number | null
          numero_factura?: string | null
          obra_id?: string
          observaciones?: string | null
          pesos_con_dolares?: boolean
          precios_con_iva?: boolean
          presupuesto_id?: string | null
          proveedor_id?: string | null
          rubro_id?: string | null
          tipo_factura?: string | null
          tipo_gasto?: string
          tipo_pago?: string
        }
        Relationships: [
          {
            foreignKeyName: "gastos_certificado_id_fkey"
            columns: ["certificado_id"]
            isOneToOne: false
            referencedRelation: "certificados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gastos_cargado_por_fkey"
            columns: ["cargado_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gastos_empresa_factura_id_fkey"
            columns: ["empresa_factura_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gastos_empresa_pagadora_id_fkey"
            columns: ["empresa_pagadora_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gastos_empresa_receptora_id_fkey"
            columns: ["empresa_receptora_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gastos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_caja"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "gastos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_resumen"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "gastos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gastos_presupuesto_id_fkey"
            columns: ["presupuesto_id"]
            isOneToOne: false
            referencedRelation: "presupuestos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gastos_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "proveedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gastos_rubro_id_fkey"
            columns: ["rubro_id"]
            isOneToOne: false
            referencedRelation: "obra_presupuesto"
            referencedColumns: ["rubro_id"]
          },
          {
            foreignKeyName: "gastos_rubro_id_fkey"
            columns: ["rubro_id"]
            isOneToOne: false
            referencedRelation: "rubros"
            referencedColumns: ["id"]
          },
        ]
      }
      gastos_borradores: {
        Row: {
          actualizado_en: string
          campos: Json
          cargado_por: string | null
          comprobante_drive_id: string | null
          comprobante_mime: string | null
          comprobante_nombre: string | null
          comprobante_tamano: number | null
          creado_en: string
          id: string
          obra_id: string
        }
        Insert: {
          actualizado_en?: string
          campos?: Json
          cargado_por?: string | null
          comprobante_drive_id?: string | null
          comprobante_mime?: string | null
          comprobante_nombre?: string | null
          comprobante_tamano?: number | null
          creado_en?: string
          id?: string
          obra_id: string
        }
        Update: {
          actualizado_en?: string
          campos?: Json
          cargado_por?: string | null
          comprobante_drive_id?: string | null
          comprobante_mime?: string | null
          comprobante_nombre?: string | null
          comprobante_tamano?: number | null
          creado_en?: string
          id?: string
          obra_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gastos_borradores_cargado_por_fkey"
            columns: ["cargado_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gastos_borradores_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_caja"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "gastos_borradores_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_resumen"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "gastos_borradores_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      indices_cac: {
        Row: {
          creado_en: string
          mes: string
          valor: number
        }
        Insert: {
          creado_en?: string
          mes: string
          valor: number
        }
        Update: {
          creado_en?: string
          mes?: string
          valor?: number
        }
        Relationships: []
      }
      ingresos: {
        Row: {
          aportante: string | null
          cargado_por: string | null
          comprobante_drive_id: string | null
          comprobante_mime: string | null
          comprobante_nombre: string | null
          comprobante_tamano: number | null
          concepto: string
          cotizacion: number | null
          creado_en: string
          empresa_id: string | null
          fecha: string
          id: string
          inversor_id: string | null
          moneda: string
          monto: number
          monto_usd: number | null
          obra_id: string
          observaciones: string | null
          origen: string
          previsto_id: string | null
        }
        Insert: {
          aportante?: string | null
          cargado_por?: string | null
          comprobante_drive_id?: string | null
          comprobante_mime?: string | null
          comprobante_nombre?: string | null
          comprobante_tamano?: number | null
          concepto: string
          cotizacion?: number | null
          creado_en?: string
          empresa_id?: string | null
          fecha: string
          id?: string
          inversor_id?: string | null
          moneda?: string
          monto: number
          monto_usd?: number | null
          obra_id: string
          observaciones?: string | null
          origen: string
          previsto_id?: string | null
        }
        Update: {
          aportante?: string | null
          cargado_por?: string | null
          comprobante_drive_id?: string | null
          comprobante_mime?: string | null
          comprobante_nombre?: string | null
          comprobante_tamano?: number | null
          concepto?: string
          cotizacion?: number | null
          creado_en?: string
          empresa_id?: string | null
          fecha?: string
          id?: string
          inversor_id?: string | null
          moneda?: string
          monto?: number
          monto_usd?: number | null
          obra_id?: string
          observaciones?: string | null
          origen?: string
          previsto_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ingresos_cargado_por_fkey"
            columns: ["cargado_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ingresos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ingresos_inversor_id_fkey"
            columns: ["inversor_id"]
            isOneToOne: false
            referencedRelation: "inversores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ingresos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_caja"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "ingresos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_resumen"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "ingresos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ingresos_previsto_id_fkey"
            columns: ["previsto_id"]
            isOneToOne: false
            referencedRelation: "ingresos_previstos"
            referencedColumns: ["id"]
          },
        ]
      }
      ingresos_previstos: {
        Row: {
          creado_en: string
          detalle: string
          empresa_id: string
          fecha_prevista: string
          id: string
          moneda: string
          monto: number
          numero_cuota: number
          obra_id: string
          observaciones: string | null
          serie_id: string
        }
        Insert: {
          creado_en?: string
          detalle: string
          empresa_id: string
          fecha_prevista: string
          id?: string
          moneda?: string
          monto: number
          numero_cuota: number
          obra_id: string
          observaciones?: string | null
          serie_id?: string
        }
        Update: {
          creado_en?: string
          detalle?: string
          empresa_id?: string
          fecha_prevista?: string
          id?: string
          moneda?: string
          monto?: number
          numero_cuota?: number
          obra_id?: string
          observaciones?: string | null
          serie_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ingresos_previstos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ingresos_previstos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_caja"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "ingresos_previstos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_resumen"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "ingresos_previstos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      inversores: {
        Row: {
          apellido: string | null
          comprometido_ars: number
          comprometido_usd: number
          creado_en: string
          id: string
          nombre: string
          obra_id: string
          observaciones: string | null
          tipo: string
        }
        Insert: {
          apellido?: string | null
          comprometido_ars?: number
          comprometido_usd?: number
          creado_en?: string
          id?: string
          nombre: string
          obra_id: string
          observaciones?: string | null
          tipo: string
        }
        Update: {
          apellido?: string | null
          comprometido_ars?: number
          comprometido_usd?: number
          creado_en?: string
          id?: string
          nombre?: string
          obra_id?: string
          observaciones?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "inversores_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_caja"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "inversores_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_resumen"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "inversores_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      lote_pagos: {
        Row: {
          categoria: string
          compartido: boolean
          comprobante_drive_id: string | null
          comprobante_mime: string | null
          comprobante_nombre: string | null
          comprobante_tamano: number | null
          concepto: string
          cotizacion: number | null
          creado_en: string
          empresa_id: string | null
          fecha: string
          id: string
          moneda: string
          monto: number
          obra_id: string
          observaciones: string | null
        }
        Insert: {
          categoria: string
          compartido?: boolean
          comprobante_drive_id?: string | null
          comprobante_mime?: string | null
          comprobante_nombre?: string | null
          comprobante_tamano?: number | null
          concepto: string
          cotizacion?: number | null
          creado_en?: string
          empresa_id?: string | null
          fecha?: string
          id?: string
          moneda?: string
          monto: number
          obra_id: string
          observaciones?: string | null
        }
        Update: {
          categoria?: string
          compartido?: boolean
          comprobante_drive_id?: string | null
          comprobante_mime?: string | null
          comprobante_nombre?: string | null
          comprobante_tamano?: number | null
          concepto?: string
          cotizacion?: number | null
          creado_en?: string
          empresa_id?: string | null
          fecha?: string
          id?: string
          moneda?: string
          monto?: number
          obra_id?: string
          observaciones?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lote_pagos_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lote_pagos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_caja"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "lote_pagos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_resumen"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "lote_pagos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      material_presentaciones: {
        Row: {
          contenido: number
          creado_en: string
          id: string
          material_id: string
          nombre: string
          unidad: string
        }
        Insert: {
          contenido: number
          creado_en?: string
          id?: string
          material_id: string
          nombre: string
          unidad: string
        }
        Update: {
          contenido?: number
          creado_en?: string
          id?: string
          material_id?: string
          nombre?: string
          unidad?: string
        }
        Relationships: [
          {
            foreignKeyName: "material_presentaciones_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materiales"
            referencedColumns: ["id"]
          },
        ]
      }
      materiales: {
        Row: {
          contenido: number | null
          contenido_unidad: string | null
          creado_en: string
          id: string
          nombre: string
          rubro_id: string | null
          unidad: string
        }
        Insert: {
          contenido?: number | null
          contenido_unidad?: string | null
          creado_en?: string
          id?: string
          nombre: string
          rubro_id?: string | null
          unidad: string
        }
        Update: {
          contenido?: number | null
          contenido_unidad?: string | null
          creado_en?: string
          id?: string
          nombre?: string
          rubro_id?: string | null
          unidad?: string
        }
        Relationships: [
          {
            foreignKeyName: "materiales_rubro_id_fkey"
            columns: ["rubro_id"]
            isOneToOne: false
            referencedRelation: "obra_presupuesto"
            referencedColumns: ["rubro_id"]
          },
          {
            foreignKeyName: "materiales_rubro_id_fkey"
            columns: ["rubro_id"]
            isOneToOne: false
            referencedRelation: "rubros"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_proveedores: {
        Row: {
          creado_en: string
          obra_id: string
          proveedor_id: string
        }
        Insert: {
          creado_en?: string
          obra_id: string
          proveedor_id: string
        }
        Update: {
          creado_en?: string
          obra_id?: string
          proveedor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "obra_proveedores_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_caja"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "obra_proveedores_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_resumen"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "obra_proveedores_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_proveedores_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "proveedores"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_socios: {
        Row: {
          empresa_id: string
          obra_id: string
          porcentaje: number
        }
        Insert: {
          empresa_id: string
          obra_id: string
          porcentaje: number
        }
        Update: {
          empresa_id?: string
          obra_id?: string
          porcentaje?: number
        }
        Relationships: [
          {
            foreignKeyName: "obra_socios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_socios_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_caja"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "obra_socios_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_resumen"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "obra_socios_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      obras: {
        Row: {
          archivada_en: string | null
          creado_en: string
          domicilio: string | null
          estado: string
          fecha_fin_estimada: string | null
          fecha_inicio: string | null
          id: string
          imagen_drive_id: string | null
          imagen_mime: string | null
          imagen_nombre: string | null
          imagen_tamano: number | null
          lote_circunscripcion: string | null
          lote_detalle: string | null
          lote_manzana: string | null
          lote_parcela: string | null
          lote_partida: string | null
          lote_propietario: string | null
          lote_seccion: string | null
          lote_superficie_m2: number | null
          lote_valor_usd: number | null
          lote_vendedor: string | null
          nombre: string
          pisos: number | null
          presupuesto: number | null
          slug: string
          sup_construccion_m2: number | null
          sup_construccion_plantas_m2: number | null

          sup_lote_plantas_m2: number | null
          sup_venta_m2: number | null
          sup_venta_plantas_m2: number | null
          ubicacion: string | null
          unidades_funcionales: number | null
          valor_m2_usd: number | null
          venta_pct_cubierta: number
          venta_pct_descubierta: number
          venta_pct_semicubierta: number
          valor_venta_m2_usd: number | null
        }
        Insert: {
          archivada_en?: string | null
          creado_en?: string
          domicilio?: string | null
          estado?: string
          fecha_fin_estimada?: string | null
          fecha_inicio?: string | null
          id?: string
          imagen_drive_id?: string | null
          imagen_mime?: string | null
          imagen_nombre?: string | null
          imagen_tamano?: number | null
          lote_circunscripcion?: string | null
          lote_detalle?: string | null
          lote_manzana?: string | null
          lote_parcela?: string | null
          lote_partida?: string | null
          lote_propietario?: string | null
          lote_seccion?: string | null
          lote_superficie_m2?: number | null
          lote_valor_usd?: number | null
          lote_vendedor?: string | null
          nombre: string
          pisos?: number | null
          presupuesto?: number | null
          slug: string
          sup_construccion_m2?: number | null
          sup_construccion_plantas_m2?: number | null

          sup_lote_plantas_m2?: number | null
          sup_venta_m2?: number | null
          sup_venta_plantas_m2?: number | null
          ubicacion?: string | null
          unidades_funcionales?: number | null
          valor_m2_usd?: number | null
          venta_pct_cubierta?: number
          venta_pct_descubierta?: number
          venta_pct_semicubierta?: number
          valor_venta_m2_usd?: number | null
        }
        Update: {
          archivada_en?: string | null
          creado_en?: string
          domicilio?: string | null
          estado?: string
          fecha_fin_estimada?: string | null
          fecha_inicio?: string | null
          id?: string
          imagen_drive_id?: string | null
          imagen_mime?: string | null
          imagen_nombre?: string | null
          imagen_tamano?: number | null
          lote_circunscripcion?: string | null
          lote_detalle?: string | null
          lote_manzana?: string | null
          lote_parcela?: string | null
          lote_partida?: string | null
          lote_propietario?: string | null
          lote_seccion?: string | null
          lote_superficie_m2?: number | null
          lote_valor_usd?: number | null
          lote_vendedor?: string | null
          nombre?: string
          pisos?: number | null
          presupuesto?: number | null
          slug?: string
          sup_construccion_m2?: number | null
          sup_construccion_plantas_m2?: number | null

          sup_lote_plantas_m2?: number | null
          sup_venta_m2?: number | null
          sup_venta_plantas_m2?: number | null
          ubicacion?: string | null
          unidades_funcionales?: number | null
          valor_m2_usd?: number | null
          venta_pct_cubierta?: number
          venta_pct_descubierta?: number
          venta_pct_semicubierta?: number
          valor_venta_m2_usd?: number | null
        }
        Relationships: []
      }
      perfiles: {
        Row: {
          creado_en: string
          empresa_id: string | null
          id: string
          nombre: string
          rol: string
        }
        Insert: {
          creado_en?: string
          empresa_id?: string | null
          id: string
          nombre: string
          rol?: string
        }
        Update: {
          creado_en?: string
          empresa_id?: string | null
          id?: string
          nombre?: string
          rol?: string
        }
        Relationships: [
          {
            foreignKeyName: "perfiles_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      pisos: {
        Row: {
          altura: number
          cota: number
          creado_en: string
          id: string
          nombre: string
          numero: number
          obra_id: string
          planta_id: string | null
        }
        Insert: {
          altura: number
          cota: number
          creado_en?: string
          id?: string
          nombre?: string
          numero: number
          obra_id: string
          planta_id?: string | null
        }
        Update: {
          altura?: number
          cota?: number
          creado_en?: string
          id?: string
          nombre?: string
          numero?: number
          obra_id?: string
          planta_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pisos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_caja"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "pisos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_resumen"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "pisos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pisos_planta_id_fkey"
            columns: ["planta_id"]
            isOneToOne: false
            referencedRelation: "plantas"
            referencedColumns: ["id"]
          },
        ]
      }
      plantas: {
        Row: {
          altura: number
          creado_en: string
          dibujo: Json
          escala: Json | null
          id: string
          imagen_alto: number
          imagen_ancho: number
          imagen_drive_id: string
          imagen_mime: string | null
          imagen_nombre: string | null
          imagen_px_por_punto: number | null
          lineas_drive_id: string | null
          nombre: string
          obra_id: string
          orden: number
          repeticiones: number
        }
        Insert: {
          altura?: number
          creado_en?: string
          dibujo?: Json
          escala?: Json | null
          id?: string
          imagen_alto: number
          imagen_ancho: number
          imagen_drive_id: string
          imagen_mime?: string | null
          imagen_nombre?: string | null
          imagen_px_por_punto?: number | null
          lineas_drive_id?: string | null
          nombre: string
          obra_id: string
          orden?: number
          repeticiones?: number
        }
        Update: {
          altura?: number
          creado_en?: string
          dibujo?: Json
          escala?: Json | null
          id?: string
          imagen_alto?: number
          imagen_ancho?: number
          imagen_drive_id?: string
          imagen_mime?: string | null
          imagen_nombre?: string | null
          imagen_px_por_punto?: number | null
          lineas_drive_id?: string | null
          nombre?: string
          obra_id?: string
          orden?: number
          repeticiones?: number
        }
        Relationships: [
          {
            foreignKeyName: "plantas_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_caja"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "plantas_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_resumen"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "plantas_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      prefactibilidades: {
        Row: {
          actualizado_en: string
          afectaciones: string | null
          altura_maxima_m: number | null
          ancho_m: number | null
          aph: boolean
          aph_detalle: string | null
          barrio: string | null
          catalogado: boolean
          ciudad: Json | null
          cod_calle: number | null
          comuna: string | null
          construcciones_existentes: string | null
          consultado_en: string | null
          creado_en: string
          direccion: string
          direccion_normalizada: string | null
          estado: string
          fot: number | null
          id: string
          lat: number | null
          lfi_m: number | null
          lib_m: number | null
          lng: number | null
          mixtura_usos: string | null
          moneda_valor: string
          observaciones: string | null
          patios: string | null
          plano_limite_m: number | null
          plantas_sobre_pb: number | null
          plusvalia: string | null
          profundidad_m: number | null
          retiro_frente_m: number | null
          smp: string | null
          sup_edificable_planta_m2: number | null
          superficie_m2: number | null
          tipo_desarrollo: string | null
          unidad_edificabilidad: string | null
          usos_permitidos: string | null
          valor_terreno: number | null
        }
        Insert: {
          actualizado_en?: string
          afectaciones?: string | null
          altura_maxima_m?: number | null
          ancho_m?: number | null
          aph?: boolean
          aph_detalle?: string | null
          barrio?: string | null
          catalogado?: boolean
          ciudad?: Json | null
          cod_calle?: number | null
          comuna?: string | null
          construcciones_existentes?: string | null
          consultado_en?: string | null
          creado_en?: string
          direccion: string
          direccion_normalizada?: string | null
          estado?: string
          fot?: number | null
          id?: string
          lat?: number | null
          lfi_m?: number | null
          lib_m?: number | null
          lng?: number | null
          mixtura_usos?: string | null
          moneda_valor?: string
          observaciones?: string | null
          patios?: string | null
          plano_limite_m?: number | null
          plantas_sobre_pb?: number | null
          plusvalia?: string | null
          profundidad_m?: number | null
          retiro_frente_m?: number | null
          smp?: string | null
          sup_edificable_planta_m2?: number | null
          superficie_m2?: number | null
          tipo_desarrollo?: string | null
          unidad_edificabilidad?: string | null
          usos_permitidos?: string | null
          valor_terreno?: number | null
        }
        Update: {
          actualizado_en?: string
          afectaciones?: string | null
          altura_maxima_m?: number | null
          ancho_m?: number | null
          aph?: boolean
          aph_detalle?: string | null
          barrio?: string | null
          catalogado?: boolean
          ciudad?: Json | null
          cod_calle?: number | null
          comuna?: string | null
          construcciones_existentes?: string | null
          consultado_en?: string | null
          creado_en?: string
          direccion?: string
          direccion_normalizada?: string | null
          estado?: string
          fot?: number | null
          id?: string
          lat?: number | null
          lfi_m?: number | null
          lib_m?: number | null
          lng?: number | null
          mixtura_usos?: string | null
          moneda_valor?: string
          observaciones?: string | null
          patios?: string | null
          plano_limite_m?: number | null
          plantas_sobre_pb?: number | null
          plusvalia?: string | null
          profundidad_m?: number | null
          retiro_frente_m?: number | null
          smp?: string | null
          sup_edificable_planta_m2?: number | null
          superficie_m2?: number | null
          tipo_desarrollo?: string | null
          unidad_edificabilidad?: string | null
          usos_permitidos?: string | null
          valor_terreno?: number | null
        }
        Relationships: []
      }
      presupuesto_computo_items: {
        Row: {
          creado_en: string
          item_id: string
          presupuesto_id: string
        }
        Insert: {
          creado_en?: string
          item_id: string
          presupuesto_id: string
        }
        Update: {
          creado_en?: string
          item_id?: string
          presupuesto_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "presupuesto_computo_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "computo_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presupuesto_computo_items_presupuesto_id_fkey"
            columns: ["presupuesto_id"]
            isOneToOne: false
            referencedRelation: "presupuestos"
            referencedColumns: ["id"]
          },
        ]
      }
      presupuesto_materiales: {
        Row: {
          cantidad: number
          creado_en: string
          id: string
          material_id: string
          orden: number
          precio_unitario: number | null
          presupuesto_id: string
        }
        Insert: {
          cantidad: number
          creado_en?: string
          id?: string
          material_id: string
          orden?: number
          precio_unitario?: number | null
          presupuesto_id: string
        }
        Update: {
          cantidad?: number
          creado_en?: string
          id?: string
          material_id?: string
          orden?: number
          precio_unitario?: number | null
          presupuesto_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "presupuesto_materiales_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materiales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presupuesto_materiales_presupuesto_id_fkey"
            columns: ["presupuesto_id"]
            isOneToOne: false
            referencedRelation: "presupuestos"
            referencedColumns: ["id"]
          },
        ]
      }
      presupuesto_cuotas: {
        Row: {
          cac_mes_base: string | null
          creado_en: string
          desde: string
          id: string
          monto: number
          presupuesto_id: string
        }
        Insert: {
          cac_mes_base?: string | null
          creado_en?: string
          desde: string
          id?: string
          monto: number
          presupuesto_id: string
        }
        Update: {
          cac_mes_base?: string | null
          creado_en?: string
          desde?: string
          id?: string
          monto?: number
          presupuesto_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "presupuesto_cuotas_presupuesto_id_fkey"
            columns: ["presupuesto_id"]
            isOneToOne: false
            referencedRelation: "presupuestos"
            referencedColumns: ["id"]
          },
        ]
      }
      presupuestos: {
        Row: {
          cac_ajusta: boolean
          cac_cada_meses: number | null
          cac_mes_base: string | null
          cargado_por: string | null
          cuota_cada: string
          pago_modalidad: string
          comprobante_drive_id: string | null
          comprobante_mime: string | null
          comprobante_nombre: string | null
          comprobante_tamano: number | null
          cotizacion: number | null
          creado_en: string
          detalle: string | null
          estado: string
          fecha: string
          id: string
          moneda: string
          monto: number
          monto_desde_items: boolean
          monto_usd: number | null
          numero: string | null
          obra_id: string
          observaciones: string | null
          proveedor_id: string | null
          rubro_id: string
          tipo: string
          validez_hasta: string | null
        }
        Insert: {
          cac_ajusta?: boolean
          cac_cada_meses?: number | null
          cac_mes_base?: string | null
          cargado_por?: string | null
          cuota_cada?: string
          pago_modalidad?: string
          comprobante_drive_id?: string | null
          comprobante_mime?: string | null
          comprobante_nombre?: string | null
          comprobante_tamano?: number | null
          cotizacion?: number | null
          creado_en?: string
          detalle?: string | null
          estado?: string
          fecha?: string
          id?: string
          moneda?: string
          monto: number
          monto_desde_items?: boolean
          monto_usd?: number | null
          numero?: string | null
          obra_id: string
          observaciones?: string | null
          proveedor_id?: string | null
          rubro_id: string
          tipo: string
          validez_hasta?: string | null
        }
        Update: {
          cac_ajusta?: boolean
          cac_cada_meses?: number | null
          cac_mes_base?: string | null
          cargado_por?: string | null
          cuota_cada?: string
          pago_modalidad?: string
          comprobante_drive_id?: string | null
          comprobante_mime?: string | null
          comprobante_nombre?: string | null
          comprobante_tamano?: number | null
          cotizacion?: number | null
          creado_en?: string
          detalle?: string | null
          estado?: string
          fecha?: string
          id?: string
          moneda?: string
          monto?: number
          monto_desde_items?: boolean
          monto_usd?: number | null
          numero?: string | null
          obra_id?: string
          observaciones?: string | null
          proveedor_id?: string | null
          rubro_id?: string
          tipo?: string
          validez_hasta?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "presupuestos_cargado_por_fkey"
            columns: ["cargado_por"]
            isOneToOne: false
            referencedRelation: "perfiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presupuestos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_caja"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "presupuestos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_resumen"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "presupuestos_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presupuestos_proveedor_id_fkey"
            columns: ["proveedor_id"]
            isOneToOne: false
            referencedRelation: "proveedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presupuestos_rubro_id_fkey"
            columns: ["rubro_id"]
            isOneToOne: false
            referencedRelation: "obra_presupuesto"
            referencedColumns: ["rubro_id"]
          },
          {
            foreignKeyName: "presupuestos_rubro_id_fkey"
            columns: ["rubro_id"]
            isOneToOne: false
            referencedRelation: "rubros"
            referencedColumns: ["id"]
          },
        ]
      }
      proveedores: {
        Row: {
          creado_en: string
          id: string
          nombre: string
          rubro_id: string | null
          telefono: string | null
          tipo: string
        }
        Insert: {
          creado_en?: string
          id?: string
          nombre: string
          rubro_id?: string | null
          telefono?: string | null
          tipo: string
        }
        Update: {
          creado_en?: string
          id?: string
          nombre?: string
          rubro_id?: string | null
          telefono?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "proveedores_rubro_id_fkey"
            columns: ["rubro_id"]
            isOneToOne: false
            referencedRelation: "obra_presupuesto"
            referencedColumns: ["rubro_id"]
          },
          {
            foreignKeyName: "proveedores_rubro_id_fkey"
            columns: ["rubro_id"]
            isOneToOne: false
            referencedRelation: "rubros"
            referencedColumns: ["id"]
          },
        ]
      }
      rubros: {
        Row: {
          activo: boolean
          id: string
          lleva_avance: boolean
          nombre: string
          obra_id: string | null
          orden: number
          usa_administrativo: boolean
          usa_mano_obra: boolean
          usa_mano_obra_y_materiales: boolean
          usa_materiales: boolean
        }
        Insert: {
          activo?: boolean
          id?: string
          lleva_avance?: boolean
          nombre: string
          obra_id?: string | null
          orden?: number
          usa_administrativo?: boolean
          usa_mano_obra?: boolean
          usa_mano_obra_y_materiales?: boolean
          usa_materiales?: boolean
        }
        Update: {
          activo?: boolean
          id?: string
          lleva_avance?: boolean
          nombre?: string
          obra_id?: string | null
          orden?: number
          usa_administrativo?: boolean
          usa_mano_obra?: boolean
          usa_mano_obra_y_materiales?: boolean
          usa_materiales?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "rubros_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_caja"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "rubros_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_resumen"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "rubros_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      tarea_desglose: {
        Row: {
          cantidad: number
          consumo: number | null
          consumo_unidad: string | null
          creado_en: string
          descripcion: string
          id: string
          material_id: string | null
          orden: number
          precio_unitario: number
          tarea_id: string
          tipo: string
          unidad: string
        }
        Insert: {
          cantidad?: number
          consumo?: number | null
          consumo_unidad?: string | null
          creado_en?: string
          descripcion: string
          id?: string
          material_id?: string | null
          orden?: number
          precio_unitario?: number
          tarea_id: string
          tipo: string
          unidad?: string
        }
        Update: {
          cantidad?: number
          consumo?: number | null
          consumo_unidad?: string | null
          creado_en?: string
          descripcion?: string
          id?: string
          material_id?: string | null
          orden?: number
          precio_unitario?: number
          tarea_id?: string
          tipo?: string
          unidad?: string
        }
        Relationships: [
          {
            foreignKeyName: "tarea_desglose_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materiales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarea_desglose_tarea_id_fkey"
            columns: ["tarea_id"]
            isOneToOne: false
            referencedRelation: "tareas"
            referencedColumns: ["id"]
          },
        ]
      }
      tareas: {
        Row: {
          creado_en: string
          fuente: string | null
          id: string
          madre_id: string | null
          nombre: string
          orden: number
          precio_mano_obra: number
          precio_materiales: number
          rubro: string
          subrubro: string | null
          unidad: string
        }
        Insert: {
          creado_en?: string
          fuente?: string | null
          id?: string
          madre_id?: string | null
          nombre: string
          orden?: number
          precio_mano_obra?: number
          precio_materiales?: number
          rubro: string
          subrubro?: string | null
          unidad: string
        }
        Update: {
          creado_en?: string
          fuente?: string | null
          id?: string
          madre_id?: string | null
          nombre?: string
          orden?: number
          precio_mano_obra?: number
          precio_materiales?: number
          rubro?: string
          subrubro?: string | null
          unidad?: string
        }
        Relationships: [
          {
            foreignKeyName: "tareas_madre_id_fkey"
            columns: ["madre_id"]
            isOneToOne: false
            referencedRelation: "tareas"
            referencedColumns: ["id"]
          },
        ]
      }
      tipos_de_abertura: {
        Row: {
          alto: number
          ancho: number
          antepecho: number | null
          apertura: string | null
          creado_en: string
          hojas: number | null
          id: string
          marco: number | null
          nombre: string
          obra_id: string
          tareas: string[]
          tipo: string
        }
        Insert: {
          alto: number
          ancho: number
          antepecho?: number | null
          apertura?: string | null
          creado_en?: string
          hojas?: number | null
          id?: string
          marco?: number | null
          nombre: string
          obra_id: string
          tareas?: string[]
          tipo: string
        }
        Update: {
          alto?: number
          ancho?: number
          antepecho?: number | null
          apertura?: string | null
          creado_en?: string
          hojas?: number | null
          id?: string
          marco?: number | null
          nombre?: string
          obra_id?: string
          tareas?: string[]
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "tipos_de_abertura_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_caja"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "tipos_de_abertura_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_resumen"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "tipos_de_abertura_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      tipos_de_muro: {
        Row: {
          composicion: Json
          creado_en: string
          id: string
          nombre: string
          obra_id: string
        }
        Insert: {
          composicion?: Json
          creado_en?: string
          id?: string
          nombre: string
          obra_id: string
        }
        Update: {
          composicion?: Json
          creado_en?: string
          id?: string
          nombre?: string
          obra_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tipos_de_muro_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_caja"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "tipos_de_muro_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_resumen"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "tipos_de_muro_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      inversor_documentos: {
        Row: {
          id: string
          obra_id: string
          inversor_id: string
          tipo: string
          drive_file_id: string
          nombre: string
          mime_type: string | null
          tamano: number | null
          creado_por: string | null
          creado_en: string
        }
        Insert: {
          id?: string
          obra_id: string
          inversor_id: string
          tipo: string
          drive_file_id: string
          nombre: string
          mime_type?: string | null
          tamano?: number | null
          creado_por?: string | null
          creado_en?: string
        }
        Update: {
          id?: string
          obra_id?: string
          inversor_id?: string
          tipo?: string
          drive_file_id?: string
          nombre?: string
          mime_type?: string | null
          tamano?: number | null
          creado_por?: string | null
          creado_en?: string
        }
        Relationships: []
      }
      resumenes_enviados: {
        Row: {
          id: string
          obra_id: string
          inversor_id: string | null
          proveedor_id: string | null
          datos: Json
          imagen: string | null
          imagenes_drive_ids: string[]
          creado_por: string | null
          creado_en: string
        }
        Insert: {
          id?: string
          obra_id: string
          inversor_id?: string | null
          proveedor_id?: string | null
          datos: Json
          imagen?: string | null
          imagenes_drive_ids?: string[]
          creado_por?: string | null
          creado_en?: string
        }
        Update: {
          id?: string
          obra_id?: string
          inversor_id?: string | null
          proveedor_id?: string | null
          datos?: Json
          imagen?: string | null
          imagenes_drive_ids?: string[]
          creado_por?: string | null
          creado_en?: string
        }
        Relationships: []
      }
      pagos_pactados: {
        Row: {
          id: string
          obra_id: string
          inversor_id: string
          orden: number
          concepto: string
          moneda: string
          monto: number
          cuotas: number
          desde: string
          cada_meses: number
          ajuste: string
          mes_base: string | null
          observaciones: string | null
          creado_en: string
        }
        Insert: {
          id?: string
          obra_id: string
          inversor_id: string
          orden?: number
          concepto?: string
          moneda: string
          monto: number
          cuotas?: number
          desde: string
          cada_meses?: number
          ajuste?: string
          mes_base?: string | null
          observaciones?: string | null
          creado_en?: string
        }
        Update: {
          id?: string
          obra_id?: string
          inversor_id?: string
          orden?: number
          concepto?: string
          moneda?: string
          monto?: number
          cuotas?: number
          desde?: string
          cada_meses?: number
          ajuste?: string
          mes_base?: string | null
          observaciones?: string | null
          creado_en?: string
        }
        Relationships: []
      }
      unidades: {
        Row: {
          comprador_id: string | null
          creado_en: string
          estado: string
          id: string
          nombre: string
          obra_id: string
          observaciones: string | null
          imagen_drive_id: string | null
          imagen_nombre: string | null
          imagen_mime: string | null
          piso: number | null
          precio_usd: number | null
          al_costo: boolean
          tipo: string
        }
        Insert: {
          comprador_id?: string | null
          creado_en?: string
          estado?: string
          id?: string
          nombre: string
          obra_id: string
          observaciones?: string | null
          imagen_drive_id?: string | null
          imagen_nombre?: string | null
          imagen_mime?: string | null
          piso?: number | null
          precio_usd?: number | null
          al_costo?: boolean
          tipo?: string
        }
        Update: {
          comprador_id?: string | null
          creado_en?: string
          estado?: string
          id?: string
          nombre?: string
          obra_id?: string
          observaciones?: string | null
          imagen_drive_id?: string | null
          imagen_nombre?: string | null
          imagen_mime?: string | null
          piso?: number | null
          precio_usd?: number | null
          al_costo?: boolean
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "unidades_comprador_id_fkey"
            columns: ["comprador_id"]
            isOneToOne: false
            referencedRelation: "inversores"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      obra_balance: {
        Row: {
          ajustes: number | null
          aportes: number | null
          empresa: string | null
          empresa_id: string | null
          fondos_terceros: number | null
          le_corresponde: number | null
          obra_id: string | null
          pagado: number | null
          pagado_efectivo: number | null
          pagado_facturado: number | null
          porcentaje: number | null
          saldo: number | null
          total_a_repartir: number | null
          total_obra: number | null
        }
        Relationships: [
          {
            foreignKeyName: "obra_socios_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "obra_socios_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_caja"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "obra_socios_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_resumen"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "obra_socios_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_caja: {
        Row: {
          ars_ingresado: number | null
          ars_saldo: number | null
          ars_usado: number | null
          ingresos: number | null
          ingresos_socias: number | null
          ingresos_terceros: number | null
          obra_id: string | null
          usado: number | null
          usd_ingresado: number | null
          usd_saldo: number | null
          usd_usado: number | null
        }
        Relationships: []
      }
      obra_presupuesto: {
        Row: {
          activo: boolean | null
          cotizado: number | null
          diferencia: number | null
          gastado: number | null
          obra_id: string | null
          orden: number | null
          proveedor_id: string | null
          rubro: string | null
          rubro_id: string | null
          tipo: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rubros_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_caja"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "rubros_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obra_resumen"
            referencedColumns: ["obra_id"]
          },
          {
            foreignKeyName: "rubros_obra_id_fkey"
            columns: ["obra_id"]
            isOneToOne: false
            referencedRelation: "obras"
            referencedColumns: ["id"]
          },
        ]
      }
      obra_resumen: {
        Row: {
          avance_financiero: number | null
          avance_fisico: number | null
          cant_documentos: number | null
          cant_fotos: number | null
          cant_socios: number | null
          nombre: string | null
          obra_id: string | null
          presupuesto: number | null
          presupuesto_aprobado: number | null
          slug: string | null
          total_efectivo: number | null
          total_facturado: number | null
          total_gastado: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      auth_empresa_id: { Args: never; Returns: string }
      auth_es_admin: { Args: never; Returns: boolean }
      puede_escribir_gasto: { Args: { p_gasto: string }; Returns: boolean }
      puede_ver_obra: { Args: { p_obra: string }; Returns: boolean }
      set_obra_socios: {
        Args: { p_obra: string; p_socios: Json }
        Returns: undefined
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
