ALTER TABLE users ADD COLUMN avatar_revision uuid;

CREATE TABLE account_avatars (
  account_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  image_data bytea NOT NULL
);
