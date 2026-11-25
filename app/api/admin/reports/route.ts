import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin";
import { getReports } from "@/lib/data";

export async function GET(request: Request) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
  }

  const reports = await getReports();
  return NextResponse.json({ reports });
}