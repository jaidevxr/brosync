import urllib.request
import urllib.error
import json

url = "https://saavn.dev/api/search/songs?query=arijit"
try:
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=5) as response:
        data = json.loads(response.read().decode())
        print(f"Success! Found {len(data.get('data', {}).get('results', []))} items.")
except Exception as e:
    print(f"Error: {e}")
