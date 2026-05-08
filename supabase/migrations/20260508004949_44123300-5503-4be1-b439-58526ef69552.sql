
CREATE TYPE public.payment_status AS ENUM ('pago','pendente','atrasado');

CREATE TABLE public.subscription_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  valor numeric(10,2) NOT NULL,
  mes_referencia date NOT NULL,
  vencimento date NOT NULL,
  pago_em timestamptz,
  status public.payment_status NOT NULL DEFAULT 'pendente',
  observacao text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_sub_pay_rest ON public.subscription_payments(restaurant_id);
CREATE INDEX idx_sub_pay_mes ON public.subscription_payments(mes_referencia);

ALTER TABLE public.subscription_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "super admin all payments"
ON public.subscription_payments
FOR ALL
USING (public.is_super_admin(auth.uid()))
WITH CHECK (public.is_super_admin(auth.uid()));

CREATE POLICY "restaurant read own payments"
ON public.subscription_payments
FOR SELECT
USING (restaurant_id = public.user_restaurant_id(auth.uid()));
