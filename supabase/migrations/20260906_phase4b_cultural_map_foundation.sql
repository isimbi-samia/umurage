-- ============================================================================
-- UMURAGE HUB — PHASE 4B.1 FINAL PRE-APPLICATION SECURITY CORRECTION
-- File: supabase/migrations/20260906_phase4b_cultural_map_foundation.sql
-- Description: Hardened foundation schema for Cultural Map:
--              1. public.cultural_places (Base table - strict owner/admin access)
--              2. public.cultural_place_sources (Provenance table - parent pending write lock)
--              3. public.public_cultural_places (Public view - safe columns only)
--              4. public.public_cultural_place_sources (Public source view - safe columns only)
-- Target Supabase Project: vsewamjoaojkgwjdzjvu
-- Status: LOCAL PROPOSAL ONLY — NOT APPLIED TO LIVE DATABASE
-- NO SEED DATA INCLUDED (Production tables start empty for truthful user verification)
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. CULTURAL PLACES BASE TABLE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cultural_places (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    kinyarwanda_name TEXT,
    alternative_names TEXT[] DEFAULT '{}'::text[],
    category TEXT NOT NULL CHECK (
        category IN (
            'museum', 
            'heritage_site', 
            'historical_site', 
            'cultural_institution', 
            'cultural_landscape', 
            'other'
        )
    ),
    description TEXT,
    historical_context TEXT,
    
    -- Global valid geographic coordinates
    latitude DOUBLE PRECISION NOT NULL CHECK (latitude >= -90.0 AND latitude <= 90.0),
    longitude DOUBLE PRECISION NOT NULL CHECK (longitude >= -180.0 AND longitude <= 180.0),
    
    -- Administrative Geography
    province TEXT CHECK (province IN ('Southern', 'Northern', 'Eastern', 'Western', 'Kigali')),
    district TEXT,
    sector TEXT,
    cell TEXT,
    
    -- Media
    image_url TEXT,
    
    -- Verification & Moderation Metadata
    verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')),
    is_published BOOLEAN NOT NULL DEFAULT false,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL DEFAULT auth.uid(),
    verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    verified_at TIMESTAMPTZ,
    review_notes TEXT,
    
    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    -- Enforce state integrity combinations
    CONSTRAINT check_publish_requires_verified CHECK (
        is_published = false OR verification_status = 'verified'
    ),
    CONSTRAINT check_pending_state_integrity CHECK (
        verification_status <> 'pending' OR (verified_by IS NULL AND verified_at IS NULL AND is_published = false)
    ),
    CONSTRAINT check_rejected_state_integrity CHECK (
        verification_status <> 'rejected' OR (is_published = false)
    ),
    CONSTRAINT check_verified_state_integrity CHECK (
        verification_status <> 'verified' OR (verified_by IS NOT NULL AND verified_at IS NOT NULL)
    )
);

-- Indexing for search, coordinate lookups, district filtering, and status filtering
CREATE INDEX IF NOT EXISTS idx_cultural_places_status_pub ON public.cultural_places (verification_status, is_published);
CREATE INDEX IF NOT EXISTS idx_cultural_places_district ON public.cultural_places (district);
CREATE INDEX IF NOT EXISTS idx_cultural_places_province ON public.cultural_places (province);
CREATE INDEX IF NOT EXISTS idx_cultural_places_category ON public.cultural_places (category);
CREATE INDEX IF NOT EXISTS idx_cultural_places_creator ON public.cultural_places (created_by);

