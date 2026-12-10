-- Dubai Exchange: AED 490–5,000 transfer requests with a flat AED 10 fee.
-- Wallet debit = customer send amount + AED 10 (AED 9.52 service fee + AED 0.48 VAT).
-- The wallet-aware UI caps the send amount at min(AED 500, wallet balance - AED 10).
-- This function independently enforces the limits and locks the wallet row.

CREATE OR REPLACE FUNCTION public.customer_submit_remittance_transfer(
  p_beneficiary_id uuid,
  p_send_amount numeric,
  p_receive_amount numeric,
  p_receive_currency text,
  p_exchange_rate numeric
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_transfer public.remittance_transfers%rowtype;
  v_balance numeric(14,2);
  v_send_amount numeric(14,2);
  v_base_rate numeric;
  v_final_rate numeric;
  v_receive numeric(14,2);
  v_fee numeric(14,2);
  v_service_fee numeric(14,2);
  v_vat_amount numeric(14,2);
  v_total_debit numeric(14,2);
  v_currency text := upper(trim(p_receive_currency));
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Please sign in to submit a transfer';
  END IF;

  IF p_send_amount IS NULL THEN
    RAISE EXCEPTION 'Transfer amount must be between AED 490 and AED 5,000';
  END IF;

  v_send_amount := round(p_send_amount, 2);
  IF v_send_amount < 490 OR v_send_amount > 5000 THEN
    RAISE EXCEPTION 'Transfer amount must be between AED 200 and AED 500';
  END IF;

  IF v_currency IS NULL OR length(v_currency) <> 3 THEN
    RAISE EXCEPTION 'Invalid destination currency';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.kyc_submissions k
    WHERE k.user_id = v_user AND k.status = 'approved'
  ) THEN
    RAISE EXCEPTION 'KYC approval is required before initiating a transfer';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.beneficiaries b
    WHERE b.id = p_beneficiary_id AND b.user_id = v_user
  ) THEN
    RAISE EXCEPTION 'The selected beneficiary does not belong to this account';
  END IF;

  SELECT r.rate INTO v_base_rate
  FROM public.fx_rates r
  WHERE r.from_currency = 'AED'
    AND r.to_currency = v_currency
    AND r.is_active = true
  ORDER BY r.updated_at DESC
  LIMIT 1;

  IF v_base_rate IS NULL OR v_base_rate <= 0 THEN
    RAISE EXCEPTION 'No active exchange rate is available for this currency';
  END IF;

  v_final_rate := v_base_rate + CASE WHEN v_send_amount >= 1000 AND v_currency IN ('INR','PKR') THEN 1 ELSE 0 END;
  v_receive := round(v_send_amount * v_final_rate, 2);
  v_fee := CASE WHEN v_send_amount < 1000 THEN 10.00 ELSE 0.00 END;
  v_service_fee := CASE WHEN v_send_amount < 1000 THEN 9.52 ELSE 0.00 END;
  v_vat_amount := CASE WHEN v_send_amount < 1000 THEN 0.48 ELSE 0.00 END;
  v_total_debit := round(v_send_amount + v_fee, 2);
  IF v_total_debit < 500 THEN
    RAISE EXCEPTION 'Minimum total wallet transaction is AED 500 including the AED 10 fee';
  END IF;

  SELECT wa.balance INTO v_balance
  FROM public.wallet_accounts wa
  WHERE wa.user_id = v_user
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wallet account not found. Please contact support';
  END IF;

  IF v_balance < v_total_debit THEN
    RAISE EXCEPTION 'Insufficient available wallet balance. Available AED %, required AED %.',
      v_balance, v_total_debit;
  END IF;

  INSERT INTO public.remittance_transfers (
    user_id, beneficiary_id, send_amount, send_currency,
    receive_amount, receive_currency, exchange_rate,
    fee, service_fee, vat_amount, total_debit,
    status, payment_method, notes
  )
  VALUES (
    v_user, p_beneficiary_id, v_send_amount, 'AED',
    v_receive, v_currency, v_final_rate,
    v_fee, v_service_fee, v_vat_amount, v_total_debit,
    'pending', 'wallet_hold',
    'Transfer submitted. AED send amount plus AED 10 fee reserved; awaiting admin review in the mobile or web admin portal.'
  )
  RETURNING * INTO v_transfer;

  UPDATE public.wallet_accounts
  SET balance = balance - v_total_debit, updated_at = now()
  WHERE user_id = v_user
  RETURNING balance INTO v_balance;

  INSERT INTO public.wallet_transactions (
    user_id, transaction_type, amount, currency,
    reference_code, transfer_id, description
  )
  VALUES (
    v_user, 'debit', v_total_debit, 'AED',
    v_transfer.reference, v_transfer.id,
    'Wallet funds reserved for remittance pending admin review'
  );

  RETURN jsonb_build_object(
    'transfer_id', v_transfer.id,
    'reference', v_transfer.reference,
    'status', v_transfer.status,
    'held_amount', v_total_debit,
    'fee', v_fee,
    'service_fee', v_service_fee,
    'vat_amount', v_vat_amount,
    'total_debit', v_total_debit,
    'available_wallet_balance', v_balance,
    'exchange_rate', v_final_rate,
    'receive_amount', v_receive
  );
END;
$function$;
