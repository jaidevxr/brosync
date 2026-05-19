import urllib.request
import urllib.error
import json

url = "https://itunes.apple.com/search?term=arijit&entity=song&limit=5"
try:
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=5) as response:
        data = json.loads(response.read().decode())
        print(f"Success! Found {data.get('resultCount', 0)} items.")
        if data.get('resultCount', 0) > 0:
            print(f"Sample URL: {data['results'][0].get('previewUrl')}")
except Exception as e:
    print(f"Error: {e}")
