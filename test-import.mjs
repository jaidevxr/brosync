import fs from 'fs';

async function test() {
  const playlistId = '0i2S0eEdftTrmLKueMWUKX';
  const embedUrl = `https://open.spotify.com/embed/playlist/${playlistId}`;
  const proxyEmbedUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(embedUrl)}`;
  
  try {
    const res = await fetch(proxyEmbedUrl);
    console.log("Status:", res.status);
    if (res.ok) {
      const html = await res.text();
      console.log("HTML length:", html.length);
      fs.writeFileSync('embed.html', html);
      
      const trackMatches = html.match(/"name":"([^"]+)"/g);
      console.log("Matches:", trackMatches ? trackMatches.length : 0);
      if (trackMatches) {
          console.log(trackMatches.slice(0, 5));
      }
    } else {
        console.log("Failed:", await res.text());
    }
  } catch (err) {
    console.error(err);
  }
}

test();
