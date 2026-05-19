import { Innertube } from 'youtubei.js';
async function test() {
  try {
    const yt = await Innertube.create({ client_type: 'ANDROID' });
    const info = await yt.getBasicInfo('8uXrRgp3GLs');
    const format = info.chooseFormat({ type: 'audio', quality: 'best' });
    const url = format.url || (format.signature_cipher ? format.decipher(yt.session.player) : null);
    console.log('URL:', url.substring(0, 50) + '...');
    
    // Test with Android User-Agent
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Dalvik/2.1.0 (Linux; U; Android 11; Pixel 5 Build/RQ3A.210805.001.A1)' }
    });
    console.log('Fetch status:', res.status);
  } catch (e) {
    console.error('Error:', e);
  }
}
test();
