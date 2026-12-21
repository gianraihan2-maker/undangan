CREATE TABLE konfirmasi (
  id TEXT PRIMARY KEY NOT NULL,
  nama TEXT NOT NULL CHECK(length(nama) BETWEEN 1 AND 100),
  kehadiran TEXT NOT NULL CHECK(kehadiran IN ('Hadir','Berhalangan Hadir')),
  pendamping TEXT CHECK(length(pendamping) BETWEEN 1 AND 100),
  hubungan TEXT CHECK(length(hubungan) BETWEEN 1 AND 64),
  dibuat_utc TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ((pendamping IS NULL AND hubungan IS NULL) OR
         (kehadiran = 'Hadir' AND pendamping IS NOT NULL AND hubungan IS NOT NULL))
);
