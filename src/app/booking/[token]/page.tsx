import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getServerI18n } from "@/lib/i18n/server";
import { isManagementTokenExpired } from "@/lib/booking/security";
import { buildWhatsAppLink } from "@/lib/whatsapp/phone";
import {
  DEMO_BOOKINGS,
  DEMO_BUSINESS,
  DEMO_EMPLOYEES,
  DEMO_SERVICES,
} from "@/lib/demo-data";
import { BookingManagementClient } from "@/components/public/booking-management-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function ManageBookingPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const { locale } = await getServerI18n();

  const isSupabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
  );

  if (!isSupabaseConfigured) {
    if (token.startsWith("demo-")) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-background p-4 gap-4">
          <div className="w-full max-w-lg rounded-xl bg-amber-100 border border-amber-300 px-4 py-2 text-center text-xs font-bold text-amber-950">
            معاينة صفحة إدارة الموعد للعميل (بيانات تجريبية — واتساب: +201116939631)
          </div>
          <BookingManagementClient
            token={token}
            initialBooking={{
              ...DEMO_BOOKINGS[0],
              customer_confirmed_at: null,
              cancellation_reason: "",
            }}
            business={{
              name: DEMO_BUSINESS.name,
              slug: DEMO_BUSINESS.slug,
              city: DEMO_BUSINESS.city,
              address: DEMO_BUSINESS.address,
              phone: "+201116939631",
              logo_url: DEMO_BUSINESS.logo_url,
              owner_whatsapp_link: "https://wa.me/201116939631",
            }}
            serviceName={DEMO_SERVICES[0].name}
            employeeName={DEMO_EMPLOYEES[0].name}
            currency="EGP"
            cancellationDeadlineHours={12}
            rescheduleDeadlineHours={12}
            locale={locale}
            demoMode={true}
          />
        </div>
      );
    }
    notFound();
  }

  const admin = createAdminClient();

  const { data: booking } = await admin
    .from("bookings")
    .select("*")
    .eq("management_token", token)
    .single();

  if (!booking) {
    notFound();
  }

  if (isManagementTokenExpired(booking.management_token_expires_at)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md text-center">
          <CardHeader>
            <CardTitle>
              {locale === "ar"
                ? "انتهت صلاحية رابط إدارة الموعد"
                : "Booking Management Link Expired"}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {locale === "ar"
              ? "يرجى التواصل مع المنشأة مباشرة أو طلب رابط جديد."
              : "Please contact the business directly or request a new link."}
          </CardContent>
        </Card>
      </div>
    );
  }

  const [{ data: business }, { data: service }, { data: employee }, { data: settings }] =
    await Promise.all([
      admin
        .from("businesses")
        .select(
          "name, slug, city, address, phone, logo_url, owner_whatsapp_number, owner_whatsapp_link, whatsapp_number"
        )
        .eq("id", booking.business_id)
        .single(),
      admin.from("services").select("name").eq("id", booking.service_id).single(),
      admin.from("employees").select("name").eq("id", booking.employee_id).single(),
      admin
        .from("business_settings")
        .select("currency, cancellation_deadline_hours, reschedule_deadline_hours")
        .eq("business_id", booking.business_id)
        .single(),
    ]);

  const ownerWaLink =
    business?.owner_whatsapp_link ||
    (business?.owner_whatsapp_number
      ? buildWhatsAppLink(business.owner_whatsapp_number)
      : business?.whatsapp_number
        ? buildWhatsAppLink(business.whatsapp_number)
        : "");

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <BookingManagementClient
        token={token}
        initialBooking={booking}
        business={{
          name: business?.name ?? "",
          slug: business?.slug ?? "",
          city: business?.city ?? "",
          address: business?.address ?? "",
          phone: business?.phone ?? "",
          logo_url: business?.logo_url ?? null,
          owner_whatsapp_link: ownerWaLink,
        }}
        serviceName={service?.name ?? ""}
        employeeName={employee?.name ?? ""}
        currency={settings?.currency ?? "SAR"}
        cancellationDeadlineHours={settings?.cancellation_deadline_hours ?? 12}
        rescheduleDeadlineHours={settings?.reschedule_deadline_hours ?? 12}
        locale={locale}
      />
    </div>
  );
}
