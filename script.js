document.addEventListener("DOMContentLoaded", () => {
  const depot = { lat: 28.61, lon: 77.21 }; // change this to your city if desired
  let map = L.map("map").setView([depot.lat, depot.lon], 14);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap contributors"
  }).addTo(map);

  let bins = [];
  let markers = [];
  let routeLine = null;

  const DEFAULT_BIN_COUNT = 20;
  const UPDATE_INTERVAL = 5000; // ms
  let EMISSION_KG_PER_KM = 1.0; // estimate; change as desired

  function toRad(v) { return v * Math.PI / 180; }
  function haversine(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLon/2)**2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function generateBins(n = DEFAULT_BIN_COUNT) {
    bins = [];
    for (let i = 0; i < n; i++) {
      const jitterLat = (Math.random() - 0.5) * 0.02;
      const jitterLon = (Math.random() - 0.5) * 0.02;
      bins.push({
        id: i,
        lat: depot.lat + jitterLat,
        lon: depot.lon + jitterLon,
        fill: Math.floor(Math.random() * 100)
      });
    }
  }

  function drawBins(threshold) {
    markers.forEach(m => map.removeLayer(m));
    markers = [];
    bins.forEach(b => {
      const color = b.fill >= threshold ? "red" : "green";
      const circle = L.circleMarker([b.lat, b.lon], {
        radius: 8,
        color,
        fillOpacity: 0.9
      }).addTo(map);
      circle.bindPopup(`<b>Bin ${b.id}</b><br>Fill: ${b.fill}%`);
      markers.push(circle);
    });
  }

  function nearestNeighborRoute(fullBins) {
    if (!fullBins.length) return [depot, depot];
    let unvisited = fullBins.map(b => ({ ...b }));
    let route = [depot];
    let current = { ...depot };
    while (unvisited.length > 0) {
      let nearestIndex = 0;
      let nearestDist = Infinity;
      for (let i = 0; i < unvisited.length; i++) {
        const d = haversine(current.lat, current.lon, unvisited[i].lat, unvisited[i].lon);
        if (d < nearestDist) {
          nearestDist = d;
          nearestIndex = i;
        }
      }
      route.push(unvisited[nearestIndex]);
      current = unvisited[nearestIndex];
      unvisited.splice(nearestIndex, 1);
    }
    route.push(depot);
    return route;
  }

  function fixedRouteAllBins() {
    return [depot, ...bins.map(b => ({ lat: b.lat, lon: b.lon })), depot];
  }

  function routeLengthKm(route) {
    if (!route || route.length < 2) return 0;
    let s = 0;
    for (let i = 0; i < route.length - 1; i++) {
      s += haversine(route[i].lat, route[i].lon, route[i+1].lat, route[i+1].lon);
    }
    return s;
  }

  function updateStats(fullCount, fixedKm, optKm) {
    document.getElementById("fullCount").textContent = fullCount;
    document.getElementById("fixedKm").textContent = fixedKm.toFixed(2);
    document.getElementById("optKm").textContent = optKm.toFixed(2);
    const saved = Math.max(0, fixedKm - optKm);
    document.getElementById("savedKm").textContent = saved.toFixed(2);
    const savedCo2 = saved * EMISSION_KG_PER_KM;
    document.getElementById("savedCo2").textContent = savedCo2.toFixed(2);
  }

  function drawRoute(route) {
    if (routeLine) { map.removeLayer(routeLine); routeLine = null; }
    const latlngs = route.map(p => [p.lat, p.lon]);
    routeLine = L.polyline(latlngs, { color: "blue", weight: 4, opacity: 0.8 }).addTo(map);
    try { map.fitBounds(routeLine.getBounds(), { padding: [40, 40] }); } catch(e) {}
  }

  function optimizeRouteHandler() {
    const threshold = parseInt(document.getElementById("threshold").value, 10) || 70;
    const fullBins = bins.filter(b => b.fill >= threshold);
    if (fullBins.length === 0) {
      alert("No bins need collection (over threshold).");
      return;
    }
    const optRoute = nearestNeighborRoute(fullBins);
    drawRoute(optRoute);
    const fixedRoute = fixedRouteAllBins();
    const fixedKm = routeLengthKm(fixedRoute);
    const optKm = routeLengthKm(optRoute);
    updateStats(fullBins.length, fixedKm, optKm);
  }

  document.getElementById("optimizeBtn").addEventListener("click", optimizeRouteHandler);
  document.getElementById("binCount").addEventListener("change", (e) => {
    const n = parseInt(e.target.value, 10) || DEFAULT_BIN_COUNT;
    generateBins(n);
    drawBins(parseInt(document.getElementById("threshold").value, 10));
    if (routeLine) { map.removeLayer(routeLine); routeLine = null; }
  });

  function periodicUpdate() {
    const n = parseInt(document.getElementById("binCount").value, 10) || DEFAULT_BIN_COUNT;
    generateBins(n);
    const threshold = parseInt(document.getElementById("threshold").value, 10) || 70;
    drawBins(threshold);
    if (routeLine) { map.removeLayer(routeLine); routeLine = null; }
  }

  generateBins(DEFAULT_BIN_COUNT);
  drawBins(70);
  setInterval(periodicUpdate, UPDATE_INTERVAL);
});
