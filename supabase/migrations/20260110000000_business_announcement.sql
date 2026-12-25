-- Add business announcement banner fields to business_settings
ALTER TABLE public.business_settings
  ADD COLUMN IF NOT EXISTS announcement_text TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS announcement_enabled BOOLEAN NOT NULL DEFAULT false;
