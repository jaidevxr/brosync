import { Innertube } from 'youtubei.js';
async function test() {
  try {
    const yt = await Innertube.create({ client_type: 'IOS' });
    const stream = await yt.download('8uXrRgp3GLs', {
      type: 'audio',
      quality: 'best',
      client: 'IOS'
    });
    console.log('Got stream:', !!stream);
    const reader = stream.getReader();
    const { value, done } = await reader.read();
    console.log('Read bytes:', value ? value.length : 0, 'done:', done);
  } catch (e) {
    console.error('Error:', e);
  }
}
test();
