-- Make avatars bucket private to prevent public listing
UPDATE storage.buckets SET public = false WHERE name = 'avatars';