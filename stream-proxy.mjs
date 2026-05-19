// BROSYNC Stream Proxy — powered by youtubei.js
// Local proxy server that extracts full-length YouTube audio streams
// Runs alongside the Vite dev server on port 3001

import { Innertube, Platform } from 'youtubei.js';
import youtubedl from 'youtube-dl-exec';
import express from 'express';
import cors from 'cors';

const app = express();
const PORT = 3001;

app.use(cors({ origin: '*' }));

// Provide JS evaluator required for deciphering YouTube signatures
Platform.shim.eval = async (data) => {
  return new Function(data.output)();
};

// Initialize YouTube client (singleton)
let yt = null;
let ytReady = false;

async function getYT() {
  if (!yt) {
    console.log('[init] Creating Innertube client...');
    yt = await Innertube.create({
      lang: 'en',
      location: 'IN',
      retrieve_player: true,
      client_type: 'ANDROID', // Use ANDROID client to bypass complex WEB deciphering
    });
    ytReady = true;
    console.log('[init] Innertube client ready!');
  }
  return yt;
}

// Pre-initialize on startup
getYT().catch(err => console.error('[init error]', err.message));

// Cache resolved stream info for 30 minutes
const streamCache = new Map();
const CACHE_TTL = 30 * 60 * 1000;

function cleanCache() {
  const now = Date.now();
  for (const [key, entry] of streamCache) {
    if (now - entry.timestamp > CACHE_TTL) {
      streamCache.delete(key);
    }
  }
}
setInterval(cleanCache, 5 * 60 * 1000);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', ytReady, cached: streamCache.size });
});

// Search YouTube (using ultra-fast Innertube API)
app.get('/search', async (req, res) => {
  const query = req.query.q;
  if (!query) return res.status(400).json({ error: 'Missing query parameter "q"' });
  
  try {
    const ytClient = await getYT();
    const search = await ytClient.search(query, { type: 'video' });
    
    const videoIds = [];
    if (search.results) {
      for (const item of search.results) {
        if (item.type === 'Video' && item.id) {
          videoIds.push(item.id);
          if (videoIds.length >= 5) break;
        }
      }
    }
    
    res.json({ videoIds });
  } catch (err) {
    console.error('[search error]', err.message);
    res.status(500).json({ error: 'Search failed: ' + err.message });
  }
});

// Spotify Playlist fetcher (gets unlimited tracks via API, or 100 via fallback)
app.get('/spotify-playlist/:id', async (req, res) => {
  const { id } = req.params;
  
  const clientId = process.env.SPOTIFY_CLIENT_ID || process.env.VITE_SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  
  // Helper function for fallback
  const fetchFallback = async () => {
    console.log(`[spotify fallback] Falling back to spotify-url-info (max 100 tracks)`);
    const { getTracks } = await import('spotify-url-info').then(m => m.default(fetch));
    const tracks = await getTracks(`https://open.spotify.com/playlist/${id}`);
    
    if (tracks && tracks.length > 0) {
      const trackNames = tracks.map(t => `${t.name} ${t.artists?.[0]?.name || ''}`.trim());
      return res.json({ tracks: trackNames });
    } else {
      return res.status(404).json({ error: 'No tracks found' });
    }
  };

  try {
    // Strategy 1: Official Spotify API (Unlimited Tracks)
    if (clientId && clientSecret) {
      try {
        console.log(`[spotify API] Fetching playlist ${id} using official API`);
        
        // 1. Get access token
        const tokenRes = await fetch('https://accounts.spotify.com/api/token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Authorization': 'Basic ' + Buffer.from(`${clientId}:${clientSecret}`).toString('base64')
          },
          body: 'grant_type=client_credentials'
        });
        
        const tokenData = await tokenRes.json();
        if (!tokenData.access_token) {
          throw new Error('Failed to get token (Premium might be required)');
        }
        
        // 2. Fetch all tracks with pagination
        let allTrackNames = [];
        let nextUrl = `https://api.spotify.com/v1/playlists/${id}/tracks?limit=100`;
        
        while (nextUrl && allTrackNames.length < 2000) { // Safety cap at 2000
          const tracksRes = await fetch(nextUrl, {
            headers: { 'Authorization': `Bearer ${tokenData.access_token}` }
          });
          const tracksData = await tracksRes.json();
          
          if (tracksData.error) {
            throw new Error(tracksData.error.message || 'API blocked');
          }
          
          if (tracksData.items) {
            tracksData.items.forEach(item => {
              if (item.track && item.track.name) {
                allTrackNames.push(`${item.track.name} ${item.track.artists?.[0]?.name || ''}`.trim());
              }
            });
            nextUrl = tracksData.next;
          } else {
            break;
          }
        }
        
        console.log(`[spotify API] Successfully fetched ${allTrackNames.length} tracks`);
        return res.json({ tracks: allTrackNames });
      } catch (apiErr) {
        console.warn(`[spotify API error] ${apiErr.message} - Attempting fallback...`);
        return await fetchFallback();
      }
    } else {
      return await fetchFallback();
    }
  } catch (err) {
    console.error(`[spotify error] ${id}:`, err.message);
    res.status(500).json({ error: 'Spotify fetch failed: ' + err.message });
  }
});

