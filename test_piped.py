import urllib.request
import urllib.error
import json

PIPED_INSTANCES = [
  "https://pipedapi.kavin.rocks",
  "https://pipedapi.adminforge.de",
  "https://pipedapi.in.projectsegfau.lt",
  "https://api.piped.projectsegfau.lt",
  "https://piped-api.lunar.icu",
  "https://piped-api.garudalinux.org",
  "https://pipedapi.syncpundit.io"
]

for instance in PIPED_INSTANCES:
    print(f"Testing {instance}...")
    url = f"{instance}/search?q=arijit&filter=music_songs"
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=5) as response:
            data = json.loads(response.read().decode())
            print(f"Success! Found {len(data.get('items', []))} items.")
    except Exception as e:
        print(f"Error: {e}")
