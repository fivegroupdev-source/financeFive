-- Revert avatars bucket to public (URLs use /object/public/ endpoint)
UPDATE storage.buckets SET public = true WHERE name = 'avatars';