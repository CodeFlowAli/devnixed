CREATE OR REPLACE FUNCTION public.complete_school_subscription_renewal(
  p_school_id UUID,
  p_expected_updated_at TIMESTAMPTZ,
  p_subscription_start DATE,
  p_subscription_end DATE,
  p_billing_cycle TEXT,
  p_payment_verified_at TIMESTAMPTZ,
  p_payment_verified_by UUID,
  p_approved_at TIMESTAMPTZ,
  p_approved_by UUID,
  p_invoice_no TEXT,
  p_billing_date DATE,
  p_amount_pkr INTEGER
)
RETURNS SETOF public.schools
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  updated_school public.schools%ROWTYPE;
BEGIN
  UPDATE public.schools
  SET
    subscription_start = p_subscription_start,
    subscription_end = p_subscription_end,
    billing_cycle = p_billing_cycle,
    payment_status = 'Paid',
    status = 'Active',
    subscription_status = 'active',
    payment_verified_at = p_payment_verified_at,
    payment_verified_by = p_payment_verified_by,
    approved_at = p_approved_at,
    approved_by = p_approved_by
  WHERE id = p_school_id
    AND updated_at = p_expected_updated_at
  RETURNING * INTO updated_school;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  INSERT INTO public.subscription_invoices (
    school_id,
    school_name,
    invoice_no,
    plan,
    billing_cycle,
    amount_pkr,
    billing_date,
    period_end,
    status
  ) VALUES (
    updated_school.id,
    updated_school.name,
    p_invoice_no,
    updated_school.plan,
    updated_school.billing_cycle,
    p_amount_pkr,
    p_billing_date,
    updated_school.subscription_end,
    'Paid'
  );

  RETURN NEXT updated_school;
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_school_subscription_payment(
  p_school_id UUID,
  p_expected_updated_at TIMESTAMPTZ,
  p_payment_verified_at TIMESTAMPTZ,
  p_payment_verified_by UUID
)
RETURNS SETOF public.schools
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  updated_school public.schools%ROWTYPE;
BEGIN
  UPDATE public.schools
  SET
    payment_status = 'Paid',
    payment_verified_at = p_payment_verified_at,
    payment_verified_by = p_payment_verified_by
  WHERE id = p_school_id
    AND updated_at = p_expected_updated_at
  RETURNING * INTO updated_school;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  UPDATE public.subscription_invoices
  SET status = 'Paid'
  WHERE school_id = p_school_id
    AND status = 'Pending';

  RETURN NEXT updated_school;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_school_subscription_renewal(
  UUID, TIMESTAMPTZ, DATE, DATE, TEXT, TIMESTAMPTZ, UUID, TIMESTAMPTZ, UUID, TEXT, DATE, INTEGER
) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.verify_school_subscription_payment(
  UUID, TIMESTAMPTZ, TIMESTAMPTZ, UUID
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.complete_school_subscription_renewal(
  UUID, TIMESTAMPTZ, DATE, DATE, TEXT, TIMESTAMPTZ, UUID, TIMESTAMPTZ, UUID, TEXT, DATE, INTEGER
) TO service_role;
GRANT EXECUTE ON FUNCTION public.verify_school_subscription_payment(
  UUID, TIMESTAMPTZ, TIMESTAMPTZ, UUID
) TO service_role;
