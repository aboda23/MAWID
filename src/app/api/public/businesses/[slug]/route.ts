import { NextResponse } from "next/server";
import { validatePublicBusinessAccess } from "@/lib/subscription/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const result = await validatePublicBusinessAccess(slug);

  if (!result.allowed) {
    const status = result.reason === "not_found" ? 404 : 403;
    return NextResponse.json(
      {
        error:
          result.reason === "not_found"
            ? "Business not found"
            : `Public booking is unavailable: subscription ${result.reason}`,
        reason: result.reason,
      },
      { status }
    );
  }

  return NextResponse.json({
    business: {
      id: result.business!.id,
      name: result.business!.name,
      slug: result.business!.slug,
      category: result.business!.category,
      city: result.business!.city,
      address: result.business!.address,
      logo_url: result.business!.logo_url,
    },
  });
}

export async function POST(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const result = await validatePublicBusinessAccess(slug);

  if (!result.allowed) {
    const status = result.reason === "not_found" ? 404 : 403;
    return NextResponse.json(
      {
        error:
          result.reason === "not_found"
            ? "Business not found"
            : `Booking rejected: subscription is ${result.reason}`,
        reason: result.reason,
      },
      { status }
    );
  }

  return NextResponse.json(
    { error: "Booking engine endpoint will be completed in Phase 5" },
    { status: 501 }
  );
}
