import youtubedl from 'youtube-dl-exec';
async function test() {
  try {
    const url = await youtubedl('https://www.youtube.com/watch?v=8uXrRgp3GLs', {
      dumpSingleJson: true,
      noCheckCertificates: true,
      noWarnings: true,
      preferFreeFormats: true,
      format: 'bestaudio'
    });
    console.log('Stream URL:', url.url ? url.url.substring(0, 100) : url.formats[0].url.substring(0, 100));
    const testUrl = url.url || url.formats[0].url;
    const res = await fetch(testUrl, { method: 'HEAD' });
    console.log('Fetch status:', res.status);
  } catch (e) {
    console.error('Error:', e);
  }
}
test();
