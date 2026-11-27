# Isolate people by TMDb identity

Approved with `yesi` on 2026-11-27.

## Problem and expected behavior

Tom Holland the actor and Tom Holland the filmmaker are different people. Explicit TMDb person IDs must identify separate records and film connections, regardless of matching names, record completeness, or popularity. Current ID-aware lookups also consider a name-cache record and rank it by quality. Film-credit ingestion and direct person fetches can consequently merge records for different people. A reproduction assigned the actor's Spider-Man: Homecoming credit to the filmmaker's ID.

## Approach

Use exact-ID lookup whenever an ID is available; retain name lookup only for requests without an ID. Remove name fallbacks from person persistence and film-credit ingestion. Connection graph expansion and search-result hydration must also use the person ID to find films, preventing a namesake's films from entering a path even when stored records are clean. Add a defensive identity check to the person merge function so different resolved IDs never share credits or metadata. Keep quality ranking for records belonging to the same identity.

Increase INDEXED_DB_VERSION from 18 to 19. The existing upgrade path deletes and rebuilds the browser cache; no legacy-data repair or migration is added. The bundled snapshot is unchanged. Existing name-only URLs remain unchanged; this fix concerns records with known IDs, not a redesign of name-only navigation.

A Tom-Holland-only exception would leave other namesakes vulnerable. A merge guard alone would leave incorrect lookups and skipped prefetches. Enforcing IDs throughout lookup and persistence addresses both.

## Verification

Add regression coverage for cross-ID merges, film-derived namesakes, explicit-ID connection lookup (including a missing ID), graph neighbors before and after a browser reload, and selected-person fetching with a more complete namesake cached. Confirm same-ID merges still retain existing information. Run targeted tests, the full test suite, build, and ESLint. Review the diff, commit task-owned changes on main, and push main.

## Review

Scope is limited to person identity, cache invalidation, and regression coverage. No new UI or external API is needed. A cache miss for a known ID must fetch that ID or remain missing; it must not silently substitute a namesake. Rebuilding the cache requires the normal bootstrap/refetch work after upgrading.
