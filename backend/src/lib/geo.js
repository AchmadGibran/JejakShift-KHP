'use strict';

const toRad = (d) => (d * Math.PI) / 180;
// Jarak lingkaran besar dalam km
function haversineKm(lat1, lng1, lat2, lng2) {
  const a =
    Math.sin(toRad(lat2 - lat1) / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(toRad(lng2 - lng1) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}
module.exports = { haversineKm };
