// BROSYNC Recommendation Engine — Metrolist-style
// Client-side recommendations using listening history + preferences
// Powers: Quick Picks, Listen Again, Similar To, Mixed For You, Forgotten Favorites

import { searchMusic, getGenreMix, getArtistTopTracks, type MusicTrack } from './music-engine';

// ── History Schema ─────────────────────────────────────
export interface HistoryEntry {
  id: string;
  title: string;
  artist: string;
  thumbnail: string;
  duration: number;
  videoId?: string;
  audioUrl?: string;
  playCount: number;
  lastPlayed: number; // timestamp
  firstPlayed: number;
}

const HISTORY_KEY = 'brosync_history_v2';
const MAX_HISTORY = 200;

// ── Read/Write History ─────────────────────────────────
export function getHistory(): HistoryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
  } catch { return []; }
}

function saveHistory(history: HistoryEntry[]) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, MAX_HISTORY)));
}

// Record a play event
export function recordPlay(track: {
  id: string; title: string; artist: string;
  thumbnail?: string; duration?: number; videoId?: string; audioUrl?: string;
}) {
  const history = getHistory();
  const normKey = `${track.title.toLowerCase().trim()}-${track.artist.toLowerCase().split(',')[0].trim()}`;
  const existing = history.find(h => {
    const hKey = `${h.title.toLowerCase().trim()}-${h.artist.toLowerCase().split(',')[0].trim()}`;
    return hKey === normKey || h.id === track.id;
  });

  if (existing) {
    existing.playCount++;
    existing.lastPlayed = Date.now();
    if (track.thumbnail) existing.thumbnail = track.thumbnail;
    if (track.videoId) existing.videoId = track.videoId;
    // Move to front
    const idx = history.indexOf(existing);
    history.splice(idx, 1);
    history.unshift(existing);
  } else {
    history.unshift({
      id: track.id,
      title: track.title,
      artist: track.artist,
      thumbnail: track.thumbnail || '',
      duration: track.duration || 0,
      videoId: track.videoId,
      audioUrl: track.audioUrl,
      playCount: 1,
      lastPlayed: Date.now(),
      firstPlayed: Date.now(),
    });
  }

  saveHistory(history);
}

// ── Get Top Artists (by play count, weighted by recency) ──
export function getTopArtists(limit = 5): { name: string; count: number }[] {
  const history = getHistory();
  const artistMap = new Map<string, number>();

  for (const h of history) {
    const primary = h.artist.split(/[,&]/)[0].trim();
    if (!primary) continue;
    const key = primary.toLowerCase();
    // Weight: playCount * recency factor
    const daysSince = (Date.now() - h.lastPlayed) / (1000 * 60 * 60 * 24);
    const recencyWeight = Math.max(0.2, 1 - daysSince / 30); // decays over 30 days
    const score = (artistMap.get(key) || 0) + h.playCount * recencyWeight;
    artistMap.set(key, score);
  }

  return Array.from(artistMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name, count]) => ({
      name: name.charAt(0).toUpperCase() + name.slice(1), // capitalize
      count: Math.round(count),
    }));
}

// ══════════════════════════════════════════════════════
// RECOMMENDATION FUNCTIONS
// ══════════════════════════════════════════════════════

// Quick Picks — tracks from your top artists
export async function getQuickPicks(): Promise<MusicTrack[]> {
  const topArtists = getTopArtists(3);
  if (topArtists.length === 0) {
    // No history — use genre preferences
    const prefs = getPreferredGenres();
    if (prefs.length > 0) {
      const genre = prefs[Math.floor(Math.random() * prefs.length)];
      return getGenreMix(genre);
    }
    return searchMusic('top hits 2025');
  }

  // Fetch tracks from top 2-3 artists in parallel
  const results = await Promise.allSettled(
    topArtists.slice(0, 2).map(a => getArtistTopTracks(a.name))
  );

  const all: MusicTrack[] = [];
  for (const r of results) {
    if (r.status === 'fulfilled') all.push(...r.value.slice(0, 6));
  }

  // Shuffle and deduplicate
  const shuffled = all.sort(() => 0.5 - Math.random());
  const seen = new Set<string>();
  return shuffled.filter(t => {
    const key = `${t.title.toLowerCase()}-${t.artist.toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 10);
}

// Listen Again — recently played tracks (deduped)
export function getListenAgain(limit = 15): HistoryEntry[] {
  return getHistory().slice(0, limit);
}

// Similar to [Artist] — picks your top artist, finds related tracks
export async function getSimilarTo(): Promise<{ artist: string; tracks: MusicTrack[] }> {
  const topArtists = getTopArtists(5);
  if (topArtists.length === 0) {
    return { artist: 'Popular Artists', tracks: await searchMusic('popular music mix') };
  }

  // Rotate artist based on time
  const idx = Math.floor(Date.now() / (1000 * 60 * 30)) % topArtists.length; // changes every 30 min
  const artist = topArtists[idx].name;

  const tracks = await searchMusic(`${artist} similar artists songs`);
  return { artist, tracks: tracks.slice(0, 10) };
}

// Mixed for You — blends multiple genres
export async function getMixedForYou(): Promise<MusicTrack[]> {
  const prefs = getPreferredGenres();
  const genres = prefs.length >= 2 ? prefs : ['pop', 'bollywood', 'lofi'];

  // Pick 2 random genres and blend
  const shuffled = [...genres].sort(() => 0.5 - Math.random());
  const picks = shuffled.slice(0, 2);

  const results = await Promise.allSettled(
    picks.map(g => getGenreMix(g))
  );

  const all: MusicTrack[] = [];
  for (const r of results) {
    if (r.status === 'fulfilled') all.push(...r.value.slice(0, 5));
  }

  return all.sort(() => 0.5 - Math.random()).slice(0, 8);
}

// Forgotten Favorites — played before but not recently
export function getForgottenFavorites(): HistoryEntry[] {
  const history = getHistory();
  const now = Date.now();
  const threeDaysAgo = now - 3 * 24 * 60 * 60 * 1000;
  const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;

  return history
    .filter(h => h.lastPlayed < threeDaysAgo && h.firstPlayed < sevenDaysAgo && h.playCount >= 2)
    .sort((a, b) => b.playCount - a.playCount)
    .slice(0, 8);
}

// ── Mood Queries ───────────────────────────────────────
export const MOODS = [
  { id: 'energize', label: 'Energize', emoji: '⚡', query: 'energetic upbeat hits music' },
  { id: 'chill', label: 'Chill', emoji: '🌙', query: 'chill relaxing lo-fi music' },
  { id: 'focus', label: 'Focus', emoji: '🎯', query: 'focus study concentration music' },
  { id: 'workout', label: 'Workout', emoji: '💪', query: 'workout gym motivation music' },
  { id: 'romance', label: 'Romance', emoji: '💕', query: 'romantic love songs music' },
  { id: 'party', label: 'Party', emoji: '🎉', query: 'party dance club hits music' },
  { id: 'sad', label: 'Sad', emoji: '😢', query: 'sad emotional songs music' },
  { id: 'sleep', label: 'Sleep', emoji: '😴', query: 'sleep ambient calm music' },
] as const;

export async function getMoodMix(moodId: string): Promise<MusicTrack[]> {
  const mood = MOODS.find(m => m.id === moodId);
  if (!mood) return [];
  return searchMusic(mood.query);
}

// ── Helpers ────────────────────────────────────────────
function getPreferredGenres(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    return JSON.parse(localStorage.getItem('brosync_preferred_genres') || '[]');
  } catch { return []; }
}
