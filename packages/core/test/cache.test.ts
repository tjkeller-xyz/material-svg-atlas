import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { FileCache } from "@tjkeller/material-svg-atlas-core"

const makeTmpDir = (): string => fs.mkdtempSync(path.join(os.tmpdir(), "msa-cache-"))

test("misses resolve to null", async () => {
	const cache = new FileCache(makeTmpDir())
	assert.equal(await cache.getPromise<string | null>("nope", null), null)
})

test("round-trips values within an instance", async () => {
	const cache = new FileCache(makeTmpDir())
	await cache.storePromise("key", null, "value")
	assert.equal(await cache.getPromise<string | null>("key", null), "value")
	await cache.storePromise("other", null, { nested: [1, 2, 3] })
	assert.deepEqual(await cache.getPromise<{ nested: number[] }>("other", null), { nested: [1, 2, 3] })
})

test("persists across instances", async () => {
	const dir = makeTmpDir()
	const writer = new FileCache(dir)
	await writer.storePromise("persistent", null, "stored value")

	const reader = new FileCache(dir)
	assert.equal(await reader.getPromise<string | null>("persistent", null), "stored value")
})

test("a corrupt store file is ignored, not fatal", async () => {
	const dir = makeTmpDir()
	fs.writeFileSync(path.join(dir, "material-svg-atlas-cache.json"), "{corrupt!!")

	const cache = new FileCache(dir)
	assert.equal(await cache.getPromise<string | null>("anything", null), null)
	// And the cache still works afterwards
	await cache.storePromise("key", null, "value")
	assert.equal(await cache.getPromise<string | null>("key", null), "value")
})

test("keys of any shape are safe (hashed)", async () => {
	const cache = new FileCache(makeTmpDir())
	await cache.storePromise("../../etc/passwd", null, "x")
	await cache.storePromise("key with spaces & symbols?", null, "y")
	assert.equal(await cache.getPromise<string>("../../etc/passwd", null), "x")
	assert.equal(await cache.getPromise<string>("key with spaces & symbols?", null), "y")
})