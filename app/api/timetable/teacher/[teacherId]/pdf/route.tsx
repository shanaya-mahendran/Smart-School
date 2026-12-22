import React from "react";
import { NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { prisma } from "@/lib/prisma";
import { getOptionalActor, getTeacherStaff } from "@/lib/authz";
import { TimetableDocument } from "@/components/pdf/TimetableDocument";
import type { TimetableSnapshot } from "@/lib/timetable/snapshot";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: { teacherId: string } }) {
  try {
    const actor = await getOptionalActor();
    if (!actor) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    if (actor.role === "TEACHER") {
      const staff = await getTeacherStaff(actor);
      if (!staff || staff.id !== params.teacherId) {
        return NextResponse.json({ error: "You can download only your own timetable." }, { status: 403 });
      }
    } else if (actor.role !== "ADMIN") {
      return NextResponse.json({ error: "You do not have permission." }, { status: 403 });
    }

    const version = await prisma.timetableVersion.findFirst({
      where: { status: "PUBLISHED" },
      orderBy: [{ publishedAt: "desc" }, { versionNumber: "desc" }],
    });
    if (!version || !version.snapshot) return NextResponse.json({ error: "No published timetable found." }, { status: 404 });
    const snapshot = version.snapshot as TimetableSnapshot;
    const teacher = snapshot.teachers.find((t) => t.id === params.teacherId);
    const filtered: TimetableSnapshot = {
      ...snapshot,
      lessons: snapshot.lessons.filter((l) => l.teacherId === params.teacherId),
    };
    const buffer = await renderToBuffer(
      <TimetableDocument snapshot={filtered} title="Teacher Timetable" subtitle={teacher?.name || "Teacher"} view="teacher" />
    );
    return new NextResponse(buffer as any, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="teacher-timetable-${version.term.replace(/[^a-z0-9]+/gi, "-")}-v${version.versionNumber}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: "Could not create PDF." }, { status: 500 });
  }
}
