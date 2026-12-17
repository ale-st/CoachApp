ALTER TABLE usuarios
    ADD COLUMN IF NOT EXISTS admin BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS foto_perfil TEXT;

UPDATE usuarios
SET admin = TRUE
WHERE LOWER(email) = 'admin@coachapp.com';
