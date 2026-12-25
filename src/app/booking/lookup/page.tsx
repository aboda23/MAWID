import { getServerI18n } from "@/lib/i18n/server";
import { BookingLookupClient } from "@/components/public/booking-lookup-client";

export default async function BookingLookupPage() {
  const { locale } = await getServerI18n();

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <BookingLookupClient locale={locale} />
    </div>
  );
}
