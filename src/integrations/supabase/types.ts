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
      profiles: {
        Row: {
          id: string
          full_name: string | null
          avatar_url: string | null
          updated_at: string | null
        }
        Insert: {
          id: string
          full_name?: string | null
          avatar_url?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          full_name?: string | null
          avatar_url?: string | null
          updated_at?: string | null
        }
      }
      playlists: {
        Row: {
          id: string
          user_id: string
          name: string
          description: string | null
          cover_url: string | null
          is_imported: boolean | null
          import_source: string | null
          created_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          name: string
          description?: string | null
          cover_url?: string | null
          is_imported?: boolean | null
          import_source?: string | null
          created_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          name?: string
          description?: string | null
          cover_url?: string | null
          is_imported?: boolean | null
          import_source?: string | null
          created_at?: string | null
        }
      }
      playlist_tracks: {
        Row: {
          id: string
          playlist_id: string
          track_id: string
          title: string
          artist: string
          thumbnail: string | null
          duration: number | null
          position: number
          added_at: string | null
        }
        Insert: {
          id?: string
          playlist_id: string
          track_id: string
          title: string
          artist: string
          thumbnail?: string | null
          duration?: number | null
          position?: number
          added_at?: string | null
        }
        Update: {
          id?: string
          playlist_id?: string
          track_id?: string
          title?: string
          artist?: string
          thumbnail?: string | null
          duration?: number | null
          position?: number
          added_at?: string | null
        }
      }
      liked_songs: {
        Row: {
          id: string
          user_id: string
          track_id: string
          title: string
          artist: string
          thumbnail: string | null
          duration: number | null
          added_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          track_id: string
          title: string
          artist: string
          thumbnail?: string | null
          duration?: number | null
          added_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          track_id?: string
          title?: string
          artist?: string
          thumbnail?: string | null
          duration?: number | null
          added_at?: string | null
        }
      }
      listening_history: {
        Row: {
          id: string
          user_id: string
          track_id: string
          title: string
          artist: string
          thumbnail: string | null
          duration: number | null
          played_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          track_id: string
          title: string
          artist: string
          thumbnail?: string | null
          duration?: number | null
          played_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          track_id?: string
          title?: string
          artist?: string
          thumbnail?: string | null
          duration?: number | null
          played_at?: string | null
        }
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
