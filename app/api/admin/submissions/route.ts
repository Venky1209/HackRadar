import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin";
import { getSubmissions } from "@/lib/data";

export async function GET(request: Request) {
  if (!isAdminRequest(request)) {
    return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
  }

  const submissions = await getSubmissions();
  return NextResponse.json({ submissions });
}
