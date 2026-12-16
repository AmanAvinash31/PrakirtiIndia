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
      forest_cover_assessments: {
        Row: {
          assessment_year: number; created_at: string; forest_cover_2023_km2: number | null;
          forest_cover_change_km2: number | null; forest_tree_cover_2023_km2: number | null;
          forest_tree_cover_change_km2: number | null; forest_tree_cover_percent: number | null;
          geographical_area_km2: number | null; id: number; is_national_total: boolean;
          source_title: string; source_url: string; reference_period: string; state_ut: string;
          tree_cover_2023_km2: number | null; tree_cover_change_km2: number | null;
        };
        Insert: {
          assessment_year?: number; created_at?: string; forest_cover_2023_km2?: number | null;
          forest_cover_change_km2?: number | null; forest_tree_cover_2023_km2?: number | null;
          forest_tree_cover_change_km2?: number | null; forest_tree_cover_percent?: number | null;
          geographical_area_km2?: number | null; id?: number; is_national_total?: boolean;
          source_title: string; source_url: string; reference_period: string; state_ut: string;
          tree_cover_2023_km2?: number | null; tree_cover_change_km2?: number | null;
        };
        Update: {
          assessment_year?: number; created_at?: string; forest_cover_2023_km2?: number | null;
          forest_cover_change_km2?: number | null; forest_tree_cover_2023_km2?: number | null;
          forest_tree_cover_change_km2?: number | null; forest_tree_cover_percent?: number | null;
          geographical_area_km2?: number | null; id?: number; is_national_total?: boolean;
          source_title?: string; source_url?: string; reference_period?: string; state_ut?: string;
          tree_cover_2023_km2?: number | null; tree_cover_change_km2?: number | null;
        };
        Relationships: [];
      }

      water_quality_observations: {
        Row: {
          dataset_id: string; dataset_title: string; dataset_type: string; district: string | null;
          id: number; ingested_at: string; latitude: number | null; longitude: number | null;
          parameter_code: string; parameter_name: string; raw_record: Json; raw_value: string | null;
          record_hash: string; resource_id: string; resource_name: string | null; sampled_at: string | null;
          source_id: string; source_url: string | null; state: string | null; station_code: string | null;
          station_name: string | null; unit: string | null; value_numeric: number | null; value_text: string | null;
          waterbody_name: string | null;
        };
        Insert: {
          dataset_id: string; dataset_title: string; dataset_type: string; district?: string | null;
          id?: number; ingested_at?: string; latitude?: number | null; longitude?: number | null;
          parameter_code: string; parameter_name: string; raw_record?: Json; raw_value?: string | null;
          record_hash: string; resource_id: string; resource_name?: string | null; sampled_at?: string | null;
          source_id?: string; source_url?: string | null; state?: string | null; station_code?: string | null;
          station_name?: string | null; unit?: string | null; value_numeric?: number | null; value_text?: string | null;
          waterbody_name?: string | null;
        };
        Update: {
          dataset_id?: string; dataset_title?: string; dataset_type?: string; district?: string | null;
          id?: number; ingested_at?: string; latitude?: number | null; longitude?: number | null;
          parameter_code?: string; parameter_name?: string; raw_record?: Json; raw_value?: string | null;
          record_hash?: string; resource_id?: string; resource_name?: string | null; sampled_at?: string | null;
          source_id?: string; source_url?: string | null; state?: string | null; station_code?: string | null;
          station_name?: string | null; unit?: string | null; value_numeric?: number | null; value_text?: string | null;
          waterbody_name?: string | null;
        };
        Relationships: [];
      }

      admin_users: {
        Row: {
          active: boolean
          created_at: string
          email: string
          id: string
          role: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          email: string
          id?: string
          role?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          email?: string
          id?: string
          role?: string
        }
        Relationships: []
      }
      air_quality_readings: {
        Row: {
          carbon_monoxide: number | null
          country_code: string
          created_at: string
          european_aqi: number | null
          id: number
          latitude: number
          location_id: string
          location_name: string
          longitude: number
          nitrogen_dioxide: number | null
          observed_at: string
          ozone: number | null
          pm10: number | null
          pm2_5: number | null
          source_id: string
          sulphur_dioxide: number | null
          us_aqi: number | null
        }
        ComputedFields: never
        Insert: {
          carbon_monoxide?: number | null
          country_code?: string
          created_at?: string
          european_aqi?: number | null
          id?: never
          latitude: number
          location_id: string
          location_name: string
          longitude: number
          nitrogen_dioxide?: number | null
          observed_at: string
          ozone?: number | null
          pm10?: number | null
          pm2_5?: number | null
          source_id?: string
          sulphur_dioxide?: number | null
          us_aqi?: number | null
        }
        Update: {
          carbon_monoxide?: number | null
          country_code?: string
          created_at?: string
          european_aqi?: number | null
          id?: never
          latitude?: number
          location_id?: string
          location_name?: string
          longitude?: number
          nitrogen_dioxide?: number | null
          observed_at?: string
          ozone?: number | null
          pm10?: number | null
          pm2_5?: number | null
          source_id?: string
          sulphur_dioxide?: number | null
          us_aqi?: number | null
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          actor_email: string | null
          created_at: string
          id: string
          payload: Json | null
          record_key: string | null
          table_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_email?: string | null
          created_at?: string
          id?: string
          payload?: Json | null
          record_key?: string | null
          table_name: string
        }
        Update: {
          action?: string
          actor_email?: string | null
          created_at?: string
          id?: string
          payload?: Json | null
          record_key?: string | null
          table_name?: string
        }
        Relationships: []
      }
      biodiversity_observations: {
        Row: {
          basis_of_record: string | null
          common_name: string | null
          created_at: string
          external_id: string
          id: number
          kingdom: string | null
          latitude: number
          locality: string | null
          longitude: number
          observed_at: string | null
          raw_data: NonNullable<Json>
          scientific_name: string | null
          source_id: string
          source_url: string | null
          taxon_rank: string | null
        }
        ComputedFields: never
        Insert: {
          basis_of_record?: string | null
          common_name?: string | null
          created_at?: string
          external_id: string
          id?: never
          kingdom?: string | null
          latitude: number
          locality?: string | null
          longitude: number
          observed_at?: string | null
          raw_data?: NonNullable<Json>
          scientific_name?: string | null
          source_id?: string
          source_url?: string | null
          taxon_rank?: string | null
        }
        Update: {
          basis_of_record?: string | null
          common_name?: string | null
          created_at?: string
          external_id?: string
          id?: never
          kingdom?: string | null
          latitude?: number
          locality?: string | null
          longitude?: number
          observed_at?: string | null
          raw_data?: NonNullable<Json>
          scientific_name?: string | null
          source_id?: string
          source_url?: string | null
          taxon_rank?: string | null
        }
        Relationships: []
      }
      data_review_log: {
        Row: {
          action: string
          created_at: string
          id: string
          previous_published: boolean | null
          reason: string
          record_key: string
          table_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          previous_published?: boolean | null
          reason: string
          record_key: string
          table_name: string
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          previous_published?: boolean | null
          reason?: string
          record_key?: string
          table_name?: string
        }
        Relationships: []
      }
      data_sources: {
        Row: {
          category: string
          consecutive_failures: number
          created_at: string
          enabled: boolean
          id: string
          last_error: string | null
          last_status: string | null
          last_success_at: string | null
          last_synced_at: string | null
          name: string
          next_sync_at: string | null
          provider_url: string | null
          sync_frequency_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          consecutive_failures?: number
          created_at?: string
          enabled?: boolean
          id: string
          last_error?: string | null
          last_status?: string | null
          last_success_at?: string | null
          last_synced_at?: string | null
          name: string
          next_sync_at?: string | null
          provider_url?: string | null
          sync_frequency_minutes?: number
          updated_at?: string
        }
        Update: {
          category?: string
          consecutive_failures?: number
          created_at?: string
          enabled?: boolean
          id?: string
          last_error?: string | null
          last_status?: string | null
          last_success_at?: string | null
          last_synced_at?: string | null
          name?: string
          next_sync_at?: string | null
          provider_url?: string | null
          sync_frequency_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      data_sync_logs: {
        Row: {
          completed_at: string | null
          error_message: string | null
          id: number
          metadata: NonNullable<Json>
          records_fetched: number
          records_inserted: number
          source_id: string
          started_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          error_message?: string | null
          id?: never
          metadata?: NonNullable<Json>
          records_fetched?: number
          records_inserted?: number
          source_id: string
          started_at?: string
          status?: string
        }
        Update: {
          completed_at?: string | null
          error_message?: string | null
          id?: never
          metadata?: NonNullable<Json>
          records_fetched?: number
          records_inserted?: number
          source_id?: string
          started_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "data_sync_logs_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "data_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      environment_reports: {
        Row: {
          category: string
          consent_to_forward: boolean
          created_at: string
          description: string
          id: string
          ip_hash: string | null
          location_text: string
          photo_path: string | null
          public_reference: string
          reporter_email: string | null
          status: Database["public"]["Enums"]["submission_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          consent_to_forward: boolean
          created_at?: string
          description: string
          id?: string
          ip_hash?: string | null
          location_text: string
          photo_path?: string | null
          public_reference?: string
          reporter_email?: string | null
          status?: Database["public"]["Enums"]["submission_status"]
          updated_at?: string
        }
        Update: {
          category?: string
          consent_to_forward?: boolean
          created_at?: string
          description?: string
          id?: string
          ip_hash?: string | null
          location_text?: string
          photo_path?: string | null
          public_reference?: string
          reporter_email?: string | null
          status?: Database["public"]["Enums"]["submission_status"]
          updated_at?: string
        }
        Relationships: []
      }
      environmental_sync_auth: {
        Row: {
          active: boolean
          created_at: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          token_hash: string
        }
        Update: {
          active?: boolean
          created_at?: string
          token_hash?: string
        }
        Relationships: []
      }
      events: {
        Row: {
          age_rule: string | null
          capacity: number | null
          city: string | null
          created_at: string
          ends_at: string | null
          event_slug: string
          id: string
          issue: string
          published: boolean
          review_due: string | null
          safety_note: string | null
          source_date: string | null
          source_name: string | null
          source_url: string | null
          spots_available: number | null
          starts_at: string
          state: string
          title: string
          updated_at: string
          venue: string | null
          verified: boolean
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          age_rule?: string | null
          capacity?: number | null
          city?: string | null
          created_at?: string
          ends_at?: string | null
          event_slug: string
          id?: string
          issue: string
          published?: boolean
          review_due?: string | null
          safety_note?: string | null
          source_date?: string | null
          source_name?: string | null
          source_url?: string | null
          spots_available?: number | null
          starts_at: string
          state: string
          title: string
          updated_at?: string
          venue?: string | null
          verified?: boolean
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          age_rule?: string | null
          capacity?: number | null
          city?: string | null
          created_at?: string
          ends_at?: string | null
          event_slug?: string
          id?: string
          issue?: string
          published?: boolean
          review_due?: string | null
          safety_note?: string | null
          source_date?: string | null
          source_name?: string | null
          source_url?: string | null
          spots_available?: number | null
          starts_at?: string
          state?: string
          title?: string
          updated_at?: string
          venue?: string | null
          verified?: boolean
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: []
      }
      fire_detections: {
        Row: {
          brightness: number | null
          confidence: string | null
          country_code: string | null
          created_at: string
          detected_at: string
          external_id: string
          frp: number | null
          id: number
          instrument: string | null
          latitude: number
          longitude: number
          raw_data: NonNullable<Json>
          satellite: string | null
          source_id: string
        }
        ComputedFields: never
        Insert: {
          brightness?: number | null
          confidence?: string | null
          country_code?: string | null
          created_at?: string
          detected_at: string
          external_id: string
          frp?: number | null
          id?: never
          instrument?: string | null
          latitude: number
          longitude: number
          raw_data?: NonNullable<Json>
          satellite?: string | null
          source_id?: string
        }
        Update: {
          brightness?: number | null
          confidence?: string | null
          country_code?: string | null
          created_at?: string
          detected_at?: string
          external_id?: string
          frp?: number | null
          id?: never
          instrument?: string | null
          latitude?: number
          longitude?: number
          raw_data?: NonNullable<Json>
          satellite?: string | null
          source_id?: string
        }
        Relationships: []
      }
      impact_metrics: {
        Row: {
          created_at: string
          display_value: string
          id: string
          label: string
          metric_key: string
          published: boolean
          review_due: string | null
          sort_order: number
          source_date: string | null
          source_name: string | null
          source_url: string | null
          unit: string | null
          updated_at: string
          value_number: number | null
          verified: boolean
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_value: string
          id?: string
          label: string
          metric_key: string
          published?: boolean
          review_due?: string | null
          sort_order?: number
          source_date?: string | null
          source_name?: string | null
          source_url?: string | null
          unit?: string | null
          updated_at?: string
          value_number?: number | null
          verified?: boolean
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          created_at?: string
          display_value?: string
          id?: string
          label?: string
          metric_key?: string
          published?: boolean
          review_due?: string | null
          sort_order?: number
          source_date?: string | null
          source_name?: string | null
          source_url?: string | null
          unit?: string | null
          updated_at?: string
          value_number?: number | null
          verified?: boolean
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: []
      }
      natural_events: {
        Row: {
          category: string | null
          description: string | null
          event_date: string | null
          event_status: string | null
          external_id: string
          id: number
          latitude: number | null
          longitude: number | null
          raw_data: NonNullable<Json>
          source_id: string
          source_url: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          description?: string | null
          event_date?: string | null
          event_status?: string | null
          external_id: string
          id?: never
          latitude?: number | null
          longitude?: number | null
          raw_data?: NonNullable<Json>
          source_id?: string
          source_url?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          description?: string | null
          event_date?: string | null
          event_status?: string | null
          external_id?: string
          id?: never
          latitude?: number | null
          longitude?: number | null
          raw_data?: NonNullable<Json>
          source_id?: string
          source_url?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      newsletter_subscribers: {
        Row: {
          consent: boolean
          created_at: string
          email: string
          id: string
          ip_hash: string | null
          language: string
          name: string
          source: string
          state: string
          unsubscribed_at: string | null
        }
        ComputedFields: never
        Insert: {
          consent: boolean
          created_at?: string
          email: string
          id?: string
          ip_hash?: string | null
          language?: string
          name: string
          source?: string
          state: string
          unsubscribed_at?: string | null
        }
        Update: {
          consent?: boolean
          created_at?: string
          email?: string
          id?: string
          ip_hash?: string | null
          language?: string
          name?: string
          source?: string
          state?: string
          unsubscribed_at?: string | null
        }
        Relationships: []
      }
      openaq_locations: {
        Row: {
          country_code: string
          created_at: string
          external_id: number
          first_seen_at: string | null
          id: number
          is_mobile: boolean
          is_monitor: boolean
          last_seen_at: string | null
          latitude: number | null
          locality: string | null
          locality_type: string | null
          longitude: number | null
          name: string
          owner_name: string | null
          provider_name: string | null
          raw_data: NonNullable<Json>
          source_url: string | null
          synced_at: string
          timezone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          country_code?: string
          created_at?: string
          external_id: number
          first_seen_at?: string | null
          id?: never
          is_mobile?: boolean
          is_monitor?: boolean
          last_seen_at?: string | null
          latitude?: number | null
          locality?: string | null
          locality_type?: string | null
          longitude?: number | null
          name: string
          owner_name?: string | null
          provider_name?: string | null
          raw_data?: NonNullable<Json>
          source_url?: string | null
          synced_at?: string
          timezone?: string | null
          updated_at?: string
        }
        Update: {
          country_code?: string
          created_at?: string
          external_id?: number
          first_seen_at?: string | null
          id?: never
          is_mobile?: boolean
          is_monitor?: boolean
          last_seen_at?: string | null
          latitude?: number | null
          locality?: string | null
          locality_type?: string | null
          longitude?: number | null
          name?: string
          owner_name?: string | null
          provider_name?: string | null
          raw_data?: NonNullable<Json>
          source_url?: string | null
          synced_at?: string
          timezone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      openaq_measurements: {
        Row: {
          id: number
          ingested_at: string
          latitude: number | null
          location_external_id: number
          longitude: number | null
          observed_at: string
          parameter_name: string
          parameter_units: string | null
          raw_data: NonNullable<Json>
          sensor_external_id: number
          source_url: string | null
          value: number
        }
        ComputedFields: never
        Insert: {
          id?: never
          ingested_at?: string
          latitude?: number | null
          location_external_id: number
          longitude?: number | null
          observed_at: string
          parameter_name: string
          parameter_units?: string | null
          raw_data?: NonNullable<Json>
          sensor_external_id: number
          source_url?: string | null
          value: number
        }
        Update: {
          id?: never
          ingested_at?: string
          latitude?: number | null
          location_external_id?: number
          longitude?: number | null
          observed_at?: string
          parameter_name?: string
          parameter_units?: string | null
          raw_data?: NonNullable<Json>
          sensor_external_id?: number
          source_url?: string | null
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "openaq_measurements_location_external_id_fkey"
            columns: ["location_external_id"]
            isOneToOne: false
            referencedRelation: "openaq_locations"
            referencedColumns: ["external_id"]
          },
          {
            foreignKeyName: "openaq_measurements_sensor_external_id_fkey"
            columns: ["sensor_external_id"]
            isOneToOne: false
            referencedRelation: "openaq_sensors"
            referencedColumns: ["external_id"]
          },
        ]
      }
      openaq_sensors: {
        Row: {
          created_at: string
          external_id: number
          id: number
          is_mobile: boolean
          location_external_id: number
          manufacturer_name: string | null
          model_name: string | null
          name: string | null
          parameter_description: string | null
          parameter_display_name: string | null
          parameter_name: string
          parameter_units: string | null
          raw_data: NonNullable<Json>
          serial_number: string | null
          synced_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          external_id: number
          id?: never
          is_mobile?: boolean
          location_external_id: number
          manufacturer_name?: string | null
          model_name?: string | null
          name?: string | null
          parameter_description?: string | null
          parameter_display_name?: string | null
          parameter_name: string
          parameter_units?: string | null
          raw_data?: NonNullable<Json>
          serial_number?: string | null
          synced_at?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          external_id?: number
          id?: never
          is_mobile?: boolean
          location_external_id?: number
          manufacturer_name?: string | null
          model_name?: string | null
          name?: string | null
          parameter_description?: string | null
          parameter_display_name?: string | null
          parameter_name?: string
          parameter_units?: string | null
          raw_data?: NonNullable<Json>
          serial_number?: string | null
          synced_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "openaq_sensors_location_external_id_fkey"
            columns: ["location_external_id"]
            isOneToOne: false
            referencedRelation: "openaq_locations"
            referencedColumns: ["external_id"]
          },
        ]
      }
      partners: {
        Row: {
          city: string | null
          created_at: string
          id: string
          mou_date: string | null
          name: string
          partner_slug: string
          partner_type: string
          published: boolean
          review_due: string | null
          signed_mou: boolean
          state: string | null
          updated_at: string
          verified: boolean
          verified_at: string | null
          verified_by: string | null
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          created_at?: string
          id?: string
          mou_date?: string | null
          name: string
          partner_slug: string
          partner_type: string
          published?: boolean
          review_due?: string | null
          signed_mou?: boolean
          state?: string | null
          updated_at?: string
          verified?: boolean
          verified_at?: string | null
          verified_by?: string | null
          website_url?: string | null
        }
        Update: {
          city?: string | null
          created_at?: string
          id?: string
          mou_date?: string | null
          name?: string
          partner_slug?: string
          partner_type?: string
          published?: boolean
          review_due?: string | null
          signed_mou?: boolean
          state?: string | null
          updated_at?: string
          verified?: boolean
          verified_at?: string | null
          verified_by?: string | null
          website_url?: string | null
        }
        Relationships: []
      }
      privacy_requests: {
        Row: {
          consent: boolean; created_at: string; details: string; id: string; ip_hash: string | null;
          public_reference: string; request_type: string; requester_email: string;
          status: Database["public"]["Enums"]["submission_status"]; updated_at: string;
        };
        Insert: {
          consent: boolean; created_at?: string; details: string; id?: string; ip_hash?: string | null;
          public_reference?: string; request_type: string; requester_email: string;
          status?: Database["public"]["Enums"]["submission_status"]; updated_at?: string;
        };
        Update: {
          consent?: boolean; created_at?: string; details?: string; id?: string; ip_hash?: string | null;
          public_reference?: string; request_type?: string; requester_email?: string;
          status?: Database["public"]["Enums"]["submission_status"]; updated_at?: string;
        };
        Relationships: [];
      }
      pledges: {
        Row: {
          consent: boolean
          created_at: string
          email: string
          habits: string[]
          id: string
          ip_hash: string | null
          language: string
        }
        ComputedFields: never
        Insert: {
          consent: boolean
          created_at?: string
          email: string
          habits: string[]
          id?: string
          ip_hash?: string | null
          language?: string
        }
        Update: {
          consent?: boolean
          created_at?: string
          email?: string
          habits?: string[]
          id?: string
          ip_hash?: string | null
          language?: string
        }
        Relationships: []
      }
      projects: {
        Row: {
          amount_raised: number | null
          budget_total: number | null
          city: string | null
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          issue: string
          partner_name: string | null
          permission_status: string
          progress_percent: number
          project_slug: string
          published: boolean
          review_due: string | null
          source_date: string | null
          source_name: string | null
          source_url: string | null
          state: string
          status: Database["public"]["Enums"]["project_status"]
          summary: string
          title: string
          updated_at: string
          verified: boolean
          verified_at: string | null
          verified_by: string | null
          volunteer_needed: number | null
        }
        ComputedFields: never
        Insert: {
          amount_raised?: number | null
          budget_total?: number | null
          city?: string | null
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          issue: string
          partner_name?: string | null
          permission_status?: string
          progress_percent?: number
          project_slug: string
          published?: boolean
          review_due?: string | null
          source_date?: string | null
          source_name?: string | null
          source_url?: string | null
          state: string
          status?: Database["public"]["Enums"]["project_status"]
          summary: string
          title: string
          updated_at?: string
          verified?: boolean
          verified_at?: string | null
          verified_by?: string | null
          volunteer_needed?: number | null
        }
        Update: {
          amount_raised?: number | null
          budget_total?: number | null
          city?: string | null
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          issue?: string
          partner_name?: string | null
          permission_status?: string
          progress_percent?: number
          project_slug?: string
          published?: boolean
          review_due?: string | null
          source_date?: string | null
          source_name?: string | null
          source_url?: string | null
          state?: string
          status?: Database["public"]["Enums"]["project_status"]
          summary?: string
          title?: string
          updated_at?: string
          verified?: boolean
          verified_at?: string | null
          verified_by?: string | null
          volunteer_needed?: number | null
        }
        Relationships: []
      }
      rate_limits: {
        Row: {
          key_hash: string
          request_count: number
          route: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          key_hash: string
          request_count?: number
          route: string
          window_start: string
        }
        Update: {
          key_hash?: string
          request_count?: number
          route?: string
          window_start?: string
        }
        Relationships: []
      }
      resources: {
        Row: {
          audience: string | null
          category: string
          created_at: string
          external_url: string | null
          file_url: string | null
          id: string
          published: boolean
          resource_slug: string
          review_due: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          sort_order: number
          source_date: string | null
          source_name: string | null
          source_url: string | null
          summary: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: string | null
          category: string
          created_at?: string
          external_url?: string | null
          file_url?: string | null
          id?: string
          published?: boolean
          resource_slug: string
          review_due?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sort_order?: number
          source_date?: string | null
          source_name?: string | null
          source_url?: string | null
          summary: string
          title: string
          updated_at?: string
        }
        Update: {
          audience?: string | null
          category?: string
          created_at?: string
          external_url?: string | null
          file_url?: string | null
          id?: string
          published?: boolean
          resource_slug?: string
          review_due?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sort_order?: number
          source_date?: string | null
          source_name?: string | null
          source_url?: string | null
          summary?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      volunteer_registrations: {
        Row: {
          age_confirmed: boolean
          city: string
          consent: boolean
          created_at: string
          email: string
          full_name: string
          id: string
          interest: string | null
          ip_hash: string | null
          mobile: string
          state: string
          status: Database["public"]["Enums"]["submission_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          age_confirmed: boolean
          city: string
          consent: boolean
          created_at?: string
          email: string
          full_name: string
          id?: string
          interest?: string | null
          ip_hash?: string | null
          mobile: string
          state: string
          status?: Database["public"]["Enums"]["submission_status"]
          updated_at?: string
        }
        Update: {
          age_confirmed?: boolean
          city?: string
          consent?: boolean
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          interest?: string | null
          ip_hash?: string | null
          mobile?: string
          state?: string
          status?: Database["public"]["Enums"]["submission_status"]
          updated_at?: string
        }
        Relationships: []
      }
      weather_readings: {
        Row: {
          apparent_temperature_c: number | null
          country_code: string
          created_at: string
          id: number
          latitude: number
          location_id: string
          location_name: string
          longitude: number
          observed_at: string
          precipitation_mm: number | null
          relative_humidity_pct: number | null
          source_id: string
          temperature_c: number | null
          weather_code: number | null
          wind_direction_deg: number | null
          wind_speed_kmh: number | null
        }
        ComputedFields: never
        Insert: {
          apparent_temperature_c?: number | null
          country_code?: string
          created_at?: string
          id?: never
          latitude: number
          location_id: string
          location_name: string
          longitude: number
          observed_at: string
          precipitation_mm?: number | null
          relative_humidity_pct?: number | null
          source_id?: string
          temperature_c?: number | null
          weather_code?: number | null
          wind_direction_deg?: number | null
          wind_speed_kmh?: number | null
        }
        Update: {
          apparent_temperature_c?: number | null
          country_code?: string
          created_at?: string
          id?: never
          latitude?: number
          location_id?: string
          location_name?: string
          longitude?: number
          observed_at?: string
          precipitation_mm?: number | null
          relative_humidity_pct?: number | null
          source_id?: string
          temperature_c?: number | null
          weather_code?: number | null
          wind_direction_deg?: number | null
          wind_speed_kmh?: number | null
        }
        Relationships: []
      }
    }
    Views: {
      public_current_air_quality: {
        Row: {
          carbon_monoxide: number | null
          country_code: string | null
          created_at: string | null
          european_aqi: number | null
          id: number | null
          latitude: number | null
          location_id: string | null
          location_name: string | null
          longitude: number | null
          nitrogen_dioxide: number | null
          observed_at: string | null
          ozone: number | null
          pm10: number | null
          pm2_5: number | null
          source_id: string | null
          sulphur_dioxide: number | null
          us_aqi: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      public_current_weather: {
        Row: {
          apparent_temperature_c: number | null
          country_code: string | null
          created_at: string | null
          id: number | null
          latitude: number | null
          location_id: string | null
          location_name: string | null
          longitude: number | null
          observed_at: string | null
          precipitation_mm: number | null
          relative_humidity_pct: number | null
          source_id: string | null
          temperature_c: number | null
          weather_code: number | null
          wind_direction_deg: number | null
          wind_speed_kmh: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      public_events: {
        Row: {
          age_rule: string | null
          capacity: number | null
          city: string | null
          ends_at: string | null
          event_slug: string | null
          issue: string | null
          safety_note: string | null
          source_date: string | null
          source_name: string | null
          source_url: string | null
          spots_available: number | null
          starts_at: string | null
          state: string | null
          title: string | null
          updated_at: string | null
          venue: string | null
        }
        ComputedFields: never
        Insert: {
          age_rule?: string | null
          capacity?: number | null
          city?: string | null
          ends_at?: string | null
          event_slug?: string | null
          issue?: string | null
          safety_note?: string | null
          source_date?: string | null
          source_name?: string | null
          source_url?: string | null
          spots_available?: number | null
          starts_at?: string | null
          state?: string | null
          title?: string | null
          updated_at?: string | null
          venue?: string | null
        }
        Update: {
          age_rule?: string | null
          capacity?: number | null
          city?: string | null
          ends_at?: string | null
          event_slug?: string | null
          issue?: string | null
          safety_note?: string | null
          source_date?: string | null
          source_name?: string | null
          source_url?: string | null
          spots_available?: number | null
          starts_at?: string | null
          state?: string | null
          title?: string | null
          updated_at?: string | null
          venue?: string | null
        }
        Relationships: []
      }
      public_impact_metrics: {
        Row: {
          display_value: string | null
          label: string | null
          metric_key: string | null
          sort_order: number | null
          source_date: string | null
          source_name: string | null
          source_url: string | null
          unit: string | null
          updated_at: string | null
          value_number: number | null
        }
        ComputedFields: never
        Insert: {
          display_value?: string | null
          label?: string | null
          metric_key?: string | null
          sort_order?: number | null
          source_date?: string | null
          source_name?: string | null
          source_url?: string | null
          unit?: string | null
          updated_at?: string | null
          value_number?: number | null
        }
        Update: {
          display_value?: string | null
          label?: string | null
          metric_key?: string | null
          sort_order?: number | null
          source_date?: string | null
          source_name?: string | null
          source_url?: string | null
          unit?: string | null
          updated_at?: string | null
          value_number?: number | null
        }
        Relationships: []
      }
      public_openaq_latest_measurements: {
        Row: {
          country_code: string | null
          id: number | null
          latitude: number | null
          locality: string | null
          location_external_id: number | null
          location_name: string | null
          longitude: number | null
          observed_at: string | null
          parameter_name: string | null
          parameter_units: string | null
          sensor_external_id: number | null
          source_url: string | null
          value: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "openaq_measurements_location_external_id_fkey"
            columns: ["location_external_id"]
            isOneToOne: false
            referencedRelation: "openaq_locations"
            referencedColumns: ["external_id"]
          },
          {
            foreignKeyName: "openaq_measurements_sensor_external_id_fkey"
            columns: ["sensor_external_id"]
            isOneToOne: false
            referencedRelation: "openaq_sensors"
            referencedColumns: ["external_id"]
          },
        ]
      }
      public_partners: {
        Row: {
          city: string | null
          name: string | null
          partner_slug: string | null
          partner_type: string | null
          state: string | null
          updated_at: string | null
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          name?: string | null
          partner_slug?: string | null
          partner_type?: string | null
          state?: string | null
          updated_at?: string | null
          website_url?: string | null
        }
        Update: {
          city?: string | null
          name?: string | null
          partner_slug?: string | null
          partner_type?: string | null
          state?: string | null
          updated_at?: string | null
          website_url?: string | null
        }
        Relationships: []
      }
      public_projects: {
        Row: {
          amount_raised: number | null
          budget_total: number | null
          city: string | null
          description: string | null
          image_url: string | null
          issue: string | null
          partner_name: string | null
          progress_percent: number | null
          project_slug: string | null
          source_date: string | null
          source_name: string | null
          source_url: string | null
          state: string | null
          summary: string | null
          title: string | null
          updated_at: string | null
          volunteer_needed: number | null
        }
        ComputedFields: never
        Insert: {
          amount_raised?: number | null
          budget_total?: number | null
          city?: string | null
          description?: string | null
          image_url?: string | null
          issue?: string | null
          partner_name?: string | null
          progress_percent?: number | null
          project_slug?: string | null
          source_date?: string | null
          source_name?: string | null
          source_url?: string | null
          state?: string | null
          summary?: string | null
          title?: string | null
          updated_at?: string | null
          volunteer_needed?: number | null
        }
        Update: {
          amount_raised?: number | null
          budget_total?: number | null
          city?: string | null
          description?: string | null
          image_url?: string | null
          issue?: string | null
          partner_name?: string | null
          progress_percent?: number | null
          project_slug?: string | null
          source_date?: string | null
          source_name?: string | null
          source_url?: string | null
          state?: string | null
          summary?: string | null
          title?: string | null
          updated_at?: string | null
          volunteer_needed?: number | null
        }
        Relationships: []
      }
      public_resources: {
        Row: {
          audience: string | null
          category: string | null
          external_url: string | null
          file_url: string | null
          resource_slug: string | null
          sort_order: number | null
          source_date: string | null
          source_name: string | null
          source_url: string | null
          summary: string | null
          title: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          audience?: string | null
          category?: string | null
          external_url?: string | null
          file_url?: string | null
          resource_slug?: string | null
          sort_order?: number | null
          source_date?: string | null
          source_name?: string | null
          source_url?: string | null
          summary?: string | null
          title?: string | null
          updated_at?: string | null
        }
        Update: {
          audience?: string | null
          category?: string | null
          external_url?: string | null
          file_url?: string | null
          resource_slug?: string | null
          sort_order?: number | null
          source_date?: string | null
          source_name?: string | null
          source_url?: string | null
          summary?: string | null
          title?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      can_edit_content: {
        Args: { p_operation: string; p_published: boolean; p_table: string }
        Returns: boolean
      }
      can_manage_submissions: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      can_read_admin_data: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      consume_rate_limit: {
        Args: {
          p_key_hash: string
          p_limit: number
          p_route: string
          p_window_start: string
        }
        Returns: boolean
      }
      current_user_role: { Args: Record<PropertyKey, never>; Returns: string }
      expire_stale_public_data: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_owner_or_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
    }
    Enums: {
      project_status: "draft" | "active" | "funding" | "completed" | "archived"
      submission_status:
        | "new"
        | "reviewing"
        | "approved"
        | "forwarded"
        | "closed"
        | "rejected"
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
      project_status: ["draft", "active", "funding", "completed", "archived"],
      submission_status: [
        "new",
        "reviewing",
        "approved",
        "forwarded",
        "closed",
        "rejected",
      ],
    },
  },
} as const
