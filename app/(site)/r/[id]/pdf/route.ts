import { buildReportPdfFor, checkReportLink, sentReportById } from "@/lib/clients/reportLink";
import { reportFileName } from "@/lib/studio/report";

/** The signed report as a PDF, for someone who wants a file. Same link rules. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(request.url);
  if (checkReportLink(id, url.searchParams.get("e") ?? undefined, url.searchParams.get("s") ?? undefined) !== "ok") {
    return new Response("This link is not valid.", { status: 403 });
  }
  const found = await sentReportById(id);
  if (!found) return new Response("Not found", { status: 404 });
  let pdf: Buffer;
  try {
    pdf = await buildReportPdfFor(found.lead, found.report);
  } catch (error) {
    console.error("[r/pdf]", error);
    return new Response("Could not create the PDF.", { status: 500 });
  }
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${reportFileName(found.lead.full_name || "assessment")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
    },
  });
}
