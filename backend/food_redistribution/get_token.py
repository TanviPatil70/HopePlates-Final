import os

import requests

url = "http://127.0.0.1:8000/api/token/"
data = {
    "username": os.environ.get("HOPEPLATES_USERNAME"),
    "password": os.environ.get("HOPEPLATES_PASSWORD"),
}

if not data["username"] or not data["password"]:
    raise SystemExit("Set HOPEPLATES_USERNAME and HOPEPLATES_PASSWORD before running this helper.")

response = requests.post(url, json=data)
response.raise_for_status()
print(response.json())
