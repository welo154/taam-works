-- Adds the "fit" one-third card height: the card follows the cover's own
-- aspect ratio so video and image covers are never cropped.
-- Safe to re-run.

alter table public.projects
  drop constraint if exists projects_card_height_check;

alter table public.projects
  add constraint projects_card_height_check
  check (card_height in ('short', 'medium', 'tall', 'fit'));
