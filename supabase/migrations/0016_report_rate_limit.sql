-- Reports needed their own rate-limit kind, same pattern as comment/
-- favorite/rating - prevents one account from brigading a recipe/comment
-- with repeated reports.
alter table public.rate_limit_attempts drop constraint rate_limit_attempts_kind_check;
alter table public.rate_limit_attempts add constraint rate_limit_attempts_kind_check
  check (
    kind in ('login', 'signup', 'password_change', 'comment', 'favorite', 'rating', 'report')
  );
