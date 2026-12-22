-- A primeira versão da ficha cortava a resposta de modelos que "pensam" antes de responder: quem ficou sem ficha tenta de novo.
UPDATE posts SET ficha_tentativas = 0 WHERE ficha_ia IS NULL;
