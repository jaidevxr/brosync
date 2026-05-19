import { Innertube } from 'youtubei.js';
async function test() {
  try {
    const yt = await Innertube.create({ client_type: 'ANDROID' });
    const info = await yt.getBasicInfo('8uXrRgp3GLs');
    const format = info.chooseFormat({ type: 'audio', quality: 'best' });
    console.log('Format:', JSON.stringify(format, null, 2));
  } catch (e) {
    console.error('Error:', e);
  }
}
test();
