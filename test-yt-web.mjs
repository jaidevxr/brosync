import { Innertube } from 'youtubei.js';
async function test() {
  try {
    const yt = await Innertube.create({ client_type: 'WEB' });
    const info = await yt.getBasicInfo('8uXrRgp3GLs');
    const format = info.chooseFormat({ type: 'audio', quality: 'best' });
    const url = format.url || (format.signature_cipher ? format.decipher(yt.session.player) : null);
    console.log('URL:', url.substring(0, 50) + '...');
    
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36' }
    });
    console.log('Fetch status:', res.status);
  } catch (e) {
    console.error('Error:', e);
  }
}
test();
