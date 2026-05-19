import youtubedl from 'youtube-dl-exec';
async function test() {
  try {
    const info = await youtubedl('ytsearch5:never gonna give you up', {
      dumpSingleJson: true,
      noCheckCertificates: true,
      noWarnings: true,
      preferFreeFormats: true,
      extractInfo: true,
      ignoreErrors: true
    });
    const entries = info.entries || [info];
    console.log('Search results:', entries.map(e => ({ id: e.id, title: e.title })));
  } catch (e) {
    console.error('Error:', e);
  }
}
test();
