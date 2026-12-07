import { query } from "./db.js";
import { hashSecret } from "./password.js";
import brandConfig from "../config/brand.json" with { type: "json" };

const BRAND_NAME = brandConfig.brandName || "Workmora";

export async function initDatabase({ force = false } = {}) {
  if (!force && globalThis.__cinepolosDbInitialized) {
    return { success: true, cached: true };
  }
  if (!force && globalThis.__cinepolosDbInitPromise) {
    return globalThis.__cinepolosDbInitPromise;
  }

  const runInit = async () => {
    if (!force) {
      try {
        const quickCheck = await query(
          `SELECT (SELECT COUNT(*) FROM public.spaces)::int AS s_cnt, (SELECT COUNT(*) FROM public.venues)::int AS v_cnt`
        );
        if (quickCheck.rows[0]?.s_cnt > 0 && quickCheck.rows[0]?.v_cnt > 0) {
          globalThis.__cinepolosDbInitialized = true;
          return { success: true, fastSkipped: true };
        }
      } catch {
        // Table doesn't exist yet, proceed with migration & initialization
      }
    }

    // Auto-migrate legacy cinema columns/tables if upgrading from cinema-ticketing
    try {
      await query(`
        DO $$
        BEGIN
          IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='promos' AND column_name='target_movie_id') THEN
            ALTER TABLE public.promos RENAME COLUMN target_movie_id TO target_space_id;
          END IF;
          IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='promos' AND column_name='target_movie_ids') THEN
            ALTER TABLE public.promos RENAME COLUMN target_movie_ids TO target_space_ids;
          END IF;
          IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='users' AND column_name='cinema_id') THEN
            ALTER TABLE public.users RENAME COLUMN cinema_id TO venue_id;
          END IF;
        END $$;
      `);
      const hasLegacyMovies = await query(
        `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='movies') AS legacy`
      );
      if (hasLegacyMovies.rows[0]?.legacy) {
        await query(`
          DROP TABLE IF EXISTS
            public.booking_seats,
            public.seat_locks,
            public.payments,
            public.bookings,
            public.schedules,
            public.seats,
            public.studios,
            public.movies,
            public.cinemas
          CASCADE;
        `);
      }
    } catch {
      // Ignore if fresh database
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
        venue_id INTEGER,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 2. Table venues (Single-Venue Working Space Profile)
    await query(`
      CREATE TABLE IF NOT EXISTS public.venues (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        city VARCHAR(100) NOT NULL,
        address TEXT NOT NULL,
        open_hours VARCHAR(100) DEFAULT '08:00 - 22:00 WIB',
        facilities TEXT DEFAULT 'High-Speed Wi-Fi 1 Gbps, Coffee & Tea Bar, Smart Locker, Mushola, Printing Corner'
      );
    `);
    await query(`ALTER TABLE public.venues ADD COLUMN IF NOT EXISTS open_hours VARCHAR(100) DEFAULT '08:00 - 22:00 WIB'`);
    await query(`ALTER TABLE public.venues ADD COLUMN IF NOT EXISTS facilities TEXT DEFAULT 'High-Speed Wi-Fi 1 Gbps, Coffee & Tea Bar, Smart Locker, Mushola, Printing Corner'`);

    // 3. Table rooms (Zones / Meeting Rooms / Private Offices inside the single venue)
    await query(`
      CREATE TABLE IF NOT EXISTS public.rooms (
        id SERIAL PRIMARY KEY,
        venue_id INTEGER NOT NULL,
        name VARCHAR(100) NOT NULL,
        room_type VARCHAR(50) DEFAULT 'OPEN_DESK',
        total_capacity INTEGER NOT NULL,
        weekday_price INTEGER DEFAULT 35000,
        weekday_surcharge INTEGER DEFAULT 0,
        weekend_surcharge INTEGER DEFAULT 10000,
        holiday_surcharge INTEGER DEFAULT 10000,
        vip_surcharge INTEGER DEFAULT 15000,
        sweetbox_surcharge INTEGER DEFAULT 20000,
        CONSTRAINT fk_rooms_venue_id_venues FOREIGN KEY (venue_id) REFERENCES public.venues(id) ON DELETE CASCADE
      );
    `);

    // 4. Table desks (Desks / Pods / Workstations inside rooms)
    await query(`
      CREATE TABLE IF NOT EXISTS public.desks (
        id SERIAL PRIMARY KEY,
        room_id INTEGER NOT NULL,
        row_label VARCHAR(2) NOT NULL,
        desk_number INTEGER NOT NULL,
        desk_tier VARCHAR(50) DEFAULT 'STANDARD',
        price_multiplier DECIMAL(4,2) DEFAULT 1.00,
        CONSTRAINT fk_desks_room_id_rooms FOREIGN KEY (room_id) REFERENCES public.rooms(id) ON DELETE CASCADE,
        CONSTRAINT uq_physical_desk UNIQUE (room_id, row_label, desk_number)
      );
    `);

    // 5. Table spaces (Working Space Catalog & Packages)
    await query(`
      CREATE TABLE IF NOT EXISTS public.spaces (
        id SERIAL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        category VARCHAR(255) NOT NULL,
        duration_minutes INTEGER NOT NULL,
        capacity_label VARCHAR(50) NOT NULL,
        available_date DATE NOT NULL,
        status VARCHAR(50) DEFAULT 'AVAILABLE',
        image_src VARCHAR(255),
        tour_url VARCHAR(100),
        badge_format VARCHAR(100),
        description TEXT,
        base_price INTEGER DEFAULT 35000,
        amenities TEXT DEFAULT '["Wi-Fi 1 Gbps","Stopkontak","AC"]',
        booking_mode VARCHAR(30) DEFAULT 'HYBRID'
      );
    `);
    await query(`ALTER TABLE public.spaces ADD COLUMN IF NOT EXISTS base_price INTEGER DEFAULT 35000`);
    await query(`ALTER TABLE public.spaces ADD COLUMN IF NOT EXISTS amenities TEXT DEFAULT '["Wi-Fi 1 Gbps","Stopkontak","AC"]'`);
    await query(`ALTER TABLE public.spaces ADD COLUMN IF NOT EXISTS booking_mode VARCHAR(30) DEFAULT 'HYBRID'`);

    // 6. Table time_slots (Operational Time Slots per room & date)
    await query(`
      CREATE TABLE IF NOT EXISTS public.time_slots (
        id BIGSERIAL PRIMARY KEY,
        space_id INTEGER NOT NULL,
        room_id INTEGER NOT NULL,
        slot_date DATE NOT NULL,
        start_time TIME NOT NULL,
        end_time TIME NOT NULL,
        base_price DECIMAL(10,2) NOT NULL,
        status VARCHAR(50) DEFAULT 'OPEN',
        CONSTRAINT fk_time_slots_space_id_spaces FOREIGN KEY (space_id) REFERENCES public.spaces(id) ON DELETE RESTRICT,
        CONSTRAINT fk_time_slots_room_id_rooms FOREIGN KEY (room_id) REFERENCES public.rooms(id) ON DELETE RESTRICT,
        CONSTRAINT uq_room_timeslot UNIQUE (room_id, slot_date, start_time)
      );
    `);

    // 7. Table bookings
    await query(`
      CREATE TABLE IF NOT EXISTS public.bookings (
        id BIGSERIAL PRIMARY KEY,
        booking_code VARCHAR(50) NOT NULL UNIQUE,
        user_id BIGINT,
        slot_id BIGINT NOT NULL,
        booking_scope VARCHAR(30) DEFAULT 'DESK',
        total_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
        status VARCHAR(50) DEFAULT 'PENDING',
        expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_bookings_user_id_users FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL,
        CONSTRAINT fk_bookings_slot_id_time_slots FOREIGN KEY (slot_id) REFERENCES public.time_slots(id) ON DELETE RESTRICT
      );
    `);
    await query(`ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS booking_scope VARCHAR(30) DEFAULT 'DESK'`);

    // 8. Table booking_desks
    await query(`
      CREATE TABLE IF NOT EXISTS public.booking_desks (
        id BIGSERIAL PRIMARY KEY,
        booking_id BIGINT NOT NULL,
        slot_id BIGINT NOT NULL,
        desk_id INTEGER NOT NULL,
        final_price DECIMAL(10,2) NOT NULL,
        desk_status VARCHAR(50) DEFAULT 'LOCKED',
        qr_token VARCHAR(255) NOT NULL UNIQUE,
        checked_in_at TIMESTAMP WITH TIME ZONE,
        CONSTRAINT fk_booking_desks_booking_id_bookings FOREIGN KEY (booking_id) REFERENCES public.bookings(id) ON DELETE CASCADE,
        CONSTRAINT fk_booking_desks_slot_id_time_slots FOREIGN KEY (slot_id) REFERENCES public.time_slots(id) ON DELETE RESTRICT,
        CONSTRAINT fk_booking_desks_desk_id_desks FOREIGN KEY (desk_id) REFERENCES public.desks(id) ON DELETE RESTRICT,
        CONSTRAINT uq_slot_desk UNIQUE (slot_id, desk_id)
      );
    `);

    // 9. Table desk_locks (10-minute temporary desk hold)
    await query(`
      CREATE TABLE IF NOT EXISTS public.desk_locks (
        id BIGSERIAL PRIMARY KEY,
        slot_id BIGINT NOT NULL,
        desk_id INTEGER NOT NULL,
        session_id VARCHAR(255) NOT NULL,
        user_id BIGINT,
        expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT uq_slot_desk_lock UNIQUE (slot_id, desk_id)
      );
    `);

    // 10. Table payments
    await query(`
      CREATE TABLE IF NOT EXISTS public.payments (
        id BIGSERIAL PRIMARY KEY,
        booking_id BIGINT NOT NULL,
        payer_name VARCHAR(255) NOT NULL,
        payment_method VARCHAR(50) NOT NULL,
        amount_paid DECIMAL(12,2) NOT NULL,
        payment_status VARCHAR(50) DEFAULT 'UNPAID',
        paid_at TIMESTAMP WITH TIME ZONE,
        gateway_reference VARCHAR(120),
        merchant_order_id VARCHAR(120),
        payment_type VARCHAR(50),
        va_number VARCHAR(100),
        bank_code VARCHAR(50),
        checkout_url TEXT,
        qr_string TEXT,
        qr_code_url TEXT,
        qr_data_uri TEXT,
        expired_at TIMESTAMPTZ,
        channel_fee INTEGER DEFAULT 0,
        CONSTRAINT fk_payments_booking_id_bookings FOREIGN KEY (booking_id) REFERENCES public.bookings(id) ON DELETE CASCADE
      );
    `);

    // 11. Table audit_logs
    await query(`
      CREATE TABLE IF NOT EXISTS public.audit_logs (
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

    // SEED INITIAL DATA (1 VENUE WORKING SPACE) IF EMPTY
    const venueCheck = await query("SELECT COUNT(*) FROM public.venues");
    if (parseInt(venueCheck.rows[0].count, 10) === 0) {
      const venueRes = await query(
        `INSERT INTO public.venues (name, city, address, open_hours, facilities)
         VALUES ($1, 'JAKARTA', 'Jl. Jenderal Sudirman Kav. 52, SCBD, Jakarta Selatan', '08:00 - 22:00 WIB',
                 'High-Speed Wi-Fi 1 Gbps, Free Coffee & Tea Bar, Smart Locker, Ruang Sholat, Print & Scan Corner')
         RETURNING id`,
        [`${BRAND_NAME} Hub SCBD`]
      );
      const venueId = venueRes.rows[0].id;

      const r1 = await query(
        `INSERT INTO public.rooms (venue_id, name, room_type, total_capacity, weekday_price, weekend_surcharge, holiday_surcharge, vip_surcharge, sweetbox_surcharge)
         VALUES ($1, 'Open Coworking Zone A', 'OPEN_DESK', 64, 35000, 10000, 10000, 15000, 20000) RETURNING id`,
        [venueId]
      );
      const r2 = await query(
        `INSERT INTO public.rooms (venue_id, name, room_type, total_capacity, weekday_price, weekend_surcharge, holiday_surcharge, vip_surcharge, sweetbox_surcharge)
         VALUES ($1, 'Focus Pod & Quiet Zone', 'FOCUS_POD', 32, 55000, 10000, 15000, 20000, 25000) RETURNING id`,
        [venueId]
      );
      const r3 = await query(
        `INSERT INTO public.rooms (venue_id, name, room_type, total_capacity, weekday_price, weekend_surcharge, holiday_surcharge, vip_surcharge, sweetbox_surcharge)
         VALUES ($1, 'Collaboration Meeting Room', 'MEETING_ROOM', 16, 75000, 15000, 15000, 20000, 30000) RETURNING id`,
        [venueId]
      );
      const r4 = await query(
        `INSERT INTO public.rooms (venue_id, name, room_type, total_capacity, weekday_price, weekend_surcharge, holiday_surcharge, vip_surcharge, sweetbox_surcharge)
         VALUES ($1, 'Executive Private Suite', 'PRIVATE_OFFICE', 16, 100000, 15000, 20000, 25000, 30000) RETURNING id`,
        [venueId]
      );

      const roomConfigs = [
        { id: r1.rows[0].id, rows: ["A", "B", "C", "D", "E", "F", "G", "H"], cols: 8 },
        { id: r2.rows[0].id, rows: ["A", "B", "C", "D"], cols: 8 },
        { id: r3.rows[0].id, rows: ["A", "B"], cols: 8 },
        { id: r4.rows[0].id, rows: ["A", "B"], cols: 8 },
      ];

      for (const rc of roomConfigs) {
        for (const r of rc.rows) {
          for (let num = 1; num <= rc.cols; num++) {
            const tier = r === "A" ? "VIP" : "STANDARD";
            await query(
              `INSERT INTO public.desks (room_id, row_label, desk_number, desk_tier, price_multiplier)
               VALUES ($1, $2, $3, $4, 1.00)
               ON CONFLICT DO NOTHING`,
              [rc.id, r, num, tier]
            );
          }
        }
      }
    }

    // Seed Spaces if empty
    const spaceCheck = await query("SELECT COUNT(*) FROM public.spaces");
    if (parseInt(spaceCheck.rows[0].count, 10) === 0) {
      const spaceData = [
        {
          title: "Open Hot Desk Pass",
          category: "Coworking Desk, Fleksibel",
          duration: 180,
          capacityLabel: "1 Orang",
          availableDate: "2026-12-01",
          status: "AVAILABLE",
          imageSrc: "/poster-hunger-games.jpg",
          tourUrl: "xRj_aW03kKk",
          badgeFormat: "Open Desk",
          basePrice: 35000,
          bookingMode: "PER_DESK",
          amenities: JSON.stringify(["Wi-Fi 1 Gbps", "Stopkontak Meja", "Free Coffee & Tea", "Akses Lounge"]),
          description: "Meja kerja ergonomis di area terbuka yang terang dengan koneksi internet fiber berkecepatan tinggi dan akses gratis ke coffee bar.",
          roomIdx: 0,
        },
        {
          title: "Focus Quiet Pod",
          category: "Deep Work, Solo Pod",
          duration: 180,
          capacityLabel: "1 Orang",
          availableDate: "2026-12-01",
          status: "AVAILABLE",
          imageSrc: "/poster-hamka.jpg",
          tourUrl: "xRj_aW03kKk",
          badgeFormat: "Quiet Zone",
          basePrice: 55000,
          bookingMode: "HYBRID",
          amenities: JSON.stringify(["Peredam Suara", "Monitor 27\"", "Lampu Baca", "Wi-Fi 1 Gbps"]),
          description: "Pod kerja kedap suara khusus fokus mendalam, panggilan video penting, dan pekerjaan yang membutuhkan ketenangan maksimal.",
          roomIdx: 1,
        },
        {
          title: "Collaboration Meeting Room",
          category: "Meeting Room, Tim",
          duration: 120,
          capacityLabel: "6-16 Orang",
          availableDate: "2026-12-01",
          status: "AVAILABLE",
          imageSrc: "/poster-ramayana.jpg",
          tourUrl: "xRj_aW03kKk",
          badgeFormat: "Meeting Room",
          basePrice: 75000,
          bookingMode: "HYBRID",
          amenities: JSON.stringify(["Smart TV 65\"", "Whiteboard Kaca", "Video Conference Cam", "Free Air Mineral"]),
          description: "Ruang rapat modern berkapasitas hingga 16 orang. Dapat dipesan per kursi maupun langsung 1 ruangan penuh untuk tim Anda.",
          roomIdx: 2,
        },
        {
          title: "Executive Private Office",
          category: "Private Office, Tim Eksklusif",
          duration: 240,
          capacityLabel: "4-16 Orang",
          availableDate: "2026-12-01",
          status: "AVAILABLE",
          imageSrc: "/poster-people-pleaser.jpg",
          tourUrl: "xRj_aW03kKk",
          badgeFormat: "Private Suite",
          basePrice: 100000,
          bookingMode: "HYBRID",
          amenities: JSON.stringify(["Pintu Smart Lock", "Meja Eksekutif", "Printer Dedicated", "Pantry Pribadi"]),
          description: "Ruang kantor privat dengan kontrol akses smart lock, cocok untuk tim startup, sprint proyek, maupun sesi kerja eksekutif seharian.",
          roomIdx: 3,
        },
        {
          title: "Podcast & Creator Studio",
          category: "Creator Studio, Audio/Video",
          duration: 120,
          capacityLabel: "2-4 Orang",
          availableDate: "2026-12-20",
          status: "COMING_SOON",
          imageSrc: "/poster-sumpah-darah.jpg",
          tourUrl: "xRj_aW03kKk",
          badgeFormat: "Creator Studio",
          basePrice: 120000,
          bookingMode: "WHOLE_ROOM",
          amenities: JSON.stringify(["Mikrofon Broadcast", "Lighting Softbox", "Akustik Studio"]),
          description: "Studio rekaman podcast dan produksi konten lengkap dengan tata cahaya serta akustik profesional.",
          roomIdx: 2,
        },
        {
          title: "Townhall Event Space",
          category: "Event Space, Seminar",
          duration: 240,
          capacityLabel: "30-50 Orang",
          availableDate: "2026-12-28",
          status: "COMING_SOON",
          imageSrc: "/poster-13-bom.jpg",
          tourUrl: "xRj_aW03kKk",
          badgeFormat: "Event Hall",
          basePrice: 150000,
          bookingMode: "WHOLE_ROOM",
          amenities: JSON.stringify(["Proyektor 4K", "Sound System", "Panggung Modular"]),
          description: "Area acara serbaguna untuk workshop, peluncuran produk, maupun townhall komunitas.",
          roomIdx: 0,
        },
        {
          title: "Dedicated Team Bay",
          category: "Dedicated Desk, Tim",
          duration: 480,
          capacityLabel: "4-8 Orang",
          availableDate: "2026-12-22",
          status: "COMING_SOON",
          imageSrc: "/poster-desember-terakhir.jpg",
          tourUrl: "xRj_aW03kKk",
          badgeFormat: "Team Bay",
          basePrice: 65000,
          bookingMode: "HYBRID",
          amenities: JSON.stringify(["Loker Tim", "Wi-Fi Dedicated", "Monitor Dock"]),
          description: "Cluster meja tetap khusus tim proyek harian dengan loker penyimpanan aman.",
          roomIdx: 1,
        },
        {
          title: "Rooftop Lounge & Cafe Pass",
          category: "Casual Lounge, Networking",
          duration: 180,
          capacityLabel: "1-4 Orang",
          availableDate: "2026-12-26",
          status: "COMING_SOON",
          imageSrc: "/poster-pulang-kampung.jpg",
          tourUrl: "xRj_aW03kKk",
          badgeFormat: "Lounge Pass",
          basePrice: 45000,
          bookingMode: "PER_DESK",
          amenities: JSON.stringify(["Area Outdoor", "Voucher Kopi", "Wi-Fi 1 Gbps"]),
          description: "Area kerja santai di lantai rooftop dengan suasana kafe terbuka dan pemandangan kota.",
          roomIdx: 0,
        },
      ];

      const roomRes = await query("SELECT id FROM public.rooms ORDER BY id ASC");
      const roomsList = roomRes.rows.map((r) => r.id);

      const today = new Date();
      const dateStrs = [0, 1, 2].map((offset) => {
        const d = new Date(today);
        d.setDate(d.getDate() + offset);
        return d.toISOString().split("T")[0];
      });

      for (const sp of spaceData) {
        const inserted = await query(
          `INSERT INTO public.spaces (title, category, duration_minutes, capacity_label, available_date, status, image_src, tour_url, badge_format, description, base_price, amenities, booking_mode)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
           RETURNING id`,
          [
            sp.title,
            sp.category,
            sp.duration,
            sp.capacityLabel,
            sp.availableDate,
            sp.status,
            sp.imageSrc,
            sp.tourUrl,
            sp.badgeFormat,
            sp.description,
            sp.basePrice,
            sp.amenities,
            sp.bookingMode,
          ]
        );

        const spaceId = inserted.rows[0].id;
        const targetRoomId = roomsList[sp.roomIdx] || roomsList[0];

        if (sp.status === "AVAILABLE" && targetRoomId) {
          const slots = [
            { start: "09:00:00", end: "12:00:00" },
            { start: "13:00:00", end: "17:00:00" },
            { start: "18:00:00", end: "21:00:00" },
          ];
          for (const dStr of dateStrs) {
            for (const sl of slots) {
              await query(
                `INSERT INTO public.time_slots (space_id, room_id, slot_date, start_time, end_time, base_price, status)
                 VALUES ($1, $2, $3, $4, $5, $6, 'OPEN')
                 ON CONFLICT DO NOTHING`,
                [spaceId, targetRoomId, dStr, sl.start, sl.end, sp.basePrice]
              );
            }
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
          name: "Operasional & Jadwal Ruang",
          email: "petugas@cinepolos.id",
          phone: "08111999888",
          pin: "petugas123",
          role: "OFFICER",
        },
        {
          name: "Resepsionis POS & Check-In",
          email: "outlet@cinepolos.id",
          phone: "08111555666",
          pin: "outlet123",
          role: "KASIR",
        },
        {
          name: `Member ${BRAND_NAME}`,
          email: "user@cinepolos.id",
          phone: "081234567890",
          pin: "123456",
          role: "USER",
        },
      ];

      for (const acc of defaultAccounts) {
        await query(
          `INSERT INTO public.users (name, email, phone_number, password_hash, role)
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
