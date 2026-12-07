import { query } from "./db.js";
import { hashSecret } from "./password.js";
import brandConfig from "../config/brand.json" with { type: "json" };

const BRAND_NAME = brandConfig.brandName || "Cinémora";

export async function initDatabase({ force = false } = {}) {
  if (!force && globalThis.__cinepolosDbInitialized) {
    return { success: true, cached: true };
  }
  if (!force && globalThis.__cinepolosDbInitPromise) {
    return globalThis.__cinepolosDbInitPromise;
  }

  const runInit = async () => {
    // Fast-path check: if core tables already exist with data, skip 40+ DDL/seed round-trips
    if (!force) {
      try {
        const quickCheck = await query(
          `SELECT (SELECT COUNT(*) FROM movies)::int AS m_cnt, (SELECT COUNT(*) FROM cinemas)::int AS c_cnt`
        );
        if (quickCheck.rows[0]?.m_cnt > 0 && quickCheck.rows[0]?.c_cnt > 0) {
          globalThis.__cinepolosDbInitialized = true;
          return { success: true, fastSkipped: true };
        }
      } catch {
        // Table doesn't exist yet, proceed with full initialization
      }
    }
  // 1. Enum user_role & Table users (ADMIN, OFFICER, KASIR, USER)
  await query(`
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
        CREATE TYPE user_role AS ENUM ('ADMIN', 'OFFICER', 'KASIR', 'USER');
      END IF;
    END $$;
  `);

  await query(`
    CREATE TABLE IF NOT EXISTS public.users (
      id BIGSERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL UNIQUE,
      phone_number VARCHAR(50) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      role user_role DEFAULT 'USER',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Idempotent migration: standardize role ENUM cleanly to ('ADMIN', 'OFFICER', 'KASIR', 'USER')
  await query(`
    DO $$
    DECLARE
      col_udt TEXT;
      has_legacy BOOLEAN;
    BEGIN
      SELECT udt_name INTO col_udt
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'role';

      SELECT EXISTS (
        SELECT 1
        FROM pg_enum e
        JOIN pg_type t ON e.enumtypid = t.oid
        WHERE t.typname = 'user_role'
          AND e.enumlabel IN ('PETUGAS_BIOSKOP', 'PETUGAS_OUTLET')
      ) INTO has_legacy;

      IF col_udt IS NOT NULL AND col_udt <> 'user_role' THEN
        UPDATE public.users
        SET role = 'USER'
        WHERE role IS NULL OR UPPER(TRIM(role::text)) IN ('CUSTOMER', '');

        ALTER TABLE public.users ALTER COLUMN role DROP DEFAULT;
        ALTER TABLE public.users
          ALTER COLUMN role TYPE user_role USING (
            CASE
              WHEN UPPER(TRIM(role::text)) = 'ADMIN' THEN 'ADMIN'::user_role
              WHEN UPPER(TRIM(role::text)) IN ('PETUGAS_BIOSKOP', 'OFFICER') THEN 'OFFICER'::user_role
              WHEN UPPER(TRIM(role::text)) IN ('PETUGAS_OUTLET', 'KASIR') THEN 'KASIR'::user_role
              ELSE 'USER'::user_role
            END
          );
        ALTER TABLE public.users ALTER COLUMN role SET DEFAULT 'USER'::user_role;
      ELSIF has_legacy THEN
        CREATE TYPE user_role_v2 AS ENUM ('ADMIN', 'OFFICER', 'KASIR', 'USER');
        ALTER TABLE public.users ALTER COLUMN role DROP DEFAULT;
        ALTER TABLE public.users
          ALTER COLUMN role TYPE user_role_v2 USING (
            CASE
              WHEN UPPER(TRIM(role::text)) = 'ADMIN' THEN 'ADMIN'::user_role_v2
              WHEN UPPER(TRIM(role::text)) IN ('PETUGAS_BIOSKOP', 'OFFICER') THEN 'OFFICER'::user_role_v2
              WHEN UPPER(TRIM(role::text)) IN ('PETUGAS_OUTLET', 'KASIR') THEN 'KASIR'::user_role_v2
              ELSE 'USER'::user_role_v2
            END
          );
        DROP TYPE user_role;
        ALTER TYPE user_role_v2 RENAME TO user_role;
        ALTER TABLE public.users ALTER COLUMN role SET DEFAULT 'USER'::user_role;
      ELSE
        UPDATE public.users SET role = 'USER'::user_role WHERE role IS NULL;
      END IF;
    END $$;
  `);

  // 2. Table cinemas
  await query(`
    CREATE TABLE IF NOT EXISTS cinemas (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      city VARCHAR(100) NOT NULL,
      address TEXT NOT NULL
    );
  `);

  // 3. Table studios
  await query(`
    CREATE TABLE IF NOT EXISTS studios (
      id SERIAL PRIMARY KEY,
      cinema_id INTEGER NOT NULL,
      name VARCHAR(100) NOT NULL,
      studio_type VARCHAR(50) DEFAULT 'REGULAR',
      total_capacity INTEGER NOT NULL,
      CONSTRAINT fk_studios_cinema_id_cinemas FOREIGN KEY (cinema_id) REFERENCES cinemas(id) ON DELETE CASCADE
    );
  `);

  // 4. Table seats
  await query(`
    CREATE TABLE IF NOT EXISTS seats (
      id SERIAL PRIMARY KEY,
      studio_id INTEGER NOT NULL,
      row_label VARCHAR(2) NOT NULL,
      seat_number INTEGER NOT NULL,
      seat_tier VARCHAR(50) DEFAULT 'STANDARD',
      price_multiplier DECIMAL(4,2) DEFAULT 1.00,
      CONSTRAINT fk_seats_studio_id_studios FOREIGN KEY (studio_id) REFERENCES studios(id) ON DELETE CASCADE,
      CONSTRAINT uq_physical_seat UNIQUE (studio_id, row_label, seat_number)
    );
  `);

  // 5. Table movies
  await query(`
    CREATE TABLE IF NOT EXISTS movies (
      id SERIAL PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      genre VARCHAR(255) NOT NULL,
      duration_minutes INTEGER NOT NULL,
      age_rating VARCHAR(50) NOT NULL,
      release_date DATE NOT NULL,
      status VARCHAR(50) DEFAULT 'NOW_SHOWING',
      poster_src VARCHAR(255),
      trailer_id VARCHAR(50),
      badge_format VARCHAR(100),
      synopsis TEXT
    );
  `);

  // 6. Table schedules
  await query(`
    CREATE TABLE IF NOT EXISTS schedules (
      id BIGSERIAL PRIMARY KEY,
      movie_id INTEGER NOT NULL,
      studio_id INTEGER NOT NULL,
      show_date DATE NOT NULL,
      start_time TIME NOT NULL,
      end_time TIME NOT NULL,
      base_price DECIMAL(10,2) NOT NULL,
      status VARCHAR(50) DEFAULT 'OPEN',
      CONSTRAINT fk_schedules_movie_id_movies FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE RESTRICT,
      CONSTRAINT fk_schedules_studio_id_studios FOREIGN KEY (studio_id) REFERENCES studios(id) ON DELETE RESTRICT,
      CONSTRAINT uq_studio_timeslot UNIQUE (studio_id, show_date, start_time)
    );
  `);

  // 7. Table bookings
  await query(`
    CREATE TABLE IF NOT EXISTS bookings (
      id BIGSERIAL PRIMARY KEY,
      booking_code VARCHAR(50) NOT NULL UNIQUE,
      user_id BIGINT,
      schedule_id BIGINT NOT NULL,
      total_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
      status VARCHAR(50) DEFAULT 'PENDING',
      expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_bookings_user_id_users FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
      CONSTRAINT fk_bookings_schedule_id_schedules FOREIGN KEY (schedule_id) REFERENCES schedules(id) ON DELETE RESTRICT
    );
  `);

  // Idempotent migration: allow bookings.user_id to be NULL on user deletion (preserve booking/payment history)
  await query(`
    DO $$
    DECLARE
      fk_name TEXT;
    BEGIN
      ALTER TABLE bookings ALTER COLUMN user_id DROP NOT NULL;
      FOR fk_name IN
        SELECT conname
        FROM pg_constraint
        WHERE conrelid = 'bookings'::regclass
          AND confrelid = 'users'::regclass
          AND contype = 'f'
          AND confdeltype <> 'n'
      LOOP
        EXECUTE format('ALTER TABLE bookings DROP CONSTRAINT %I', fk_name);
      END LOOP;
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'bookings'::regclass
          AND confrelid = 'users'::regclass
          AND contype = 'f'
          AND confdeltype = 'n'
      ) THEN
        ALTER TABLE bookings
          ADD CONSTRAINT fk_bookings_user_id_users
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL;
      END IF;
    END $$;
  `);

  // 8. Table booking_seats
  await query(`
    CREATE TABLE IF NOT EXISTS booking_seats (
      id BIGSERIAL PRIMARY KEY,
      booking_id BIGINT NOT NULL,
      schedule_id BIGINT NOT NULL,
      seat_id INTEGER NOT NULL,
      final_price DECIMAL(10,2) NOT NULL,
      seat_status VARCHAR(50) DEFAULT 'LOCKED',
      qr_token VARCHAR(255) NOT NULL UNIQUE,
      checked_in_at TIMESTAMP WITH TIME ZONE,
      CONSTRAINT fk_booking_seats_booking_id_bookings FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
      CONSTRAINT fk_booking_seats_schedule_id_schedules FOREIGN KEY (schedule_id) REFERENCES schedules(id) ON DELETE RESTRICT,
      CONSTRAINT fk_booking_seats_seat_id_seats FOREIGN KEY (seat_id) REFERENCES seats(id) ON DELETE RESTRICT,
      CONSTRAINT uq_schedule_seat UNIQUE (schedule_id, seat_id)
    );
  `);

  // 9. Table payments
  await query(`
    CREATE TABLE IF NOT EXISTS payments (
      id BIGSERIAL PRIMARY KEY,
      booking_id BIGINT NOT NULL,
      payer_name VARCHAR(255) NOT NULL,
      payment_method VARCHAR(50) NOT NULL,
      amount_paid DECIMAL(12,2) NOT NULL,
      payment_status VARCHAR(50) DEFAULT 'UNPAID',
      paid_at TIMESTAMP WITH TIME ZONE,
      CONSTRAINT fk_payments_booking_id_bookings FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
    );
  `);

  // 10. Table audit_logs
  await query(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id BIGSERIAL PRIMARY KEY,
      table_name VARCHAR(100) NOT NULL,
      record_id BIGINT NOT NULL,
      action_type VARCHAR(50) NOT NULL,
      old_values JSONB NOT NULL,
      new_values JSONB NOT NULL,
      changed_by VARCHAR(100) NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // SEED INITIAL DATA IF EMPTY
  const cinemaCheck = await query("SELECT COUNT(*) FROM cinemas");
  if (parseInt(cinemaCheck.rows[0].count, 10) === 0) {
    // Seed Cinema
    const cinemaRes = await query(
      `INSERT INTO cinemas (name, city, address)
       VALUES ($1, 'JABODETABEK', 'Jl. M.H. Thamrin No. 1, Jakarta Pusat')
       RETURNING id`,
      [`${BRAND_NAME} Grand Mall Jakarta`]
    );
    const cinemaId = cinemaRes.rows[0].id;

    // Seed Studios
    const std1 = await query(
      `INSERT INTO studios (cinema_id, name, studio_type, total_capacity)
       VALUES ($1, 'Studio 1 Regular', 'REGULAR', 64) RETURNING id`,
      [cinemaId]
    );
    const std2 = await query(
      `INSERT INTO studios (cinema_id, name, studio_type, total_capacity)
       VALUES ($1, 'Macro Cinema Studio', 'MACRO_POLOS', 64) RETURNING id`,
      [cinemaId]
    );
    const std3 = await query(
      `INSERT INTO studios (cinema_id, name, studio_type, total_capacity)
       VALUES ($1, $2, 'VIPOLOS', 32) RETURNING id`,
      [cinemaId, `${BRAND_NAME} VIP Studio`]
    );

    const studioIds = [std1.rows[0].id, std2.rows[0].id, std3.rows[0].id];

    // Seed Seats for first studio (Rows A to H, 1 to 8)
    const rows = ["A", "B", "C", "D", "E", "F", "G", "H"];
    for (const sId of studioIds) {
      for (const r of rows) {
        for (let num = 1; num <= 8; num++) {
          await query(
            `INSERT INTO seats (studio_id, row_label, seat_number, seat_tier, price_multiplier)
             VALUES ($1, $2, $3, 'STANDARD', 1.00)
             ON CONFLICT DO NOTHING`,
            [sId, r, num]
          );
        }
      }
    }
  }

  // Seed Movies if empty
  const movieCheck = await query("SELECT COUNT(*) FROM movies");
  if (parseInt(movieCheck.rows[0].count, 10) === 0) {
    const movieData = [
      {
        title: "The Hunger Games: The Ballad of Songbirds & Snakes",
        genre: "Aksi, Petualangan, Fiksi Ilmiah",
        duration: 157,
        ageRating: "13+",
        releaseDate: "2024-11-15",
        status: "NOW_SHOWING",
        posterSrc: "/poster-hunger-games.jpg",
        trailerId: "RzTia1A5c0o",
        badgeFormat: "Macro 2D",
        synopsis: "Perjalanan masa muda Coriolanus Snow sebelum menjadi Presiden tiran Panem.",
      },
      {
        title: "Hamka: Awal Mula Vol. 1",
        genre: "Drama, Biografi Sejarah",
        duration: 110,
        ageRating: "SU",
        releaseDate: "2024-11-16",
        status: "NOW_SHOWING",
        posterSrc: "/poster-hamka.jpg",
        trailerId: "Jb2d2L9c_9I",
        badgeFormat: `${BRAND_NAME} VIP`,
        synopsis: "Kisah keteguhan moral dan perjuangan diplomasi Buya Hamka.",
      },
      {
        title: "Ramayana: The Legend of Prince Rama",
        genre: "Animasi Epik, Aksi",
        duration: 135,
        ageRating: "SU",
        releaseDate: "2024-11-10",
        status: "NOW_SHOWING",
        posterSrc: "/poster-ramayana.jpg",
        trailerId: "xRj_aW03kKk",
        badgeFormat: "Macro Atmos",
        synopsis: "Restorasi mahakarya animasi klasik kualitas 4K.",
      },
      {
        title: "People Pleaser",
        genre: "Komedi, Drama Romantis",
        duration: 105,
        ageRating: "13+",
        releaseDate: "2024-11-18",
        status: "NOW_SHOWING",
        posterSrc: "/poster-people-pleaser.jpg",
        trailerId: "Z5h4a89wL1g",
        badgeFormat: BRAND_NAME,
        synopsis: "Perjalanan seorang wanita yang selalu mengorbankan kenyamanan dirinya demi orang lain.",
      },
      {
        title: "Sumpah Darah",
        genre: "Horor Mencekam",
        duration: 102,
        ageRating: "D17+",
        releaseDate: "2024-11-28",
        status: "ADVANCE_TICKET",
        posterSrc: "/poster-sumpah-darah.jpg",
        trailerId: "xRj_aW03kKk",
        badgeFormat: `${BRAND_NAME} Regular`,
        synopsis: "Kisah kutukan darah kuno yang menuntut balas pada sebuah keluarga di desa terpencil.",
      },
      {
        title: "13 Bom di Jakarta",
        genre: "Aksi Spionase",
        duration: 143,
        ageRating: "13+",
        releaseDate: "2024-12-28",
        status: "ADVANCE_TICKET",
        posterSrc: "/poster-13-bom.jpg",
        trailerId: "Z1oQhCqU5R0",
        badgeFormat: "Macro Cinema",
        synopsis: "Serangan teror terkoordinasi di jantung kota Jakarta mengancam keselamatan jutaan warga.",
      },
      {
        title: "Desember Terakhir",
        genre: "Romansa Hangat",
        duration: 98,
        ageRating: "SU",
        releaseDate: "2024-12-21",
        status: "ADVANCE_TICKET",
        posterSrc: "/poster-desember-terakhir.jpg",
        trailerId: "RzTia1A5c0o",
        badgeFormat: `${BRAND_NAME} Regular`,
        synopsis: "Pertemuan hangat di tengah hujan bulan Desember mengubah takdir dua insan selamanya.",
      },
      {
        title: "Siksa Kubur",
        genre: "Horor Religi",
        duration: 115,
        ageRating: "D17+",
        releaseDate: "2024-12-24",
        status: "ADVANCE_TICKET",
        posterSrc: "/poster-siksa-kubur.jpg",
        trailerId: "Jb2d2L9c_9I",
        badgeFormat: `${BRAND_NAME} Regular`,
        synopsis: "Pencarian pembuktian terhadap siksa kubur yang berujung pada teror nyata tak terelakkan.",
      },
      {
        title: "Pulang Kampung",
        genre: "Drama Keluarga",
        duration: 108,
        ageRating: "SU",
        releaseDate: "2024-12-20",
        status: "ADVANCE_TICKET",
        posterSrc: "/poster-pulang-kampung.jpg",
        trailerId: "Z5h4a89wL1g",
        badgeFormat: `${BRAND_NAME} Regular`,
        synopsis: "Perjalanan pulang ke kampung halaman yang menyatukan kembali ikatan keluarga yang sempat renggang.",
      },
      {
        title: "Orang Sebelah",
        genre: "Horor Thriller",
        duration: 95,
        ageRating: "D17+",
        releaseDate: "2024-12-25",
        status: "ADVANCE_TICKET",
        posterSrc: "/poster-orang-sebelah.jpg",
        trailerId: "xRj_aW03kKk",
        badgeFormat: `${BRAND_NAME} Regular`,
        synopsis: "Suara mencurigakan dari unit apartemen sebelah membuka misteri kelam yang mengancam nyawa.",
      },
    ];

    // Get a studio id for schedules
    const stdRes = await query("SELECT id FROM studios LIMIT 3");
    const studiosList = stdRes.rows.map((r) => r.id);

    for (const m of movieData) {
      const insertedMovie = await query(
        `INSERT INTO movies (title, genre, duration_minutes, age_rating, release_date, status, poster_src, trailer_id, badge_format, synopsis)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING id`,
        [
          m.title,
          m.genre,
          m.duration,
          m.ageRating,
          m.releaseDate,
          m.status,
          m.posterSrc,
          m.trailerId,
          m.badgeFormat,
          m.synopsis,
        ]
      );

      const movieId = insertedMovie.rows[0].id;

      // Seed schedules for now showing movies
      if (m.status === "NOW_SHOWING" && studiosList.length > 0) {
        const timeslots = [
          { start: "12:15:00", end: "14:52:00", price: 40000, studio: studiosList[0] },
          { start: "15:20:00", end: "17:57:00", price: 75000, studio: studiosList[1] || studiosList[0] },
          { start: "18:25:00", end: "21:02:00", price: 100000, studio: studiosList[2] || studiosList[0] },
          { start: "21:30:00", end: "23:55:00", price: 40000, studio: studiosList[0] },
        ];

        const today = new Date().toISOString().split("T")[0];

        for (const ts of timeslots) {
          await query(
            `INSERT INTO schedules (movie_id, studio_id, show_date, start_time, end_time, base_price, status)
             VALUES ($1, $2, $3, $4, $5, $6, 'OPEN')
             ON CONFLICT DO NOTHING`,
            [movieId, ts.studio, today, ts.start, ts.end, ts.price]
          );
        }
      }
    }
  }

  // Seed default demo users only outside production
  if (process.env.NODE_ENV !== "production") {
    const defaultAccounts = [
      {
        name: `Administrator Utama ${BRAND_NAME}`,
        email: "admin@cinepolos.id",
        phone: "08111222333",
        pin: "admin123",
        role: "ADMIN",
      },
      {
        name: "Petugas Bioskop (Jadwal)",
        email: "petugas@cinepolos.id",
        phone: "08111999888",
        pin: "petugas123",
        role: "OFFICER",
      },
      {
        name: "Petugas Outlet & Gate Scanner",
        email: "outlet@cinepolos.id",
        phone: "08111555666",
        pin: "outlet123",
        role: "KASIR",
      },
      {
        name: `Member Club ${BRAND_NAME}`,
        email: "user@cinepolos.id",
        phone: "081234567890",
        pin: "123456",
        role: "USER",
      },
    ];

    for (const acc of defaultAccounts) {
      await query(
        `INSERT INTO users (name, email, phone_number, password_hash, role)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (email) DO NOTHING`,
        [acc.name, acc.email, acc.phone, hashSecret(acc.pin), acc.role]
      );
    }
  }

  return { success: true };
  };

  globalThis.__cinepolosDbInitPromise = runInit()
    .then((res) => {
      globalThis.__cinepolosDbInitialized = true;
      return res;
    })
    .finally(() => {
      globalThis.__cinepolosDbInitPromise = null;
    });

  return globalThis.__cinepolosDbInitPromise;
}
