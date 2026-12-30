import { validateApiKey } from "@/services/coingecko";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";

export async function GET() {
  if (!(await getServerSession(authOptions))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const validation = await validateApiKey();
    
    return NextResponse.json({
      success: true,
      ...validation,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("API key validation error:", error);
    return NextResponse.json(
      {
        success: false,
        valid: false,
        tier: "unknown",
        message: "Failed to validate API key",
      },
      { status: 500 }
    );
  }
}
