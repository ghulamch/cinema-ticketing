import { NextResponse } from "next/server";
import { getPricingSettings } from "@/lib/pricing-db";

export async function GET() {
  try {
    const settings = await getPricingSettings();
    return NextResponse.json({ success: true, ...settings });
  } catch (error) {
    console.error("GET /api/pricing error:", error);
    return NextResponse.json(
      { success: false, serviceFeePerTicket: 4000, holidayDates: [], weekendDays: [0, 6] },
      { status: 500 }
    );
  }
}
