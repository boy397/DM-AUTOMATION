CREATE TABLE IF NOT EXISTS public.enterprise_inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text NOT NULL,
  email text NOT NULL,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'closed')),
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS enterprise_inquiries_created_at_idx
  ON public.enterprise_inquiries (created_at DESC);

ALTER TABLE public.enterprise_inquiries ENABLE ROW LEVEL SECURITY;

