import assert from "node:assert/strict";
import { test } from "node:test";
import {
	inspectEpub,
	readEpubChapter,
	readEpubMetadata,
} from "../src/lib/epub";
import { author, catalog, license, storyEpub } from "../src/lib/story-catalog";

test("every reviewed Turkish story is readable and carries revision, author and license", () => {
	assert.equal(new Set(catalog.map((s) => s.id)).size, 8);
	assert.throws(() => storyEpub("999999999"), /Unknown source/);
	for (const item of catalog) {
		const bytes = storyEpub(item.revision);
		const metadata = readEpubMetadata(bytes);
		assert.equal(metadata.title, item.name);
		assert.equal(metadata.author, author);
		assert.equal(metadata.language, "turkish");
		const [chapter] = inspectEpub(bytes).chapters;
		const body = readEpubChapter(bytes, chapter);
		assert.ok(body.includes(item.source));
		assert.ok(body.includes(license));
		assert.ok(body.length > 3000);
		assert.doesNotMatch(body, /<script|<iframe|<img|Kaynakça|Sayfa başı/i);
	}
});
