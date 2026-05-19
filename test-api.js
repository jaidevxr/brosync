const PIPED_INSTANCES = [
  "https://pipedapi.kavin.rocks",
  "https://pipedapi.adminforge.de",
  "https://pipedapi.in.projectsegfau.lt",
  "https://api.piped.projectsegfau.lt"
];

async function testPiped() {
  for (const instance of PIPED_INSTANCES) {
    const targetUrl = `${instance}/search?q=arijit&filter=music_songs`;
    console.log(`Testing ${instance}...`);
    try {
      const res = await fetch(targetUrl);
      console.log(`Status: ${res.status}`);
      if (res.ok) {
        const data = await res.json();
        console.log(`Success! Found ${data.items?.length} items.`);
        return;
      }
    } catch (err) {
      console.error(`Error with ${instance}:`, err.message);
    }
  }
}

testPiped();