// Get stream info for a video ID using Innertube (instant URL extraction)
app.get('/stream/:videoId', async (req, res) => {
  const { videoId } = req.params;

  const cached = streamCache.get(videoId);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return res.json(cached.data);
  }

  try {
    const ytClient = await getYT();
    const info = await ytClient.getBasicInfo(videoId, 'ANDROID');
    
    // Get best audio format
    const format = info.chooseFormat({ type: 'audio', quality: 'best' });
    const streamUrl = format ? format.url : '';
    
    const result = {
      title: info.basic_info.title,
      videoId: videoId,
      hasStream: !!streamUrl,
      streamUrl: streamUrl,
    };
    
    streamCache.set(videoId, { data: result, timestamp: Date.now() });
    res.json(result);
  } catch (err) {
    console.error(`[stream info error] ${videoId}:`, err.message);
    res.status(500).json({ error: 'Failed to get stream info' });
  }
});

// Proxy the actual audio stream (solves CORS and 403 blocks)
// Now reuses cached URL from /stream instead of running yt-dlp again
app.get('/proxy/:videoId', async (req, res) => {
  const { videoId } = req.params;

  try {
    let url = '';
    
    // Check if we already extracted the URL via /stream
    if (cached && Date.now() - cached.timestamp < CACHE_TTL && cached.data.streamUrl) {
      url = cached.data.streamUrl;
    } else {
      console.log(`[proxy stream] ${videoId} extracting with Innertube`);
      const ytClient = await getYT();
      const info = await ytClient.getBasicInfo(videoId, 'ANDROID');
      const format = info.chooseFormat({ type: 'audio', quality: 'best' });
      url = format ? format.url : '';
      
      if (url) {
        streamCache.set(videoId, {
          data: { title: info.basic_info.title, videoId, hasStream: true, streamUrl: url },
          timestamp: Date.now()
        });
      }
    }
    
    if (!url) {
      throw new Error('Could not get stream URL');
    }
    
    // Proxy the audio through our server to avoid CORS
    const headers = {
      'User-Agent': 'com.google.android.youtube/19.29.37 (Linux; U; Android 11; en_US) gzip',
    };
    
    if (req.headers.range) {
      headers['Range'] = req.headers.range;
    }
    
    const response = await fetch(url, { headers });
    
    // Forward response headers
    res.status(response.status);
    if (response.headers.get('content-type')) res.setHeader('Content-Type', response.headers.get('content-type'));
    if (response.headers.get('content-length')) res.setHeader('Content-Length', response.headers.get('content-length'));
    if (response.headers.get('content-range')) res.setHeader('Content-Range', response.headers.get('content-range'));
    res.setHeader('Accept-Ranges', 'bytes');
    
    // Stream to response using node streams
    const reader = response.body.getReader();
    const pump = async () => {
      while (true) {
        const { done, value } = await reader.read();
        if (done) { res.end(); break; }
        if (!res.writableEnded) {
          const canContinue = res.write(Buffer.from(value));
          if (!canContinue) {
            await new Promise(resolve => res.once('drain', resolve));
          }
        } else {
          break;
        }
      }
    };
    
    pump().catch(err => {
      console.error(`[stream error] ${videoId}:`, err.message);
      if (!res.headersSent) res.status(500).end();
    });
    
    req.on('close', () => {
      reader.cancel().catch(() => {});
    });
  } catch (err) {
    console.error(`[proxy error] ${videoId}:`, err.message);
    if (!res.headersSent) {
      res.status(500).json({ error: err.message || 'Proxy failed' });
    }
  }
});

app.listen(PORT, () => {
  console.log(`\n🎵 BROSYNC Stream Proxy running on http://localhost:${PORT}`);
  console.log(`   /health        - Health check`);
  console.log(`   /search?q=...  - Search YouTube`);
  console.log(`   /stream/:id    - Get stream info`);
  console.log(`   /proxy/:id     - Proxy audio stream (CORS-safe)\n`);
});

