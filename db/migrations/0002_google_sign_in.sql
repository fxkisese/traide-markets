-- Sign in with Google.
-- google_sub is Google's permanent account ID (the ID token's "sub"). It never changes, even if the
-- person changes their Gmail address, so accounts are matched on it rather than on email.
-- Accounts created with Google have no password, so password_hash may now be empty.
alter table app_user add column if not exists google_sub text unique;
alter table app_user alter column password_hash drop not null;