-- ----------------------------------------------------------------------------
-- 2. CULTURAL PLACE SOURCES (PROVENANCE ARCHITECTURE)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cultural_place_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    place_id UUID NOT NULL REFERENCES public.cultural_places(id) ON DELETE CASCADE,
    source_title TEXT NOT NULL,
    source_organization TEXT,
    source_url TEXT,
    source_type TEXT CHECK (
        source_type IN (
            'institutional_archive', 
            'academic_publication', 
            'government_document', 
            'oral_history_record', 
            'other'
        )
    ),
    notes TEXT,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL DEFAULT auth.uid(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cultural_place_sources_place ON public.cultural_place_sources (place_id);

-- ----------------------------------------------------------------------------
-- 3. UPDATED_AT TRIGGER ON CULTURAL PLACES
-- ----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_cultural_places_updated_at ON public.cultural_places;
CREATE TRIGGER trg_cultural_places_updated_at
    BEFORE UPDATE ON public.cultural_places
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. SUBMISSION IMMUTABILITY & TAMPERING PROTECTION TRIGGER
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_cultural_place_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    -- Protect created_by ownership immutability for all users
    IF NEW.created_by IS DISTINCT FROM OLD.created_by THEN
        RAISE EXCEPTION 'created_by ownership field cannot be changed after creation.';
    END IF;

    -- Non-admin security enforcement
    IF NOT public.is_admin_user(auth.uid()) THEN
        -- Prevent non-admins from altering verification or moderation metadata
        IF NEW.verification_status IS DISTINCT FROM OLD.verification_status OR
           NEW.is_published IS DISTINCT FROM OLD.is_published OR
           NEW.verified_by IS DISTINCT FROM OLD.verified_by OR
           NEW.verified_at IS DISTINCT FROM OLD.verified_at OR
           NEW.review_notes IS DISTINCT FROM OLD.review_notes THEN
            RAISE EXCEPTION 'Only administrators can modify verification or publication status.';
        END IF;

        -- Prevent non-admins from editing an ALREADY verified or rejected place
        IF OLD.verification_status IN ('verified', 'rejected') THEN
            RAISE EXCEPTION 'Verified or rejected cultural places are immutable for non-admin users.';
        END IF;

        -- Non-admins can only edit their own pending submission
        IF OLD.created_by IS DISTINCT FROM auth.uid() THEN
            RAISE EXCEPTION 'You cannot modify another user''s submission.';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

-- Revoke direct execution from non-privileged roles
REVOKE ALL ON FUNCTION public.protect_cultural_place_fields() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_protect_cultural_place_fields ON public.cultural_places;
CREATE TRIGGER trg_protect_cultural_place_fields
    BEFORE UPDATE ON public.cultural_places
    FOR EACH ROW
    EXECUTE FUNCTION public.protect_cultural_place_fields();

-- ----------------------------------------------------------------------------
-- 5. SOURCE IMMUTABILITY TRIGGER
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_cultural_place_source_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    -- Protect created_by and place_id immutability
    IF NEW.created_by IS DISTINCT FROM OLD.created_by THEN
        RAISE EXCEPTION 'source created_by cannot be altered.';
    END IF;

    IF NEW.place_id IS DISTINCT FROM OLD.place_id THEN
        RAISE EXCEPTION 'source place_id reference cannot be changed.';
    END IF;

    -- Non-admins cannot alter sources of verified/published places
    IF NOT public.is_admin_user(auth.uid()) THEN
        IF EXISTS (
            SELECT 1 FROM public.cultural_places cp
            WHERE cp.id = OLD.place_id AND cp.verification_status IN ('verified', 'rejected')
        ) THEN
            RAISE EXCEPTION 'Sources belonging to verified or rejected places cannot be modified by standard users.';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_cultural_place_source_fields() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_protect_cultural_place_source_fields ON public.cultural_place_sources;
CREATE TRIGGER trg_protect_cultural_place_source_fields
    BEFORE UPDATE ON public.cultural_place_sources
    FOR EACH ROW
    EXECUTE FUNCTION public.protect_cultural_place_source_fields();

-- ----------------------------------------------------------------------------
-- 6. MANDATORY PROVENANCE & ADMIN VERIFICATION METADATA TRIGGER
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_place_sources_before_verification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_source_count INT;
BEGIN
    -- Admin verification transition logic
    IF NEW.verification_status = 'verified' AND OLD.verification_status <> 'verified' THEN
        -- Assert at least 1 source exists
        SELECT COUNT(*) INTO v_source_count
        FROM public.cultural_place_sources
        WHERE place_id = NEW.id;

        IF v_source_count < 1 THEN
            RAISE EXCEPTION 'A cultural place cannot be verified without at least one provenance source citation.';
        END IF;

        -- Automatically assign database-controlled verification metadata
        NEW.verified_by := auth.uid();
        NEW.verified_at := now();
    END IF;

    -- Reset verification metadata if moved away from verified status
    IF OLD.verification_status = 'verified' AND NEW.verification_status <> 'verified' THEN
        NEW.verified_by := NULL;
        NEW.verified_at := NULL;
        NEW.is_published := false;
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.check_place_sources_before_verification() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_check_place_sources_before_verification ON public.cultural_places;
CREATE TRIGGER trg_check_place_sources_before_verification
    BEFORE UPDATE ON public.cultural_places
    FOR EACH ROW
    EXECUTE FUNCTION public.check_place_sources_before_verification();

-- ----------------------------------------------------------------------------
-- 7. PUBLIC SAFE READ VIEWS (COLUMN PRIVACY ENFORCEMENT)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.public_cultural_places
WITH (security_invoker = true)
AS
SELECT 
    id,
    name,
    kinyarwanda_name,
    alternative_names,
    category,
    description,
    historical_context,
    latitude,
    longitude,
    province,
    district,
    sector,
    cell,
    image_url,
    created_at,
    updated_at
FROM public.cultural_places
WHERE verification_status = 'verified' AND is_published = true;

CREATE OR REPLACE VIEW public.public_cultural_place_sources
WITH (security_invoker = true)
AS
SELECT 
    s.id,
    s.place_id,
    s.source_title,
    s.source_organization,
    s.source_url,
    s.source_type
FROM public.cultural_place_sources s
JOIN public.cultural_places cp ON cp.id = s.place_id
WHERE cp.verification_status = 'verified' AND cp.is_published = true;

-- ----------------------------------------------------------------------------
-- 8. ROW LEVEL SECURITY (RLS) POLICIES
-- ----------------------------------------------------------------------------
ALTER TABLE public.cultural_places ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cultural_place_sources ENABLE ROW LEVEL SECURITY;

-- cultural_places RLS Policies
DROP POLICY IF EXISTS cultural_places_select_authorized ON public.cultural_places;
CREATE POLICY cultural_places_select_authorized ON public.cultural_places
    FOR SELECT TO authenticated
    USING (
        auth.uid() = created_by OR
        public.is_admin_user(auth.uid())
    );

DROP POLICY IF EXISTS cultural_places_insert_authenticated ON public.cultural_places;
CREATE POLICY cultural_places_insert_authenticated ON public.cultural_places
    FOR INSERT TO authenticated
    WITH CHECK (
        auth.uid() = created_by AND
        verification_status = 'pending' AND
        is_published = false AND
        verified_by IS NULL AND
        verified_at IS NULL AND
        review_notes IS NULL
    );

DROP POLICY IF EXISTS cultural_places_update_owner_or_admin ON public.cultural_places;
CREATE POLICY cultural_places_update_owner_or_admin ON public.cultural_places
    FOR UPDATE TO authenticated
    USING (
        (auth.uid() = created_by AND verification_status = 'pending') OR
        public.is_admin_user(auth.uid())
    )
    WITH CHECK (
        (auth.uid() = created_by AND verification_status = 'pending') OR
        public.is_admin_user(auth.uid())
    );

DROP POLICY IF EXISTS cultural_places_delete_owner_or_admin ON public.cultural_places;
CREATE POLICY cultural_places_delete_owner_or_admin ON public.cultural_places
    FOR DELETE TO authenticated
    USING (
        (auth.uid() = created_by AND verification_status IN ('pending', 'rejected')) OR
        public.is_admin_user(auth.uid())
    );

-- cultural_place_sources RLS Policies
DROP POLICY IF EXISTS place_sources_select_authorized ON public.cultural_place_sources;
CREATE POLICY place_sources_select_authorized ON public.cultural_place_sources
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.cultural_places cp
            WHERE cp.id = place_id AND (
                cp.created_by = auth.uid() OR
                public.is_admin_user(auth.uid())
            )
        )
    );

