-- SocialSpace demo data: 6 users, 17 posts, 9 images, 2 videos, 2 PDFs, comments and likes.
-- Apply after schema.sql:  psql -d socialspace_db -f db/seed.sql
-- Every demo account uses the password "demo1234".
-- The files these rows point at are in db/seed-media/ and are copied into
-- uploads/ by "npm run db:setup" (or "npm run media:seed").
-- Timestamps are relative to the moment the seed runs, so the feed always looks recent.

BEGIN;

TRUNCATE likes, comments, media, posts, users RESTART IDENTITY CASCADE;

INSERT INTO users (id, username, email, password_hash, display_name, bio, avatar_key, created_at, updated_at) VALUES
    (1, 'taha', 'taha@socialspace.test', '$2b$10$bvsGOhZ85ZCDJBO1ooW.SuGH06NTwZLvi.Hh5Et0e2PGqVhcWPS6S', 'Taha', 'Illustrator. Landscapes in flat colour, mostly at dusk.', 'profiles/taha.jpg', now() - interval '14 months', now() - interval '14 months'),
    (2, 'ahmed', 'ahmed@socialspace.test', '$2b$10$bvsGOhZ85ZCDJBO1ooW.SuGH06NTwZLvi.Hh5Et0e2PGqVhcWPS6S', 'Ahmed', 'Backend engineer. PostgreSQL, Node and too many terminal tabs.', 'profiles/ahmed.jpg', now() - interval '11 months', now() - interval '11 months'),
    (3, 'umar', 'umar@socialspace.test', '$2b$10$bvsGOhZ85ZCDJBO1ooW.SuGH06NTwZLvi.Hh5Et0e2PGqVhcWPS6S', 'Umar', 'Product designer working on colour systems and type.', 'profiles/umar.jpg', now() - interval '9 months', now() - interval '9 months'),
    (4, 'mohanned', 'mohanned@socialspace.test', '$2b$10$bvsGOhZ85ZCDJBO1ooW.SuGH06NTwZLvi.Hh5Et0e2PGqVhcWPS6S', 'Mohanned', 'Motion designer. Loops, easing curves, coffee.', 'profiles/mohanned.jpg', now() - interval '7 months', now() - interval '7 months'),
    (5, 'mohammad', 'mohammad@socialspace.test', '$2b$10$bvsGOhZ85ZCDJBO1ooW.SuGH06NTwZLvi.Hh5Et0e2PGqVhcWPS6S', 'Mohammad', 'Data analyst. I turn spreadsheets into charts people read.', 'profiles/mohammad.jpg', now() - interval '5 months', now() - interval '5 months'),
    (6, 'zayyan', 'zayyan@socialspace.test', '$2b$10$bvsGOhZ85ZCDJBO1ooW.SuGH06NTwZLvi.Hh5Et0e2PGqVhcWPS6S', 'Zayyan', 'I draw maps of the places I walk. Contour lines, mostly.', 'profiles/zayyan.jpg', now() - interval '3 months', now() - interval '3 months');

