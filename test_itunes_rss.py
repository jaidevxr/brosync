import urllib.request
import json

url = "https://itunes.apple.com/in/rss/topsongs/limit=20/json"
try:
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=5) as response:
        data = json.loads(response.read().decode())
        entries = data.get('feed', {}).get('entry', [])
        print(f"Success! Found {len(entries)} items.")
        if len(entries) > 0:
            print(f"Sample: {entries[0]['title']['label']}")
except Exception as e:
    print(f"Error: {e}")
