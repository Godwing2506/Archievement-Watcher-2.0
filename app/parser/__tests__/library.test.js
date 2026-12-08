"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const library = require("../library");

describe("game library snapshot", () => {
  let userData;

  beforeEach(async () => {
    userData = await fs.promises.mkdtemp(path.join(os.tmpdir(), "aw-library-"));
  });

  afterEach(async () => {
    await fs.promises.rm(userData, { recursive: true, force: true });
  });

  test("returns an empty object when no snapshot exists", async () => {
    await expect(library.load(userData)).resolves.toEqual({});
  });

  test("saves and reloads the full game list", async () => {
    const games = [{
      appid: "1593500",
      name: "God of War",
      img: { header: "h.jpg", portrait: "p.jpg" },
      achievement: { total: 2, unlocked: 1, list: [{ name: "ACH_A", Achieved: 1 }] },
      source: "Library",
      data: { type: "library" }
    }];

    await library.save(userData, games);

    const loaded = await library.load(userData);
    expect(loaded["1593500"]).toMatchObject({
      appid: "1593500",
      name: "God of War",
      img: { header: "h.jpg", portrait: "p.jpg" },
      achievement: { total: 2, unlocked: 1 }
    });
  });

  test("skips entries without an appid and normalizes the key", () => {
    const snapshot = library.toSnapshot([
      { appid: 1593500, name: "GO" },
      { name: "broken" },
      null
    ]);
    expect(Object.keys(snapshot)).toEqual(["1593500"]);
  });

  test("clone returns an independent copy", () => {
    const original = { appid: "1", achievement: { list: [{ name: "A" }] } };
    const copy = library.clone(original);
    copy.achievement.list[0].name = "B";
    expect(original.achievement.list[0].name).toBe("A");
  });

  test("lists appids found in the schema and metadata caches", async () => {
    const schemaDir = path.join(userData, "steam_cache", "schema", "spanish");
    await fs.promises.mkdir(schemaDir, { recursive: true });
    await fs.promises.writeFile(path.join(schemaDir, "1313140.db"), "{}");
    await fs.promises.writeFile(path.join(schemaDir, "not-an-appid.db"), "{}");
    await fs.promises.mkdir(path.join(userData, "cache"), { recursive: true });
    await fs.promises.writeFile(path.join(userData, "cache", "gameMeta.json"), JSON.stringify({
      "steam:2322010|spanish": { at: Date.now(), game: {} },
      "steam:1313140|spanish": { at: Date.now(), game: {} },
      "uplay:555": { at: Date.now(), game: {} }
    }));

    const ids = await library.cachedAppIds(userData, "spanish");
    expect(ids.sort()).toEqual(["1313140", "2322010"]);
  });

  test("returns an empty list when no caches exist", async () => {
    await expect(library.cachedAppIds(userData, "spanish")).resolves.toEqual([]);
  });
});
