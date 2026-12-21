-- Pagamento do autor aprovado numa chamada (Mercado Pago, Checkout Pro). Valores em centavos, calculados no servidor
-- a partir da chamada (extra.cobranca). status: pendente | pago. endereco: JSON da entrega dos exemplares.
CREATE TABLE pedidos (
  id TEXT PRIMARY KEY,
  submissao_id TEXT NOT NULL,
  conta_id TEXT NOT NULL,
  valor INTEGER NOT NULL,
  adicionais INTEGER NOT NULL DEFAULT 0,
  endereco TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendente',
  mp_preferencia TEXT,
  mp_pagamento TEXT,
  pago_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX pedidos_submissao ON pedidos (submissao_id);
