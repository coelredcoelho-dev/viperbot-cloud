-- Cole este código UMA ÚNICA VEZ no SQL Editor do Supabase e clique em RUN!
CREATE TABLE IF NOT EXISTS public.viper_store (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Permite acesso pela chave da sua API privada do projeto (service_role ou anon se preferir simples)
ALTER TABLE public.viper_store DISABLE ROW LEVEL SECURITY;
