-- MAWID Phase 4: Subscriber Business Profile, Service Images & Storage Buckets

-- 1. Extend businesses with profile & contact fields
ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS cover_url text,
  ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS google_maps_url text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS whatsapp_number text NOT NULL DEFAULT '';

-- 2. Extend services with image_url
ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS image_url text;

-- 3. Create dedicated Supabase Storage buckets
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('business-logos', 'business-logos', true),
  ('business-covers', 'business-covers', true),
  ('employee-photos', 'employee-photos', true),
  ('service-images', 'service-images', true)
ON CONFLICT (id) DO NOTHING;

-- 4. Strict tenant-scoped Storage RLS policies
-- Files must be stored under `<business_id>/<filename>` so foldername(name)[1] enforces tenant isolation.

DROP POLICY IF EXISTS "phase4_media_public_read" ON storage.objects;
CREATE POLICY "phase4_media_public_read" ON storage.objects
  FOR SELECT USING (
    bucket_id IN ('business-logos', 'business-covers', 'employee-photos', 'service-images')
  );

DROP POLICY IF EXISTS "phase4_media_tenant_insert" ON storage.objects;
CREATE POLICY "phase4_media_tenant_insert" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id IN ('business-logos', 'business-covers', 'employee-photos', 'service-images')
    AND auth.role() = 'authenticated'
    AND (
      public.is_super_admin()
      OR (
        (storage.foldername(name))[1] = public.current_user_business_id()::text
        AND public.is_business_active(public.current_user_business_id())
      )
    )
  );

DROP POLICY IF EXISTS "phase4_media_tenant_update" ON storage.objects;
CREATE POLICY "phase4_media_tenant_update" ON storage.objects
  FOR UPDATE USING (
    bucket_id IN ('business-logos', 'business-covers', 'employee-photos', 'service-images')
    AND auth.role() = 'authenticated'
    AND (
      public.is_super_admin()
      OR (
        (storage.foldername(name))[1] = public.current_user_business_id()::text
        AND public.is_business_active(public.current_user_business_id())
      )
    )
  );

DROP POLICY IF EXISTS "phase4_media_tenant_delete" ON storage.objects;
CREATE POLICY "phase4_media_tenant_delete" ON storage.objects
  FOR DELETE USING (
    bucket_id IN ('business-logos', 'business-covers', 'employee-photos', 'service-images')
    AND auth.role() = 'authenticated'
    AND (
      public.is_super_admin()
      OR (
        (storage.foldername(name))[1] = public.current_user_business_id()::text
        AND public.is_business_active(public.current_user_business_id())
      )
    )
  );
