const $ = id => document.getElementById(id);
const palettes = {
  dark:  {bg:"#0f172a",card:"#1e293b",accent:"#38bdf8",second:"#4ade80",ink:"#f1f5f9"},
  light: {bg:"#f1f5f9",card:"#ffffff",accent:"#0369a1",second:"#15803d",ink:"#0f172a"},
  ocean: {bg:"#082f49",card:"#0c4a6e",accent:"#67e8f9",second:"#a7f3d0",ink:"#f0f9ff"},
  night: {bg:"#1e1033",card:"#302047",accent:"#c4b5fd",second:"#f9a8d4",ink:"#faf5ff"}
};
const colorKeys = ["bg","card","accent","second","ink"];
let theme = "dark", colors = {...palettes.dark};
function saveSettings() {
  try {localStorage.setItem("timelyAppearance",JSON.stringify({theme,colors}));} catch(e) {}
}
function applyAppearance() {
  const root = document.documentElement.style;
  for (const key of colorKeys) {
    root.setProperty("--"+key,colors[key]);
    $(key).value = colors[key];
  }
  const light = theme === "light";
  root.setProperty("--muted",light ? "#475569" : "#94a3b8");
  root.setProperty("--border",light ? "#cbd5e1" : "#334155");
  root.setProperty("--field",colors.bg);
  $("theme").value = theme;
  document.querySelector('meta[name="theme-color"]').content = colors.bg;
}
try {
  const saved = JSON.parse(localStorage.getItem("timelyAppearance"));
  if (saved && (palettes[saved.theme] || saved.theme === "custom") &&
      colorKeys.every(k => /^#[0-9a-f]{6}$/i.test(saved.colors[k]))) {
    theme = saved.theme; colors = saved.colors;
  }
} catch(e) {}
applyAppearance();
$("theme").onchange = () => {
  theme = $("theme").value;
  if (palettes[theme]) colors = {...palettes[theme]};
  applyAppearance(); saveSettings();
};
for (const key of colorKeys) $(key).oninput = () => {
  theme = "custom"; colors[key] = $(key).value;
  applyAppearance(); saveSettings();
};
$("reset").onclick = () => {
  theme = "dark"; colors = {...palettes.dark}; applyAppearance(); saveSettings();
};

const countryCodes = Object.keys(COUNTRIES).sort((a,b) =>
  COUNTRIES[a].name.localeCompare(COUNTRIES[b].name));
function updateZones(i, preferred) {
  const select = $("zone"+i), code = $("country"+i).value;
  select.replaceChildren();
  for (const zone of COUNTRIES[code]?.zones || [])
    select.add(new Option(zone.replaceAll("_"," "),zone));
  if (preferred && [...select.options].some(o => o.value === preferred))
    select.value = preferred;
  refresh();
}
function fillCountries(i, preferred) {
  const select = $("country"+i);
  const previous = select.value || preferred;
  const query = $("search"+i).value.trim().toLowerCase();
  const matches = countryCodes.filter(code =>
    COUNTRIES[code].name.toLowerCase().includes(query) || code.toLowerCase() === query);
  select.replaceChildren();
  for (const code of matches) select.add(new Option(COUNTRIES[code].name,code));
  if (!matches.length) select.add(new Option("No countries found",""));
  else if (matches.includes(previous)) select.value = previous;
  updateZones(i);
}
function offsetMinutes(now,tz) {
  const part = new Intl.DateTimeFormat("en-US",{timeZone:tz,timeZoneName:"longOffset"})
    .formatToParts(now).find(p => p.type === "timeZoneName").value;
  const match = part.match(/GMT([+-])(\d{2}):(\d{2})/);
  if (!match) {
    if (part === "GMT" || part === "UTC") return 0;
    throw new Error("Time zone offset unavailable");
  }
  return (match[1] === "+" ? 1 : -1) * (+match[2]*60 + +match[3]);
}
function formatOffset(n) {
  return "UTC"+(n >= 0 ? "+" : "-")+String(Math.floor(Math.abs(n)/60)).padStart(2,"0")+
    ":"+String(Math.abs(n)%60).padStart(2,"0");
}
function refresh() {
  const now = new Date(), offsets = [];
  for (let i=1;i<=2;i++) {
    const tz = $("zone"+i).value;
    try {
      if (!tz) throw new Error("No zone");
      $("clock"+i).textContent = now.toLocaleTimeString("en-US",{
        timeZone:tz,hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:true});
      $("date"+i).textContent = now.toLocaleDateString("en-US",{
        timeZone:tz,weekday:"long",day:"numeric",month:"long",year:"numeric"});
      offsets[i] = offsetMinutes(now,tz);
      $("offset"+i).textContent = formatOffset(offsets[i]);
    } catch(e) {
      $("clock"+i).textContent = "--:--:--";
      $("date"+i).textContent = "";
      $("offset"+i).textContent = tz ? "Time zone unsupported by browser" : "";
    }
  }
  if (offsets[1] === undefined || offsets[2] === undefined) {
    $("difference").textContent = "Select supported locations";
    $("explanation").textContent = "";
    return;
  }
  const diff = offsets[2]-offsets[1];
  $("difference").textContent = diff ? Math.floor(Math.abs(diff)/60)+"h "+Math.abs(diff)%60+"m" : "Same time";
  $("explanation").textContent = diff ?
    COUNTRIES[$("country2").value].name+" is "+(diff>0 ? "ahead of " : "behind ")+COUNTRIES[$("country1").value].name+"." :
    "Both selected locations have the same time.";
}
for (let i=1;i<=2;i++) {
  $("search"+i).oninput = () => {fillCountries(i); prayerLocationChanged(i);};
  $("country"+i).onchange = () => {updateZones(i); prayerLocationChanged(i);};
  $("zone"+i).onchange = () => {refresh(); prayerLocationChanged(i);};
}
fillCountries(1,"KW");
fillCountries(2,"GB");
let clockTimer = setInterval(refresh,1000);
$("toggle").onclick = () => {
  if (clockTimer !== null) {
    clearInterval(clockTimer); clockTimer = null; $("toggle").textContent = "Resume Clock";
  } else {
    refresh(); clockTimer = setInterval(refresh,1000); $("toggle").textContent = "Pause Clock";
  }
};
function localDate(tz) {
  const parts = new Intl.DateTimeFormat("en-GB",{timeZone:tz,day:"2-digit",month:"2-digit",year:"numeric"})
    .formatToParts(new Date());
  const get = type => parts.find(p => p.type === type).value;
  return get("day")+"-"+get("month")+"-"+get("year");
}
let requestId = 0, loadedKey = "", hasLoaded = false;
function prayerLocationChanged(i) {
  if ($("prayerLocation").value !== String(i)) return;
  invalidatePrayer();
  $("city").value = $("country"+i).value === "KW" ? "Kuwait City" : "";
}
function invalidatePrayer() {
  requestId++; loadedKey = "";
  $("prayerList").replaceChildren();
  $("prayerStatus").textContent = "Enter the city and request prayer times.";
}
$("prayerLocation").onchange = () => prayerLocationChanged($("prayerLocation").value);
for (const id of ["city","method","school"]) $(id).oninput = invalidatePrayer;
async function loadPrayer() {
  const i = $("prayerLocation").value;
  const code = $("country"+i).value, tz = $("zone"+i).value;
  const city = $("city").value.trim();
  if (!code || !tz || !city) {
    $("prayerStatus").textContent = "Select a country, time zone and city first.";
    return;
  }
  const id = ++requestId;
  $("prayerStatus").textContent = "Loading prayer times…";
  $("prayerList").replaceChildren();
  const date = localDate(tz);
  const params = new URLSearchParams({
    city,country:code,method:$("method").value,school:$("school").value,timezonestring:tz
  });
  try {
    const response = await fetch("https://api.aladhan.com/v1/timingsByCity/"+date+"?"+params);
    if (!response.ok) throw new Error("Request failed");
    const result = await response.json();
    if (result.code !== 200 || !result.data?.timings) throw new Error("Location unavailable");
    if (id !== requestId) return;
    const fragment = document.createDocumentFragment();
    for (const name of ["Fajr","Dhuhr","Asr","Maghrib","Isha"]) {
      const time = result.data.timings[name]?.match(/^\d{2}:\d{2}/)?.[0];
      const item = document.createElement("div"); item.className = "prayer-item";
      const label = document.createElement("span"); label.textContent = name;
      const value = document.createElement("strong"); value.textContent = time || "—";
      item.append(label,value); fragment.append(item);
    }
    $("prayerList").append(fragment);
    $("prayerStatus").textContent = city+" · "+date+" · "+tz+" (24-hour time)";
    loadedKey = date; hasLoaded = true;
  } catch(e) {
    if (id === requestId) $("prayerStatus").textContent =
      "Could not load prayer times. Check the city, country and internet connection, then retry.";
  }
}
$("loadPrayer").onclick = loadPrayer;
setInterval(() => {
  const tz = $("zone"+$("prayerLocation").value).value;
  if (hasLoaded && loadedKey && tz && localDate(tz) !== loadedKey) loadPrayer();
},60000);
refresh();
loadPrayer();
if ("serviceWorker" in navigator && location.protocol !== "file:" && window.isSecureContext) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

// TIMELY — Worldwide Prayer Times Fix
;(() => {
  const oldPanel = document.querySelector(".prayer");
  if (oldPanel) oldPanel.style.display = "none";

  const panel = document.createElement("section");
  panel.className = "card prayer";

  panel.innerHTML = `
    <h2>🕌 Worldwide Prayer Times</h2>

    <label>Search country</label>
    <input id="pt-search" type="search"
      placeholder="Search country...">

    <label>Prayer country</label>
    <select id="pt-country"></select>

    <label>City</label>
    <input id="pt-city" placeholder="e.g. London">

    <button id="pt-find">Find city</button>

    <label>Choose city</label>
    <select id="pt-results"></select>

    <label>Calculation method</label>
    <select id="pt-method">
      <option value="3">Muslim World League</option>
      <option value="9">Kuwait</option>
      <option value="4">Umm al-Qura</option>
      <option value="2">ISNA</option>
      <option value="1">Karachi</option>
      <option value="5">Egyptian</option>
      <option value="13">Diyanet</option>
    </select>

    <label>Asr school</label>
    <select id="pt-school">
      <option value="0">Standard</option>
      <option value="1">Hanafi</option>
    </select>

    <button id="pt-load">Get prayer times</button>

    <p id="pt-status" class="detail"></p>
    <div id="pt-list" class="prayer-list"></div>
  `;

  if (oldPanel) oldPanel.after(panel);
  else document.querySelector("main").append(panel);

  const el = id => document.getElementById("pt-" + id);

  const codes = Object.keys(COUNTRIES).sort((a, b) =>
    COUNTRIES[a].name.localeCompare(COUNTRIES[b].name)
  );

  let cities = [];
  let searchId = 0;
  let prayerId = 0;

  function clearResults() {
    prayerId++;
    el("list").replaceChildren();
  }

  function fillCountries() {
    const query = el("search").value.toLowerCase().trim();
    const previous = el("country").value || "KW";

    el("country").replaceChildren();

    for (const code of codes) {
      if (COUNTRIES[code].name.toLowerCase().includes(query)) {
        el("country").add(
          new Option(COUNTRIES[code].name, code)
        );
      }
    }

    if ([...el("country").options].some(
      option => option.value === previous
    )) {
      el("country").value = previous;
    }

    resetCity();
  }

  function resetCity() {
    searchId++;
    clearResults();
    cities = [];
    el("results").replaceChildren();
    el("city").value = "";
    el("status").textContent =
      "Enter a city in your selected country.";
  }

  async function findCity() {
    const country = el("country").value;
    const city = el("city").value.trim();

    if (!country || city.length < 2) {
      el("status").textContent =
        "Please select a country and enter a city.";
      return;
    }

    const id = ++searchId;
    clearResults();
    el("status").textContent = "Searching...";

    try {
      const params = new URLSearchParams({
        name: city,
        countryCode: country,
        count: "20",
        language: "en"
      });

      const response = await fetch(
        "https://geocoding-api.open-meteo.com/v1/search?" +
        params
      );

      if (!response.ok) throw new Error();

      const data = await response.json();
      if (id !== searchId) return;

      cities = (data.results || []).filter(
        c => c.country_code === country && c.timezone
      );

      el("results").replaceChildren();

      cities.forEach((c, i) => {
        el("results").add(new Option(
          [c.name, c.admin1, COUNTRIES[country].name]
            .filter(Boolean).join(", "),
          String(i)
        ));
      });

      if (!cities.length) {
        el("status").textContent =
          "City not found. Try another spelling.";
        return;
      }

      el("status").textContent = "City found.";
      await getPrayers();

    } catch {
      if (id === searchId) {
        el("status").textContent =
          "City search failed. Check your internet.";
      }
    }
  }

  async function getPrayers() {
    const city = cities[Number(el("results").value)];

    clearResults();
    const id = prayerId;

    if (!city || city.country_code !== el("country").value) {
      el("status").textContent =
        "Find and select a city first.";
      return;
    }

    el("status").textContent = "Loading prayer times...";

    try {
      const date = new Intl.DateTimeFormat("en-GB", {
        timeZone: city.timezone,
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
      }).format(new Date()).replaceAll("/", "-");

      const params = new URLSearchParams({
        latitude: city.latitude,
        longitude: city.longitude,
        timezonestring: city.timezone,
        method: el("method").value,
        school: el("school").value
      });

      const response = await fetch(
        "https://api.aladhan.com/v1/timings/" +
        date + "?" + params
      );

      if (!response.ok) throw new Error();

      const data = await response.json();
      if (id !== prayerId) return;
      if (!data.data?.timings) throw new Error();

      for (const name of [
        "Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"
      ]) {
        const card = document.createElement("div");
        card.className = "prayer-item";

        const title = document.createElement("span");
        title.textContent = name;

        const time = document.createElement("strong");
        time.textContent =
          data.data.timings[name]?.slice(0, 5) || "—";

        card.append(title, time);
        el("list").append(card);
      }

      el("status").textContent =
        city.name + " • " + city.timezone + " • " + date;

    } catch {
      if (id === prayerId) {
        el("status").textContent =
          "Unable to load prayer times. Please retry.";
      }
    }
  }

  el("search").oninput = fillCountries;
  el("country").onchange = resetCity;

  el("city").oninput = () => {
    searchId++;
    clearResults();
    cities = [];
    el("results").replaceChildren();
    el("status").textContent = "Press Find city.";
  };

  el("find").onclick = findCity;
  el("load").onclick = getPrayers;
  el("results").onchange = getPrayers;
  el("method").onchange = getPrayers;
  el("school").onchange = getPrayers;

  fillCountries();
})();
