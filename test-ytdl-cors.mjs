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
    const testUrl = url.url || url.formats[0].url;
    const res = await fetch(testUrl, { method: 'HEAD' });
    console.log('CORS Headers:');
    console.log('access-control-allow-origin:', res.headers.get('access-control-allow-origin'));
  } catch (e) {
    console.error('Error:', e);
  }
}
test();
