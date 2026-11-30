-- Rollback for the shop items seed
DELETE FROM public.shop_items
WHERE (name, category) IN (
  ('Camiseta Espacial', 'vestuario'),
  ('Tênis Neon', 'vestuario')
);