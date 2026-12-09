# Shared Hi-Score

1. Apply `leaderboard.sql` in the GR8SKUL Game Supabase project.
2. In Supabase Auth, add the game page URL to the allowed redirect URLs. The owner email template should send a magic sign-in link.
3. Add the existing owner's Auth user ID to `public.game_hi_score_owners`. Only that user can revise initials or delete entries.
4. Set the project's public URL and publishable key in `leaderboard.js`, then publish the test game. Keep administrative keys out of browser code.

The board accepts completed-run submissions without sign-in. It stores the highest 20 scores, with earlier submissions ranked first on ties. One submission ID is used for each finished run so retries cannot create duplicate entries. A lower score that misses the cutoff is discarded. Removing a score opens a place for future entries.

The game calculates score in the browser. The database enforces initials format, ranking, and owner-only moderation. Independent proof of gameplay would require server-side verification.
