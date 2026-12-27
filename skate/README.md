# Skate Cake Rush

Game entry: /games/skate-cake-rush/. Runs on the existing GamePodu Node web service.
Scores use the existing private game Site database via its documented server-only
service access. Set SKATE_SCORES_TOKEN in Render environment variables (never commit
this value). The server forwards only the four game score endpoints to that fixed
site, without forwarding user cookies or authorization headers, and refuses redirects.
The public game runs locally in visitors' browsers; it does not require sign-in.
If the score service is unavailable, the game remains playable using local progress.
Hosting limits of the existing free services apply. No new paid Render resources.
