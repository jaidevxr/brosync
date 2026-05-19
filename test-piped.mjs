async function test() {
  const instances = ['https://pipedapi.kavin.rocks', 'https://pipedapi.smnz.de'];
  for (const api of instances) {
    try {
      const res = await fetch(`${api}/streams/8uXrRgp3GLs`);
      const data = await res.json();
      const audioStreams = data.audioStreams;
      if (audioStreams && audioStreams.length > 0) {
        console.log(`Found stream on ${api}:`, audioStreams[0].url.substring(0, 50));
        // Test fetch the audio
        const audioRes = await fetch(audioStreams[0].url, { method: 'HEAD' });
        console.log(`Fetch status on ${api}:`, audioRes.status);
      }
    } catch(e) {
      console.log(`Failed on ${api}:`, e.message);
    }
  }
}
test();
