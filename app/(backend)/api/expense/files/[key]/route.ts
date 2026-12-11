import { readUpload } from "@/lib/expense/storage";
import { NextRequest, NextResponse } from "next/server";

export async function GET(_: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const file = await readUpload(key);
  if (!file) return NextResponse.json({ success: false, message: "File tidak ditemukan" }, { status: 404 });
  return new NextResponse(new Uint8Array(file.buffer), {
    headers: {
      "Content-Type": file.mimeType,
      "Cache-Control": "private, max-age=3600",
      "Content-Disposition": `inline; filename="${key}"`,
    },
  });
}
