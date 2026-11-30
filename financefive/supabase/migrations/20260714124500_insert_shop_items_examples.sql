-- Insert example shop items for each category
INSERT INTO public.shop_items (name, category, layer, price, image_url, is_active)
SELECT * FROM (VALUES
  ('Camiseta Espacial', 'vestuario', 'body', 30, 'https://example.com/camiseta-espacial.png', true),
  ('Tênis Neon', 'vestuario', 'feet', 45, 'https://example.com/tenis-neon.png', true),
  ('Companion Robô', 'pet', 'pet', 55, '/shop/companion-robo.svg', true),
  ('Bichinho de Luz', 'pet', 'pet', 20, '/shop/bichinho-luz.svg', true),
  ('Fundo Galáxia', 'fundo', 'background', 40, '/shop/fundo-galaxia.svg', true),
  ('Fundo Praia', 'fundo', 'background', 25, '/shop/fundo-praia.svg', true)
) AS items(name, category, layer, price, image_url, is_active)
WHERE NOT EXISTS (
  SELECT 1 FROM public.shop_items WHERE name = items.name AND category = items.category
);