INSERT INTO posts (id, user_id, body, created_at, updated_at) VALUES
    (1, 3, 'Starting a palette for the harbour guide project. Five colours, all pulled from one photo of the ferry dock. The red is doing a lot of work for something that only covers the buoys.', now() - interval '12 days', now() - interval '12 days'),
    (2, 2, 'Reminder to self: a migration isn''t finished when the restore succeeds. It''s finished when the row counts match and someone has signed in on the new database.', now() - interval '11 days', now() - interval '11 days'),
    (3, 1, 'Ridge line at dusk. Five layers, one sun, and a lot of time spent nudging the purple.', now() - interval '10 days', now() - interval '10 days'),
    (4, 5, 'The referral page went live in week 8. I try not to draw conclusions from one chart, but this one is not subtle.', now() - interval '9 days', now() - interval '9 days'),
    (5, 4, 'Nine dots, one easing curve, each starting a few frames after the last. The delay does all the work.', now() - interval '8 days', now() - interval '8 days'),
    (6, 2, 'Wrote down the steps I follow every time I move a Postgres database to a new host. Nothing clever in here, it''s just the list I wish I''d had the first time.', now() - interval '7 days', now() - interval '7 days'),
    (7, 1, 'Same coastline, morning and evening. I can''t decide which one goes in the print set, so tell me.', now() - interval '6 days', now() - interval '6 days'),
    (8, 3, 'Does anyone else set body text one size larger than feels right, then get used to it within a day? Every time.', now() - interval '5 days', now() - interval '5 days'),
    (9, 5, 'Summary of the Q3 reader survey is attached. Short version: people want tutorials, and nobody misses the news round-up.', now() - interval '4 days', now() - interval '4 days'),
    (10, 2, 'Drew the deployment setup for the team wiki. One process and three things it talks to, each one swappable through an environment variable.', now() - interval '3 days', now() - interval '3 days'),
    (11, 4, 'Linear, ease in-out and spring, side by side. Useful for showing a client why "just make it move" isn''t a brief.', now() - interval '54 hours', now() - interval '54 hours'),
    (12, 3, 'Type specimen for the reading view. Crimson Text holds up well at small sizes, which matters more than how it looks at 300 pixels.', now() - interval '44 hours', now() - interval '44 hours'),
    (13, 5, 'Spent the morning cleaning a spreadsheet where the same city was spelled eleven different ways. Data analysis is mostly this.', now() - interval '26 hours', now() - interval '26 hours'),
    (14, 1, 'Dunes at noon. I wanted to see how few colours a landscape needs before it stops reading as one. Five, apparently.', now() - interval '9 hours', now() - interval '9 hours'),
    (15, 4, 'Rendering finished on the first try. I don''t trust it.', now() - interval '2 hours', now() - interval '2 hours'),
    (16, 6, 'Contour map of the valley I walked last month. No place names yet. I like it better while it''s still just lines.', now() - interval '31 hours', now() - interval '31 hours'),
    (17, 6, 'Every map is a list of decisions about what to leave out. Today I left out a whole village and felt bad about it.', now() - interval '5 hours', now() - interval '5 hours');

INSERT INTO media (post_id, user_id, kind, object_key, original_name, mime_type, size_bytes, position, created_at) VALUES
    (1, 3, 'image', 'images/harbour-palette.jpg', 'harbour-palette-v3.jpg', 'image/jpeg', 79324, 0, now() - interval '12 days'),
    (3, 1, 'image', 'images/ridge-line-dusk.jpg', 'ridge-line-dusk.jpg', 'image/jpeg', 49957, 0, now() - interval '10 days'),
    (4, 5, 'image', 'images/signups-chart.jpg', 'newsletter-signups.jpg', 'image/jpeg', 109101, 0, now() - interval '9 days'),
    (5, 4, 'video', 'videos/orbit-loop.mp4', 'orbit-loop.mp4', 'video/mp4', 107441, 0, now() - interval '8 days'),
    (6, 2, 'document', 'documents/postgres-migration-checklist.pdf', 'PostgreSQL migration checklist.pdf', 'application/pdf', 65559, 0, now() - interval '7 days'),
    (7, 1, 'image', 'images/coast-morning.jpg', 'coast-morning.jpg', 'image/jpeg', 50341, 0, now() - interval '6 days'),
    (7, 1, 'image', 'images/coast-evening.jpg', 'coast-evening.jpg', 'image/jpeg', 62957, 1, now() - interval '6 days'),
    (9, 5, 'document', 'documents/reader-survey-q3-summary.pdf', 'Reader survey Q3 summary.pdf', 'application/pdf', 44014, 0, now() - interval '4 days'),
    (10, 2, 'image', 'images/architecture.jpg', 'deployment-overview.jpg', 'image/jpeg', 131270, 0, now() - interval '3 days'),
    (11, 4, 'video', 'videos/easing-study.mp4', 'easing-study.mp4', 'video/mp4', 49002, 0, now() - interval '54 hours'),
    (12, 3, 'image', 'images/type-specimen.jpg', 'type-specimen.jpg', 'image/jpeg', 155499, 0, now() - interval '44 hours'),
    (14, 1, 'image', 'images/dunes-noon.jpg', 'dunes-noon.jpg', 'image/jpeg', 32228, 0, now() - interval '9 hours'),
    (16, 6, 'image', 'images/valley-contours.jpg', 'upper-valley-sheet-3.jpg', 'image/jpeg', 245861, 0, now() - interval '31 hours');

