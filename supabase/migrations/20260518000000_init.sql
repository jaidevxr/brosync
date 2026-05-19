-- Create profiles table
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  avatar_url text,
  updated_at timestamp with time zone DEFAULT timezone('utc'::text, now())
);

-- Enable RLS for profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public profiles are viewable by everyone." 
  ON public.profiles FOR SELECT USING (true);

CREATE POLICY "Users can insert their own profile." 
  ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile." 
  ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Create playlists table
CREATE TABLE IF NOT EXISTS public.playlists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  cover_url text,
  is_imported boolean DEFAULT false,
  import_source text, -- 'spotify', 'youtube'
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.playlists ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Playlists are viewable by everyone." 
  ON public.playlists FOR SELECT USING (true);

CREATE POLICY "Users can create their own playlists." 
  ON public.playlists FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own playlists." 
  ON public.playlists FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own playlists." 
  ON public.playlists FOR DELETE USING (auth.uid() = user_id);

-- Create playlist_tracks table
CREATE TABLE IF NOT EXISTS public.playlist_tracks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  playlist_id uuid REFERENCES public.playlists(id) ON DELETE CASCADE,
  track_id text NOT NULL,
  title text NOT NULL,
  artist text NOT NULL,
  thumbnail text,
  duration integer DEFAULT 0,
  position integer NOT NULL DEFAULT 0,
  added_at timestamp with time zone DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.playlist_tracks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Playlist tracks are viewable by everyone." 
  ON public.playlist_tracks FOR SELECT USING (true);

CREATE POLICY "Users can insert tracks to their playlists." 
  ON public.playlist_tracks FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.playlists WHERE id = playlist_id AND user_id = auth.uid())
  );

CREATE POLICY "Users can update tracks in their playlists." 
  ON public.playlist_tracks FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.playlists WHERE id = playlist_id AND user_id = auth.uid())
  );

CREATE POLICY "Users can delete tracks from their playlists." 
  ON public.playlist_tracks FOR DELETE USING (
    EXISTS (SELECT 1 FROM public.playlists WHERE id = playlist_id AND user_id = auth.uid())
  );

-- Create liked_songs table
CREATE TABLE IF NOT EXISTS public.liked_songs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  track_id text NOT NULL,
  title text NOT NULL,
  artist text NOT NULL,
  thumbnail text,
  duration integer DEFAULT 0,
  added_at timestamp with time zone DEFAULT timezone('utc'::text, now()),
  UNIQUE(user_id, track_id)
);

ALTER TABLE public.liked_songs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Liked songs are private." 
  ON public.liked_songs FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can like songs." 
  ON public.liked_songs FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can unlike songs." 
  ON public.liked_songs FOR DELETE USING (auth.uid() = user_id);

-- Create listening_history table
CREATE TABLE IF NOT EXISTS public.listening_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  track_id text NOT NULL,
  title text NOT NULL,
  artist text NOT NULL,
  thumbnail text,
  duration integer DEFAULT 0,
  played_at timestamp with time zone DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.listening_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Listening history is private." 
  ON public.listening_history FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own listening history." 
  ON public.listening_history FOR INSERT WITH CHECK (auth.uid() = user_id);
