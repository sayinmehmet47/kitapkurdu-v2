import { eq } from "drizzle-orm";
import type { Database } from "#/db";
import { book } from "#/db/schema";
import { findExistingBook } from "./books";
import { author, catalog, publisher, storyEpub } from "./story-catalog";
import { storeUploadedBook, uploadLimitsFor } from "./uploads";

export async function importStory(
	db: Database,
	bucket: R2Bucket,
	actor: { id: string; role?: string | null },
	revision: string,
	maxBytes?: string,
) {
	if (actor.role !== "admin") throw new Error("Administrator access required");
	const item = catalog.find((s) => s.revision === revision);
	if (!item) throw new Error("Unknown source revision");
	const existing = () =>
		db.select({ id: book.id }).from(book).where(eq(book.id, item.id)).get();
	if (
		(await existing()) ||
		(await findExistingBook(db, { name: item.name, author }))
	)
		return "skipped" as const;
	const body = storyEpub(revision);
	try {
		await storeUploadedBook({
			db,
			bucket,
			userId: actor.id,
			storyId: item.id,
			body,
			size: body.length,
			format: "epub",
			limits: {
				...uploadLimitsFor(maxBytes),
				maxUploadsPerDay: Number.POSITIVE_INFINITY,
			},
			details: {
				name: item.name,
				author,
				publisher,
				language: "turkish",
				category: "Öykü, Türk Klasikleri",
				description: `${item.description} — Vikikaynak · CC BY-SA 4.0 · ${item.source}`,
			},
		});
		return "added" as const;
	} catch (error) {
		// A concurrent insert can win after the duplicate check. The losing upload cleans up its own object.
		if (await existing()) return "skipped" as const;
		throw error;
	}
}
