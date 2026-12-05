-- Jarak presensi ke titik kedai & status di dalam/luar radius (null bila geofence nonaktif atau tanpa koordinat)
ALTER TABLE attendance ADD COLUMN in_distance_m integer;
ALTER TABLE attendance ADD COLUMN in_radius boolean;