INSERT INTO comments (post_id, user_id, body, created_at) VALUES
    (1, 1, 'The sea glass green next to the rope colour is lovely. Stealing that pairing.', now() - interval '12 days' + interval '34 minutes'),
    (1, 4, 'Buoy red for every hover state, please.', now() - interval '12 days' + interval '95 minutes'),
    (2, 5, 'Row counts have saved me more than once. Restores can succeed and still be wrong.', now() - interval '11 days' + interval '20 minutes'),
    (3, 3, 'The second ridge from the back is exactly the right purple. Worth the nudging.', now() - interval '10 days' + interval '48 minutes'),
    (3, 2, 'This would make a great wallpaper. Any chance of a wide version?', now() - interval '10 days' + interval '130 minutes'),
    (3, 1, 'I''ll export one at 21:9 this week.', now() - interval '10 days' + interval '150 minutes'),
    (4, 2, 'That''s about as clear as a before and after gets. What changed on the page?', now() - interval '9 days' + interval '25 minutes'),
    (4, 5, 'Moved the form above the fold and cut it from five fields to two.', now() - interval '9 days' + interval '41 minutes'),
    (5, 3, 'Could watch this for an hour. Is the stagger a fixed number of frames?', now() - interval '8 days' + interval '62 minutes'),
    (5, 4, 'Fixed, about 5% of the loop per dot. Anything more and it stops reading as one motion.', now() - interval '8 days' + interval '70 minutes'),
    (6, 5, 'Saved. The note about user uploads not being in the dump is the one people forget.', now() - interval '7 days' + interval '55 minutes'),
    (6, 4, 'Printing this and taping it to my monitor before the studio site move.', now() - interval '7 days' + interval '180 minutes'),
    (7, 3, 'Evening. The reflection sells it.', now() - interval '6 days' + interval '30 minutes'),
    (7, 5, 'Morning for me, it feels calmer. Sorry, that doesn''t help.', now() - interval '6 days' + interval '75 minutes'),
    (7, 2, 'Evening, and I''d like to order one.', now() - interval '6 days' + interval '210 minutes'),
    (8, 1, 'Every single project. Then I open the old version and can''t believe I read it that small.', now() - interval '5 days' + interval '18 minutes'),
    (9, 2, 'Two tutorials a month sounds right. The step-by-step ones are the only issues I forward.', now() - interval '4 days' + interval '44 minutes'),
    (10, 4, 'Finally a diagram I understand without a legend.', now() - interval '3 days' + interval '37 minutes'),
    (10, 5, 'Does the cache really stay optional, or does everything slow down without it?', now() - interval '3 days' + interval '92 minutes'),
    (10, 2, 'Really optional. With it off, every request reads from Postgres, which is fine at our size.', now() - interval '3 days' + interval '101 minutes'),
    (11, 1, 'Sending this to a client today.', now() - interval '54 hours' + interval '58 minutes'),
    (12, 1, 'That paragraph made me want to go and sit by a harbour.', now() - interval '44 hours' + interval '26 minutes'),
    (14, 3, 'Five is plenty. The pale blue against the top dune is my favourite part.', now() - interval '9 hours' + interval '40 minutes'),
    (14, 4, 'Would love to animate the heat haze on this one if you''re up for it.', now() - interval '9 hours' + interval '85 minutes'),
    (15, 2, 'Correct instinct. Check the last frame.', now() - interval '2 hours' + interval '12 minutes'),
    (16, 1, 'Keep it unlabelled. It reads like a fingerprint.', now() - interval '31 hours' + interval '22 minutes'),
    (16, 3, 'The heavier line every fifth contour is doing all the hierarchy. Nice.', now() - interval '31 hours' + interval '64 minutes'),
    (16, 6, 'Index contours. Oldest trick on the sheet.', now() - interval '31 hours' + interval '71 minutes'),
    (17, 5, 'Same with charts. Half the job is deciding what not to plot.', now() - interval '5 hours' + interval '35 minutes'),
    (14, 6, 'Those ridgelines would make a good elevation profile.', now() - interval '9 hours' + interval '140 minutes'),
    (10, 6, 'A map of a system is still a map. I approve of the straight arrows.', now() - interval '3 days' + interval '260 minutes');

