import https from 'https';
import fs from 'fs';

const url = 'https://open.spotify.com/embed/playlist/0i2S0eEdftTrmLKueMWUKX';

https.get(url, (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    fs.writeFileSync('embed.html', data);
    console.log("Saved. Length:", data.length);
    
    // Test regex
    const trackMatches = data.match(/"name":"([^"]+)"/g);
    console.log("Matches:", trackMatches ? trackMatches.length : 0);
    if (trackMatches) {
        console.log(trackMatches.slice(0, 5));
    }
  });
}).on('error', err => console.error(err));
