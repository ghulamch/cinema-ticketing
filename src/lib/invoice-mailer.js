import nodemailer from "nodemailer";
import QRCode from "qrcode";
import { query } from "@/lib/db";
import { BRAND, BRAND_EMAIL_DOMAIN, ACCENT_COLOR, PRIMARY_TEAL } from "@/lib/brand";

const CATEGORY_LABELS = {
  INDIVIDUAL_DESK: "Individual Desk",
  GROUP_DESK: "Group Desk",
  STUDY_ROOM: "Study Room",
  COLLABORATE_ROOM: "Collaborate Room",
};

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatRupiah(num) {
  return "Rp" + Number(num || 0).toLocaleString("id-ID");
}

export async function sendBookingInvoiceEmail(bookingCode) {
  try {
    if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
      return { skipped: true, reason: "SMTP not configured" };
    }

    const res = await query(
      `SELECT
         b.id,
         b.booking_code,
         b.total_amount,
         b.status,
         b.duration_hours,
         TO_CHAR(COALESCE(b.booking_date, ts.slot_date), 'YYYY-MM-DD') AS booking_date,
         COALESCE(TO_CHAR(b.start_time, 'HH24:MI'), TO_CHAR(ts.start_time, 'HH24:MI')) AS start_time,
         COALESCE(TO_CHAR(b.end_time, 'HH24:MI'), TO_CHAR(ts.end_time, 'HH24:MI')) AS end_time,
         u.name AS user_name,
         u.email AS user_email,
         COALESCE(rm.name, fl.name, 'Lantai 1') AS floor_name,
         COALESCE(v.name, 'TitikFokus Hub') AS venue_name,
         p.payment_method,
         COALESCE(p.channel_fee, 0)::int AS channel_fee,
         COALESCE(
           JSON_AGG(
             JSON_BUILD_OBJECT(
               'code', COALESCE(dk.desk_number, dk.row_label || dk.seat_number::text),
               'category', COALESCE(dk.space_category, 'INDIVIDUAL_DESK'),
               'price', bd.final_price
             )
             ORDER BY dk.row_label, dk.seat_number
           ) FILTER (WHERE bd.id IS NOT NULL),
           '[]'::json
         ) AS desks
       FROM public.bookings b
       LEFT JOIN public.users u ON u.id = b.user_id
       LEFT JOIN public.time_slots ts ON ts.id = b.slot_id
       LEFT JOIN public.rooms rm ON rm.id = ts.room_id
       LEFT JOIN public.rooms fl ON fl.id = b.floor_id
       LEFT JOIN public.venues v ON v.id = COALESCE(rm.venue_id, fl.venue_id)
       LEFT JOIN public.payments p ON p.booking_id = b.id
       LEFT JOIN public.booking_desks bd ON bd.booking_id = b.id
       LEFT JOIN public.desks dk ON dk.id = bd.desk_id
       WHERE UPPER(b.booking_code) = UPPER($1)
       GROUP BY b.id, ts.slot_date, ts.start_time, ts.end_time, u.name, u.email, rm.name, fl.name, v.name, p.payment_method, p.channel_fee
       LIMIT 1`,
      [String(bookingCode || "").trim()]
    );

    if (res.rows.length === 0) return { skipped: true, reason: "Booking not found" };
    const row = res.rows[0];
    if (!row.user_email) return { skipped: true, reason: "User email missing" };

    const desks = Array.isArray(row.desks) ? row.desks : [];
    const deskCodes = desks.map((d) => d.code).filter(Boolean).join(", ") || "-";
    const qrPayload = JSON.stringify({
      code: row.booking_code,
      seats: desks.map((d) => d.code),
      date: row.booking_date,
      time: `${row.start_time}-${row.end_time}`,
      floor: row.floor_name,
    });
    const qrPngBuffer = await QRCode.toBuffer(qrPayload, {
      width: 280,
      margin: 2,
      color: { dark: "#141414", light: "#FFFFFF" },
    });

    const brandName = BRAND.brandName || "TitikFokus";
    const subject = `Invoice & QR Booking ${brandName} — ${row.booking_code} (Kursi ${deskCodes})`;

    const desksRowsHtml = desks
      .map(
        (d) => `
          <tr>
            <td style="padding:8px 0;border-bottom:1px solid #e7e5e4;font-weight:700;color:#141414;">${escapeHtml(d.code)}</td>
            <td style="padding:8px 0;border-bottom:1px solid #e7e5e4;color:#57534e;">${escapeHtml(CATEGORY_LABELS[d.category] || d.category)}</td>
            <td style="padding:8px 0;border-bottom:1px solid #e7e5e4;text-align:right;font-weight:600;color:#141414;">${escapeHtml(formatRupiah(d.price))}</td>
          </tr>`
      )
      .join("");

    const html = `<!DOCTYPE html>
<html lang="id">
<head><meta charset="utf-8" /><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:24px 16px;background-color:#FDF8F3;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#141414;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e7e5e4;border-radius:16px;overflow:hidden;">
    <tr>
      <td style="padding:24px 28px;background-color:${PRIMARY_TEAL};color:#ffffff;">
        <div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;opacity:0.85;">Invoice & Booking Pass</div>
        <div style="font-size:22px;font-weight:800;margin-top:4px;">${escapeHtml(brandName)}</div>
        <div style="font-size:13px;opacity:0.9;margin-top:4px;">Kode Booking: <strong>${escapeHtml(row.booking_code)}</strong></div>
      </td>
    </tr>
    <tr>
      <td style="padding:24px 28px;">
        <p style="margin:0 0 14px;font-size:14px;">Halo <strong>${escapeHtml(row.user_name || "Member")}</strong>, pembayaran Anda telah dikonfirmasi. Berikut detail invoice dan QR check-in Anda:</p>

        <table width="100%" cellspacing="0" cellpadding="0" style="background:#FDF8F3;border:1px solid #e7e5e4;border-radius:12px;padding:14px 16px;margin-bottom:18px;font-size:13px;">
          <tr><td style="padding:4px 0;color:#57534e;">Lokasi</td><td style="padding:4px 0;text-align:right;font-weight:700;">${escapeHtml(row.venue_name)} (${escapeHtml(row.floor_name)})</td></tr>
          <tr><td style="padding:4px 0;color:#57534e;">Tanggal</td><td style="padding:4px 0;text-align:right;font-weight:700;">${escapeHtml(row.booking_date)}</td></tr>
          <tr><td style="padding:4px 0;color:#57534e;">Jam</td><td style="padding:4px 0;text-align:right;font-weight:700;">${escapeHtml(row.start_time)} - ${escapeHtml(row.end_time)} WIB (${Number(row.duration_hours || 1)} jam)</td></tr>
          <tr><td style="padding:4px 0;color:#57534e;">Nomor Kursi / Meja</td><td style="padding:4px 0;text-align:right;font-weight:800;color:${ACCENT_COLOR};">${escapeHtml(deskCodes)}</td></tr>
        </table>

        <table width="100%" cellspacing="0" cellpadding="0" style="font-size:13px;margin-bottom:16px;">
          <thead>
            <tr>
              <th align="left" style="padding-bottom:6px;border-bottom:2px solid #e7e5e4;color:#78716c;font-size:11px;text-transform:uppercase;">Kursi</th>
              <th align="left" style="padding-bottom:6px;border-bottom:2px solid #e7e5e4;color:#78716c;font-size:11px;text-transform:uppercase;">Kategori</th>
              <th align="right" style="padding-bottom:6px;border-bottom:2px solid #e7e5e4;color:#78716c;font-size:11px;text-transform:uppercase;">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            ${desksRowsHtml}
            ${Number(row.channel_fee || 0) > 0 ? `<tr><td colspan="2" style="padding:8px 0;color:#57534e;">Biaya Layanan</td><td style="padding:8px 0;text-align:right;font-weight:600;">${escapeHtml(formatRupiah(row.channel_fee))}</td></tr>` : ""}
            <tr>
              <td colspan="2" style="padding:12px 0 0;font-weight:800;font-size:15px;">Total Dibayar</td>
              <td style="padding:12px 0 0;text-align:right;font-weight:800;font-size:16px;color:#D94E32;">${escapeHtml(formatRupiah(row.total_amount))}</td>
            </tr>
          </tbody>
        </table>

        <div style="text-align:center;padding:18px;background:#fafaf9;border:1px dashed #d6d3d1;border-radius:12px;">
          <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;color:#57534e;margin-bottom:10px;">QR Code Check-In • Kursi ${escapeHtml(deskCodes)}</div>
          <img src="cid:booking-qr" alt="QR Booking ${escapeHtml(row.booking_code)}" width="180" height="180" style="display:block;margin:0 auto;border-radius:8px;" />
          <div style="margin-top:8px;font-size:12px;color:#78716c;">Tunjukkan QR ini kepada petugas saat tiba di ${escapeHtml(row.floor_name)}.</div>
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:14px 28px;background:#fafaf9;border-top:1px solid #e7e5e4;font-size:11px;color:#78716c;text-align:center;">
        ${escapeHtml(BRAND.footerCopyright || "© 2026 TitikFokus")} • ${escapeHtml(BRAND.footerEmail || "cs@titikfokus.id")}
      </td>
    </tr>
  </table>
</body>
</html>`;

    const port = Number(process.env.SMTP_PORT || 587);
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: process.env.SMTP_SECURE === "true" || port === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    const smtpUser = String(process.env.SMTP_USER || "").trim();
    const isGmailSmtp = String(process.env.SMTP_HOST || "").toLowerCase().includes("gmail");
    const configuredFrom = String(process.env.SMTP_FROM || "").trim();
    const senderDomain = smtpUser.includes("@") ? smtpUser.split("@")[1] : BRAND_EMAIL_DOMAIN;

    await transporter.sendMail({
      from: isGmailSmtp || !configuredFrom ? { name: brandName, address: smtpUser } : configuredFrom,
      to: row.user_email,
      subject,
      text: `Invoice ${brandName}\nKode Booking: ${row.booking_code}\nLokasi: ${row.venue_name} (${row.floor_name})\nTanggal: ${row.booking_date}\nJam: ${row.start_time} - ${row.end_time} WIB\nKursi/Meja: ${deskCodes}\nTotal: ${formatRupiah(row.total_amount)}`,
      html,
      attachments: [
        {
          filename: `qr-${row.booking_code}.png`,
          content: qrPngBuffer,
          cid: "booking-qr",
        },
      ],
      messageId: `<inv-${row.booking_code}-${Date.now()}@${senderDomain}>`,
    });

    return { delivered: true, to: row.user_email };
  } catch (err) {
    console.warn("sendBookingInvoiceEmail warning:", err.message);
    return { delivered: false, error: err.message };
  }
}
