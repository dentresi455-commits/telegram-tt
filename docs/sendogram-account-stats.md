# SendoGram account statistics

The public endpoint reports only the number of distinct records. Registration is voluntary, shown after the Telegram client has synchronized the active user, and can also be opened from About. The client hashes the numeric account ID; the server HMACs the result using a private key and stores only the keyed hash. No Telegram session, auth key, login code, phone, message or profile is sent.

The primary key and INSERT ON CONFLICT prevent duplicates across devices. The counter records cumulative consenting accounts since rollout, not currently online sessions or the total historical number of app accounts. Client-reported registration is not independent server-side Telegram authentication: clients can be forged, so this is an approximate count, not an audited total. Preview deployments cannot register accounts. Registration is limited to the two current production domains.

Server-side sensitive environment variables: SENDOGRAM_STATS_DATABASE_URL and SENDOGRAM_STATS_HMAC_KEY. Keep the HMAC key stable to preserve deduplication. Never place either variable in Vite's client environment. The database role needs SELECT and INSERT only on public.connected_accounts. No other projects share this database.