INSERT INTO likes (post_id, user_id, created_at) VALUES
    (1, 1, now() - interval '12 days' + interval '17 minutes'),
    (1, 4, now() - interval '12 days' + interval '34 minutes'),
    (1, 5, now() - interval '12 days' + interval '51 minutes'),
    (2, 5, now() - interval '11 days' + interval '17 minutes'),
    (2, 3, now() - interval '11 days' + interval '34 minutes'),
    (2, 1, now() - interval '11 days' + interval '51 minutes'),
    (3, 3, now() - interval '10 days' + interval '17 minutes'),
    (3, 2, now() - interval '10 days' + interval '34 minutes'),
    (3, 4, now() - interval '10 days' + interval '51 minutes'),
    (3, 5, now() - interval '10 days' + interval '68 minutes'),
    (3, 6, now() - interval '10 days' + interval '85 minutes'),
    (4, 2, now() - interval '9 days' + interval '17 minutes'),
    (4, 3, now() - interval '9 days' + interval '34 minutes'),
    (5, 3, now() - interval '8 days' + interval '17 minutes'),
    (5, 1, now() - interval '8 days' + interval '34 minutes'),
    (5, 2, now() - interval '8 days' + interval '51 minutes'),
    (5, 5, now() - interval '8 days' + interval '68 minutes'),
    (6, 5, now() - interval '7 days' + interval '17 minutes'),
    (6, 4, now() - interval '7 days' + interval '34 minutes'),
    (6, 3, now() - interval '7 days' + interval '51 minutes'),
    (6, 1, now() - interval '7 days' + interval '68 minutes'),
    (7, 3, now() - interval '6 days' + interval '17 minutes'),
    (7, 5, now() - interval '6 days' + interval '34 minutes'),
    (7, 2, now() - interval '6 days' + interval '51 minutes'),
    (7, 4, now() - interval '6 days' + interval '68 minutes'),
    (7, 6, now() - interval '6 days' + interval '85 minutes'),
    (8, 1, now() - interval '5 days' + interval '17 minutes'),
    (8, 4, now() - interval '5 days' + interval '34 minutes'),
    (9, 2, now() - interval '4 days' + interval '17 minutes'),
    (9, 3, now() - interval '4 days' + interval '34 minutes'),
    (10, 4, now() - interval '3 days' + interval '17 minutes'),
    (10, 5, now() - interval '3 days' + interval '34 minutes'),
    (10, 1, now() - interval '3 days' + interval '51 minutes'),
    (11, 1, now() - interval '54 hours' + interval '17 minutes'),
    (11, 3, now() - interval '54 hours' + interval '34 minutes'),
    (11, 2, now() - interval '54 hours' + interval '51 minutes'),
    (12, 1, now() - interval '44 hours' + interval '17 minutes'),
    (12, 5, now() - interval '44 hours' + interval '34 minutes'),
    (12, 2, now() - interval '44 hours' + interval '51 minutes'),
    (12, 6, now() - interval '44 hours' + interval '68 minutes'),
    (13, 2, now() - interval '26 hours' + interval '17 minutes'),
    (13, 1, now() - interval '26 hours' + interval '34 minutes'),
    (13, 3, now() - interval '26 hours' + interval '51 minutes'),
    (13, 4, now() - interval '26 hours' + interval '68 minutes'),
    (14, 3, now() - interval '9 hours' + interval '17 minutes'),
    (14, 4, now() - interval '9 hours' + interval '34 minutes'),
    (14, 5, now() - interval '9 hours' + interval '51 minutes'),
    (14, 6, now() - interval '9 hours' + interval '68 minutes'),
    (15, 2, now() - interval '2 hours' + interval '17 minutes'),
    (15, 1, now() - interval '2 hours' + interval '34 minutes'),
    (15, 6, now() - interval '2 hours' + interval '51 minutes'),
    (16, 1, now() - interval '31 hours' + interval '17 minutes'),
    (16, 3, now() - interval '31 hours' + interval '34 minutes'),
    (16, 4, now() - interval '31 hours' + interval '51 minutes'),
    (16, 5, now() - interval '31 hours' + interval '68 minutes'),
    (17, 2, now() - interval '5 hours' + interval '17 minutes'),
    (17, 1, now() - interval '5 hours' + interval '34 minutes'),
    (17, 5, now() - interval '5 hours' + interval '51 minutes');

-- Rows above use explicit ids, so move each identity sequence past them.
SELECT setval(pg_get_serial_sequence('users', 'id'),    (SELECT max(id) FROM users));
SELECT setval(pg_get_serial_sequence('posts', 'id'),    (SELECT max(id) FROM posts));
SELECT setval(pg_get_serial_sequence('media', 'id'),    (SELECT max(id) FROM media));
SELECT setval(pg_get_serial_sequence('comments', 'id'), (SELECT max(id) FROM comments));

COMMIT;
