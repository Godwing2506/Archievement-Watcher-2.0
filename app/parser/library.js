"use strict";

// Snapshot of the game list (name, images, achievement definitions and unlock
// state). It is stored in cfg/library.json so a restored backup can show games
// that are no longer installed, even on a fresh PC without the game files.

const path = require("path");
const fs = require("fs");
const ffs = require("@xan105/fs");

const LIBRARY_FILE = "cfg/library.json";

function filePath(userData) {
  return path.join(userData, LIBRARY_FILE);
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

async function load(userData) {
  try {
    const raw = await ffs.readFile(filePath(userData), "utf8");
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object" || Array.isArray(data)) return {};
    return data;
  } catch (error) {
    return {};
  }
}

function toSnapshot(games) {
  const snapshot = {};
  for (const game of games) {
    if (!game || game.appid == null) continue;
    snapshot[String(game.appid)] = {
      appid: game.appid,
      name: game.name,
      img: game.img,
      achievement: game.achievement,
      source: game.source,
      system: game.system,
      data: game.data
    };
  }
  return snapshot;
}

async function save(userData, games) {
  const target = filePath(userData);
  await ffs.mkdir(path.dirname(target), { recursive: true });
  const tempPath = `${target}.${process.pid}.${Date.now()}.tmp`;
  try {
    await ffs.writeFile(tempPath, JSON.stringify(toSnapshot(games)), "utf8");
    await fs.promises.rename(tempPath, target);
  } finally {
    await fs.promises.rm(tempPath, { force: true });
  }
}

// AppIDs that survived only in the schema/metadata caches: these are games the
// app has already seen (so their achievement definitions are cached) but that
// are no longer installed on disk. Listing them lets the app show them again.
async function cachedAppIds(userData, lang) {
  const ids = new Set();

  // Schema cache: steam_cache/schema/<lang>/<appid>.db
  try {
    const dir = path.join(userData, "steam_cache", "schema", String(lang || ""));
    const files = await fs.promises.readdir(dir);
    for (const file of files) {
      const match = /^(\d+)\.db$/.exec(file);
      if (match) ids.add(match[1]);
    }
  } catch (error) { /* no schema cache for this language */ }

  // Metadata cache: cache/gameMeta.json, keys like "steam:<appid>|<lang>"
  try {
    const meta = JSON.parse(await ffs.readFile(path.join(userData, "cache", "gameMeta.json"), "utf8"));
    for (const key of Object.keys(meta || {})) {
      const match = /^steam:(\d+)\|/.exec(key);
      if (match) ids.add(match[1]);
    }
  } catch (error) { /* no metadata cache */ }

  return [...ids];
}

module.exports = { LIBRARY_FILE, load, save, toSnapshot, clone, cachedAppIds };
