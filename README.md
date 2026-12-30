# Timely

A responsive, installable world clock and prayer times web app.

## Features
- Searchable countries and selectable time zones
- Live clocks and time differences using the device clock and browser time-zone database
- Original dark theme, light/ocean/purple presets, custom colors and reset
- Five daily prayers for a selected country and city via AlAdhan
- Calculation method and Asr school selection
- Appearance preferences saved in browser storage where available
- Progressive web app manifest, icons and offline app shell

## Run in Google Colab
Upload timely.zip, then run this cell:

```python
from google.colab import files, output
from pathlib import Path
import zipfile, subprocess, time

uploaded = files.upload()  # Choose timely.zip
with zipfile.ZipFile("timely.zip") as archive:
    archive.extractall("/content")

server = subprocess.Popen(
    ["python", "-m", "http.server", "8000", "--directory", "/content/timely"],
    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
)
time.sleep(1)
output.serve_kernel_port_as_iframe(8000, height=950)
```

If you rerun the cell, stop the previous server with `server.terminate()` first.
Colab is for previewing. Browser restrictions on embedded frames can affect
storage and service workers. Use the hosted HTTPS site for installation.

## Publish with GitHub Pages
1. Create a repository named timely.
2. Extract the zip and upload the contents of the timely folder to the
   repository root. index.html must be at the root.
3. Open Settings > Pages. Under Build and deployment, choose Deploy from a
   branch, then main and /(root). Save.
4. Open the published HTTPS URL when Pages finishes deploying.
5. Use your browser's Install app option, or on iPhone use Share > Add to
   Home Screen. Availability varies by browser.

## Prayer times
Choose the clock location, enter the city in that country, and select the
matching time zone in the clock card. Select a calculation method and Asr
school, then press Get prayer times. The API uses the city and country to
locate the request. Different authorities may use different schedules.
The request sends city, country, time zone and calculation settings to
AlAdhan. An internet connection is required for new prayer times.
Check local authorities for official schedules, especially at high latitudes.
No background prayer notifications are included.

## Local preview
From this folder run `python3 -m http.server 8000` and open
http://localhost:8000. Do not open index.html directly as a file for PWA testing.

## Sources
Prayer times: https://aladhan.com/prayer-times-api
Country time zones: IANA tz database zone.tab (public domain).
