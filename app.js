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
