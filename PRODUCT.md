# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Moviegoers (Primary):** Individuals, couples, families, and friend groups looking for entertainment. Their primary job is discovering movies currently showing or coming soon, selecting convenient showtimes and theater locations, choosing seats with spatial confidence on an interactive auditorium map, and completing ticket purchases to receive digital tickets with QR codes.
- **Cinema Operations / Managers (Secondary):** Cinema staff who manage movie schedules across auditoriums, configure seating layouts and tiers, monitor occupancy rates, and maintain ticket pricing.

## Product Purpose

A modern multiplex cinema ticketing and theater management web application. It eliminates friction from the movie discovery and booking experience with fast schedule browsing, intuitive visual seat selection, and clear digital ticketing, while giving cinema staff straightforward tools to manage screenings and auditoriums.

## Positioning

A dedicated multiplex ticketing platform tailored for multi-hall cinema experiences. Unlike generic ticketing tools, it centers on spatial cinema fidelity—auditorium layout geometry, tier-based viewing experiences (Regular, IMAX, VIP/Premiere, 3D), and real-time seat reservation locks backed by PostgreSQL.

## Operating Context

- **Consumer Environment:** Web browsers on mobile smartphones (browsing on the go or outside the cinema hall) and desktop displays (home or office planning).
- **Physical Integration:** Digital ticket presentation on mobile screens scanned at auditorium entrance turnstiles or by ushers.
- **Backend & Data:** PostgreSQL database (hosted via Supabase) handling transactional seat reservations, scheduling, and theater layout data.

## Capabilities and Constraints

- **Confirmed Capabilities:**
  - Movie catalog display with metadata (synopsis, genre, duration, age rating, poster, trailer).
  - Showtime scheduling across multiple auditoriums/halls.
  - Multi-tier hall configurations (Regular, IMAX, VIP/Premiere, 3D).
  - Interactive auditorium seating map with real-time availability and visual tier indicators.
  - Ticket checkout flow and digital ticket generation with QR code.
  - Admin management dashboard for managing movies, schedules, hall layouts, and pricing.
- **Technical Stack:** Next.js 16 (App Router), React 19, Tailwind CSS v4, PostgreSQL (`pg` client connecting to Supabase).
- **Open / Undecided Decisions:**
  - Payment gateway provider (e.g. Midtrans, Stripe, or simulated checkout).
  - Concession/F&B add-on ordering during ticket checkout.
  - User accounts & loyalty points vs. guest checkout.

## Product Principles

1. **Spatial Clarity First:** The seat selection map is the emotional heart of cinema ticketing; it must be intuitive, legible across screen sizes, and clearly communicate screen orientation and seat comfort tiers.
2. **Zero-Friction Path to Showtime:** Keep the path from choosing a movie to holding a ticket minimal—no unnecessary account hurdles or multi-step distractions during checkout.
3. **Operational Accuracy:** Screenings, pricing rules, and seat states must be strictly consistent and prevent race conditions or double-bookings.
4. **Responsive Dignity:** Provide an equally polished, fast-loading experience on a low-latency mobile device outside the theater as on a large desktop monitor.
