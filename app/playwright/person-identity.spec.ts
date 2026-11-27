import { expect, test } from "@playwright/test";

test("film ingestion and cache reload keep both Tom Hollands' connections separate", async ({ page }) => {
  await page.route("**/person-identity-regression", (route) => route.fulfill({
    contentType: "text/html", body: "<!doctype html><title>Person identity regression</title>",
  }));
  await page.goto("/person-identity-regression");

  await page.evaluate(async () => {
    const base = "/src/app_x/generators/cinenerdle2/";
    const db = await import(`${base}indexed_db.ts`);
    const records = await import(`${base}records.ts`);
    const factories = await import(`${base}__tests__/factories.ts`);
    await db.importIndexedDbSnapshot({
      format: "cinenerdle-indexed-db-snapshot", version: 13, people: [], films: [],
    });
    await db.savePersonRecord(records.buildPersonRecord(
      { id: 1136406, name: "Tom Holland", popularity: 10, profile_path: "/actor.jpg" },
      { cast: [{ id: 315635, title: "Spider-Man: Homecoming", character: "Peter Parker" }], crew: [] },
      undefined, "2026-11-27T12:00:00Z",
    ));
    await db.saveFilmRecords([factories.makeFilmRecord({
      id: 315635, tmdbId: 315635, title: "Spider-Man: Homecoming", year: "2017",
      personConnectionKeys: [1136406],
      rawTmdbMovieCreditsResponse: {
        cast: [{ id: 1136406, name: "Tom Holland", character: "Peter Parker" }], crew: [],
      },
      fetchTimestamp: "2026-11-27T12:00:00Z",
    }), factories.makeFilmRecord({
      id: 10585, tmdbId: 10585, title: "Child's Play", year: "1988",
      personConnectionKeys: [2710],
      rawTmdbMovieCreditsResponse: {
        cast: [], crew: [{ id: 2710, name: "Tom Holland", job: "Director" }],
      },
      fetchTimestamp: "2026-11-27T11:00:00Z",
    })]);
  });

  for (const reload of [false, true]) {
    if (reload) {
      await page.reload();
    }
    const result = await page.evaluate(async () => {
      const modulePath = "/src/app_x/generators/cinenerdle2/indexed_db.ts";
      const db = await import(modulePath);
      const graphPath = "/src/app_x/generators/cinenerdle2/connection_graph.ts";
      const graph = await import(graphPath);
      return {
        actor: (await db.getPersonRecordById(1136406)).movieConnectionKeys,
        filmmaker: (await db.getPersonRecordById(2710)).movieConnectionKeys,
        actorConnections: await db.getPersonMovieConnectionKeys("Tom Holland", 1136406),
        filmmakerConnections: await db.getPersonMovieConnectionKeys("Tom Holland", 2710),
        missingConnections: await db.getPersonMovieConnectionKeys("Tom Holland", 9999999),
        actorNeighbors: await graph.getConnectionNeighborKeysForEntityKey("person:1136406"),
        filmmakerNeighbors: await graph.getConnectionNeighborKeysForEntityKey("person:2710"),
      };
    });
    expect(result).toEqual({
      actor: [315635], filmmaker: [10585],
      actorConnections: [315635], filmmakerConnections: [10585], missingConnections: [],
      actorNeighbors: ["movie:spider-man: homecoming:2017"], filmmakerNeighbors: ["movie:child's play:1988"],
    });
  }
});
