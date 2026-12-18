-- Marca do painel: o site do Raul usa a marca dele (o lobinho) no painel, no login e na barra, sem "Wolf Press".
UPDATE config SET data = json_set(data, '$.painel', 'site'), updated_at = '2026-12-17T00:00:00.000Z' WHERE key = 'aparencia';
