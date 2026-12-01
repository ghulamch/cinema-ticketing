-- =====================================================================
-- CINÉPOLOS MULTI-TENANT CINEMA TICKETING SYSTEM
-- Database Schema for DrawDB (PostgreSQL Dialect)
-- =====================================================================

-- 1. Table: cinemas (Branches / Lokasi Bioskop)
CREATE TABLE cinemas (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    city VARCHAR(100) NOT NULL,
    address TEXT NOT NULL
);

-- 2. Table: users (Pelanggan, Petugas Outlet, Petugas Bioskop, Admin)
CREATE TABLE users (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    phone_number VARCHAR(50) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) DEFAULT 'CUSTOMER', -- 'ADMIN', 'PETUGAS_BIOSKOP', 'PETUGAS_OUTLET', 'CUSTOMER'
    cinema_id INTEGER,                   -- Scoped branch for cinema & outlet staff (NULL for superadmin/customer)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_users_cinema_id FOREIGN KEY (cinema_id) REFERENCES cinemas(id) ON DELETE SET NULL
);

-- 3. Table: studios (Auditorium / Studio per Bioskop)
CREATE TABLE studios (
    id SERIAL PRIMARY KEY,
    cinema_id INTEGER NOT NULL,
    name VARCHAR(100) NOT NULL,          -- e.g. 'Studio 1 Polos', 'Macro POLOS Studio', 'VIPolos Studio'
    studio_type VARCHAR(50) DEFAULT 'REGULAR', -- 'REGULAR', 'MACRO_POLOS', 'VIPOLOS'
    total_capacity INTEGER NOT NULL,
    CONSTRAINT fk_studios_cinema_id FOREIGN KEY (cinema_id) REFERENCES cinemas(id) ON DELETE CASCADE
);

-- 4. Table: seats (Denah Kursi Fisik per Studio)
CREATE TABLE seats (
    id SERIAL PRIMARY KEY,
    studio_id INTEGER NOT NULL,
    row_label VARCHAR(2) NOT NULL,       -- 'A', 'B', 'C', dll.
    seat_number INTEGER NOT NULL,        -- 1, 2, 3, dll.
    seat_tier VARCHAR(50) DEFAULT 'STANDARD', -- 'STANDARD', 'VIP', 'SWEETBOX'
    price_multiplier DECIMAL(4, 2) DEFAULT 1.00,
    CONSTRAINT fk_seats_studio_id FOREIGN KEY (studio_id) REFERENCES studios(id) ON DELETE CASCADE,
    CONSTRAINT uq_physical_seat UNIQUE (studio_id, row_label, seat_number)
);

-- 5. Table: movies (Katalog Film)
CREATE TABLE movies (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    genre VARCHAR(255) NOT NULL,
    duration_minutes INTEGER NOT NULL,
    age_rating VARCHAR(50) NOT NULL,     -- 'SU', '13+', 'D17+', '21+'
    release_date DATE NOT NULL,
    status VARCHAR(50) DEFAULT 'NOW_SHOWING', -- 'NOW_SHOWING', 'ADVANCE_TICKET', 'ARCHIVED'
    poster_src VARCHAR(255),
    trailer_id VARCHAR(50),
    badge_format VARCHAR(100),           -- 'Cinépolos Regular', 'Macro POLOS', 'VIPolos'
    synopsis TEXT
);

-- 6. Table: schedules (Jadwal Tayang Film per Studio)
CREATE TABLE schedules (
    id BIGSERIAL PRIMARY KEY,
    movie_id INTEGER NOT NULL,
    studio_id INTEGER NOT NULL,
    show_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    base_price DECIMAL(10, 2) NOT NULL,
    status VARCHAR(50) DEFAULT 'OPEN',   -- 'OPEN', 'FULL', 'CANCELLED', 'CLOSED'
    CONSTRAINT fk_schedules_movie_id FOREIGN KEY (movie_id) REFERENCES movies(id) ON DELETE RESTRICT,
    CONSTRAINT fk_schedules_studio_id FOREIGN KEY (studio_id) REFERENCES studios(id) ON DELETE RESTRICT,
    CONSTRAINT uq_studio_timeslot UNIQUE (studio_id, show_date, start_time)
);

-- 7. Table: bookings (Pesanan Tiket)
CREATE TABLE bookings (
    id BIGSERIAL PRIMARY KEY,
    booking_code VARCHAR(50) NOT NULL UNIQUE, -- e.g. 'CP-829104'
    user_id BIGINT NOT NULL,
    schedule_id BIGINT NOT NULL,
    total_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    status VARCHAR(50) DEFAULT 'PENDING',     -- 'PENDING', 'PAID', 'EXPIRED', 'CANCELLED'
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_bookings_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
    CONSTRAINT fk_bookings_schedule_id FOREIGN KEY (schedule_id) REFERENCES schedules(id) ON DELETE RESTRICT
);

-- 8. Table: booking_seats (Detail Kursi Dipesan & Tiket QR Turnstile)
CREATE TABLE booking_seats (
    id BIGSERIAL PRIMARY KEY,
    booking_id BIGINT NOT NULL,
    schedule_id BIGINT NOT NULL,
    seat_id INTEGER NOT NULL,
    final_price DECIMAL(10, 2) NOT NULL,
    seat_status VARCHAR(50) DEFAULT 'LOCKED', -- 'LOCKED', 'BOOKED', 'CHECKED_IN', 'RELEASED'
    qr_token VARCHAR(255) NOT NULL UNIQUE,    -- Secure turnstile QR hash / token
    checked_in_at TIMESTAMP WITH TIME ZONE,   -- Timestamp saat tiket di-scan di gate
    CONSTRAINT fk_booking_seats_booking_id FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE,
    CONSTRAINT fk_booking_seats_schedule_id FOREIGN KEY (schedule_id) REFERENCES schedules(id) ON DELETE RESTRICT,
    CONSTRAINT fk_booking_seats_seat_id FOREIGN KEY (seat_id) REFERENCES seats(id) ON DELETE RESTRICT,
    CONSTRAINT uq_schedule_seat UNIQUE (schedule_id, seat_id)
);

-- 9. Table: payments (Transaksi Pembayaran Tiket)
CREATE TABLE payments (
    id BIGSERIAL PRIMARY KEY,
    booking_id BIGINT NOT NULL,
    payer_name VARCHAR(255) NOT NULL,
    payment_method VARCHAR(50) NOT NULL,      -- 'QRIS', 'VIRTUAL_ACCOUNT', 'CREDIT_CARD', 'C_WALLET'
    amount_paid DECIMAL(12, 2) NOT NULL,
    payment_status VARCHAR(50) DEFAULT 'UNPAID', -- 'UNPAID', 'SETTLED', 'FAILED', 'EXPIRED'
    paid_at TIMESTAMP WITH TIME ZONE,
    CONSTRAINT fk_payments_booking_id FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
);

-- 10. Table: audit_logs (Riwayat Audit Reschedule & Aktivitas Sistem)
CREATE TABLE audit_logs (
    id BIGSERIAL PRIMARY KEY,
    table_name VARCHAR(100) NOT NULL,
    record_id BIGINT NOT NULL,
    action_type VARCHAR(50) NOT NULL,         -- 'INSERT', 'UPDATE', 'DELETE', 'RESCHEDULE'
    old_values JSONB NOT NULL,
    new_values JSONB NOT NULL,
    changed_by VARCHAR(100) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
