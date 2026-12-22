-- Handover 87 §3.11: avatar initials from the first and LAST name.
-- "Usifo Koyinsola Eseose Anthonia" showed "UK" (first two words); it is now "UA".
-- Everything else in the view is unchanged from the live definition.
create or replace view public.practitioner_public with (security_invoker = true) as
 SELECT p.id,
    p.slug,
    p.full_name AS display_name,
        CASE p.track
            WHEN 'medical'::text THEN 'MBBS, PMDC registered'::text
            ELSE 'Certified Aesthetics Practitioner'::text
        END AS role_title,
    p.country_code,
    p.country_name,
    p.photo_url AS photo_path,
    upper("left"(split_part(btrim(p.full_name), ' '::text, 1), 1) || COALESCE("left"(NULLIF(regexp_replace(btrim(p.full_name), '^\S+\s*(.*\s)?'::text, ''::text), ''::text), 1), ''::text)) AS avatar_initials,
    p.years_experience::integer AS years_practising,
    ( SELECT
                CASE
                    WHEN count(*) >= 25 THEN count(*)::integer
                    ELSE NULL::integer
                END AS "case"
           FROM studio_reports sr
             JOIN leads l ON l.id = sr.lead_id
          WHERE sr.created_by = p.user_id AND sr.sent_at IS NOT NULL AND l.is_test = false AND l.deleted_at IS NULL) AS assessments_count,
        CASE
            WHEN r.n >= 10 THEN r.avg_rating
            ELSE NULL::numeric
        END AS rating,
    COALESCE(r.n, 0::bigint)::integer AS rating_count,
    COALESCE(p.specialisms[1:3], '{}'::text[]) AS focus_areas,
    p.practitioner_quote,
        CASE
            WHEN p.track <> 'medical'::text AND is_medical_credential(p.credentials) AND p.credential_verified_at IS NULL THEN NULL::text
            ELSE p.credentials
        END AS credential_title,
    p.credential_ref,
    p.languages,
    ( SELECT min(s.starts_at) AS min
           FROM availability_slots s
          WHERE s.practitioner_id = p.id AND s.status = 'open'::text AND s.starts_at > (now() + '24:00:00'::interval)) AS next_available_at,
    p.bio,
    p.profile_story,
    p.focus_notes,
    p.timezone,
    (EXISTS ( SELECT 1
           FROM practitioner_documents d
          WHERE d.practitioner_id = p.id AND d.kind = 'degree'::text AND d.verified AND d.deleted_at IS NULL)) OR p.credential_verified_at IS NOT NULL AS degree_verified,
    p.updated_at
   FROM practitioner_profiles p
     LEFT JOIN LATERAL ( SELECT count(*) AS n,
            round(avg(f.rating), 1) AS avg_rating
           FROM consultation_feedback f
             JOIN appointments a ON a.id = f.appointment_id
             JOIN leads l ON l.id = a.lead_id
          WHERE a.practitioner_id = p.id AND f.rating IS NOT NULL AND l.is_test = false AND l.deleted_at IS NULL) r ON true
  WHERE p.status = 'approved'::text AND p.public_consent_at IS NOT NULL AND p.accepting_clients = true AND p.accepted_terms_at IS NOT NULL AND p.accepted_terms_version IS NOT NULL AND (p.track <> 'medical'::text OR p.pmdc_verified_at > (now() - '6 mons'::interval)) AND profile_publishable(p.bio, p.specialisms);
