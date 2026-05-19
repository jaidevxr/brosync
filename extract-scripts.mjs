import fs from 'fs';
const html = fs.readFileSync('embed.html', 'utf8');

// The new Spotify embed uses a state script. Look for an entity that contains tracks.
const regex = /<script[^>]*>(.*?)<\/script>/g;
let match;
while ((match = regex.exec(html)) !== null) {
  const content = match[1];
  if (content.includes('tracks') || content.includes('trackList')) {
    fs.appendFileSync('scripts.log', content + '\n\n==================\n\n');
  }
}
console.log("Done extracting scripts with 'tracks'");
