-- Manual SQL to seed the shop with the new vestuário items
INSERT INTO public.shop_items (name, category, layer, price, image_url, is_active)
SELECT * FROM (VALUES
  ('Camiseta Espacial', 'vestuario', 'body', 30, '/shop/camiseta-espacial.svg', true),
  ('Tênis Neon', 'vestuario', 'feet', 45, '/shop/tenis-neon.svg', true)
) AS items(name, category, layer, price, image_url, is_active)
WHERE NOT EXISTS (
  SELECT 1
  FROM public.shop_items
  WHERE shop_items.name = items.name
    AND shop_items.category = items.category
);