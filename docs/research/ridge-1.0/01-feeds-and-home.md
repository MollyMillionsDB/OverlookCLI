# Ridge 1.0 research — feeds and Home
2026-12-23. Research only; no implementation or scope approval. Follow quality/standard.md. This is a staged comparative assessment, not a market-frequency survey. Sources below were retrieved during this pass. Recommendations are Ridge adaptations, not claims that every reference implements them.

## R2 / F1 — feeds
### Evidence
- [FreshRSS subscription management](https://github.com/FreshRSS/FreshRSS/blob/edge/docs/en/users/04_Subscriptions.md): URL or discoverable website, category, optional HTTP credentials, timeout and TLS verification.
- [FreshRSS refresh](https://freshrss.github.io/FreshRSS/en/users/09_refreshing_feeds.html): individual and global refresh, manual refresh, minimum automatic polling interval of 15 minutes per feed and 20 minutes for global default. These limits are product-specific.
- [Inoreader folders](https://www.inoreader.com/features/folders-and-tags): source grouping distinct from article tags.
- [Inoreader filters](https://www.inoreader.com/features/filters): scoped inclusion/exclusion and duplicate detection by URL/title; persistent filtering differs from presentation.
- [Miniflux rules](https://github.com/miniflux/v2/blob/main/docs/rules.md): per-feed blocking/keep rules and separate content extraction/rewriting. Do not confuse its management API authentication with upstream feed authentication.

### Candidate alignment
Connection: add/edit/test/remove, enabled state, URL, optional name, HTTP Basic or secret-bearing URL, inherited refresh interval, manual refresh, last attempt/success and actionable error. Default TLS verification on; no bypass. Trial 30-minute default and 15-minute minimum, honor publisher limits/backoff; these are proposals not measured universal defaults.
Presentation: independent widget title, selected source(s), item limit, newest-first order, source/date visibility, optional summary and keyword inclusion/exclusion. A filter in one widget must not delete entries for another. Keep credentials and connection IDs separate from display settings. Avoid exposing tokenized links in browser data, logs or error messages.
Implicit expectations: test before save without duplicate subscriptions; editing a name preserves identity; removing a widget does not unsubscribe; disabled feeds stop polling; failed refresh preserves last good entries with age/error; distinguish empty feed from failed feed; support RSS and Atom; safe handling of malformed XML, HTML, duplicate/missing IDs, missing/future dates, redirects, 304, 429, authentication failure and credential rotation. Enforce existing destination policy on every redirect, bound size/time, sanitize text and links. No arbitrary scraping, automation engine, full reader, TLS bypass or automatic publishing for core release.
Open research: Miniflux upstream connection fields, dashboard-native feed widgets, OPML usefulness, current Ridge source/prefs comparison and concrete acceptance cases.

## R11 / R13 / R15 — Home
- [Home Assistant Sections](https://www.home-assistant.io/dashboards/sections/): responsive grid, maximum columns, optional dense packing, section widths, in-place movement, copy and conditional visibility.
- [Home Assistant Cards](https://www.home-assistant.io/dashboards/cards/): per-card configuration and preview, recommended size, explicit sizing and full-width options.
- [Home Assistant dashboard management](https://www.home-assistant.io/dashboards/dashboards): add by entity or card type, rearrange, undo/redo and finish editing.

Candidate Ridge adaptation: preserve signature hero; edit Home in context, add by widget type, choose source/list, preview, move, remove, save/discard. Stable widget instance identity independent of source identity; allow repeated widgets. Default layout works without providers; optional unavailable widgets explain recovery or remain absent. Responsive order should be predictable, not silently rearranged by dense packing. Offer single-pointer move alternatives and keyboard focus preservation. Removing a card must not delete underlying data. Restore layout separately from connection settings. Test long titles, empty lists, repeated widgets, narrow widths, cancel/reload, source removal, concurrent edits. Trial compact defaults before exposing density/radius knobs. Do not adopt a general dashboard builder, conditional rule engine or arbitrary custom cards merely because references offer them.
Open research: Homepage/Homarr/Glance comparison, task-card details, accessibility and existing Ridge implementation gap analysis.

## Continuation
Research remaining elements individually: service catalogue, task management/widgets, infrastructure/health/coverage, storage, topology, history, shared editing/settings, global search, initial setup and transfer presentation. Then inspect current branch implementation and record per-component observed gaps, candidate defaults, exclusions and verification scenarios in this folder. Stop when further sources no longer materially change recommendations; record unresolved questions. No Gantt edits, code changes or additional agents.