DROP POLICY IF EXISTS place_sources_insert_authenticated ON public.cultural_place_sources;
CREATE POLICY place_sources_insert_authenticated ON public.cultural_place_sources
    FOR INSERT TO authenticated
    WITH CHECK (
        auth.uid() = created_by AND
        EXISTS (
            SELECT 1 FROM public.cultural_places cp
            WHERE cp.id = place_id AND (
                (cp.created_by = auth.uid() AND cp.verification_status = 'pending') OR
                public.is_admin_user(auth.uid())
            )
        )
    );

DROP POLICY IF EXISTS place_sources_update_delete_owner_or_admin ON public.cultural_place_sources;
CREATE POLICY place_sources_update_delete_owner_or_admin ON public.cultural_place_sources
    FOR ALL TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.cultural_places cp
            WHERE cp.id = place_id AND (
                (cp.created_by = auth.uid() AND cp.verification_status = 'pending') OR
                public.is_admin_user(auth.uid())
            )
        )
    );

-- ----------------------------------------------------------------------------
-- 9. EXPLICIT LEAST PRIVILEGE GRANTS
-- ----------------------------------------------------------------------------
-- Revoke PUBLIC default privileges
REVOKE ALL ON public.cultural_places FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.cultural_place_sources FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.public_cultural_places FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.public_cultural_place_sources FROM PUBLIC, anon, authenticated;

-- Public safe views grants
GRANT SELECT ON public.public_cultural_places TO anon, authenticated;
GRANT SELECT ON public.public_cultural_place_sources TO anon, authenticated;

-- Base table grants (NO anon access to base tables)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cultural_places TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cultural_place_sources TO authenticated;

COMMIT;
