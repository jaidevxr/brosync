import play from 'play-dl';
async function test() {
  try {
    const stream = await play.stream('https://www.youtube.com/watch?v=8uXrRgp3GLs');
    console.log('Stream URL:', stream.url.substring(0, 100) + '...');
    
    // Fetch to see if it gives 403
    const res = await fetch(stream.url);
    console.log('Fetch status:', res.status);
    console.log('Type:', stream.type);
  } catch (e) {
    console.error('Error:', e);
  }
}
test();
