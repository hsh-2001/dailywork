UPDATE "menus"
SET "href" = '/users'
WHERE "key" = 'user-management'
  AND "href" <> '/users';
