import { and, count, desc, eq, isNull, or, type SQL, sql } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "#/db";
import { book } from "#/db/schema";
import { sameBook } from "#/lib/book-import";

export const bookPageInput = z.object({
	page: z.number().int().min(1).default(1),
	limit: z.number().int().min(1).max(50).default(12),
	q: z.string().trim().max(200).optional(),
	language: z.enum(["turkish", "english"]).optional(),
	category: z.string().trim().max(100).optional(),
});

export async function listBooks(db: Database, input: unknown) {
	const { page, limit, q, language, category } = bookPageInput.parse(input);
	const offset = (page - 1) * limit;

	const conditions: (SQL<unknown> | undefined)[] = [isNull(book.duplicateOfId)];

	if (q) {
		// Literal substring search avoids D1's short LIKE-pattern byte limit.
		// SQLite lower() folds ASCII only; Turkish accent folding remains a follow-up.
		conditions.push(
			or(
				...[
					book.name,
					book.author,
					book.description,
					book.isbn,
					book.publisher,
				].map((column) => sql`instr(lower(${column}), lower(${q})) > 0`),
			),
		);
	}

	if (language) conditions.push(eq(book.language, language));

	if (category) {
		// Compare decoded JSON values literally, preserving ASCII case folding.
		conditions.push(sql`exists (
			select 1 from json_each(${book.category}) as item
			where item.value = ${category} collate nocase
		)`);
	}

	const where = and(...conditions);
	const [results, countRows] = await Promise.all([
		db
			.select()
			.from(book)
			.where(where)
			.orderBy(desc(book.createdAt), desc(book.id))
			.limit(limit)
			.offset(offset),
		db.select({ total: count() }).from(book).where(where),
	]);

	const total = countRows[0]?.total ?? 0;
	return {
		results,
		total,
		page,
		limit,
		pageCount: Math.max(1, Math.ceil(total / limit)),
	};
}

export async function getBookById(db: Database, id: string) {
	return db
		.select()
		.from(book)
		.where(and(eq(book.id, id), isNull(book.duplicateOfId)))
		.get();
}

export async function listCategories(db: Database) {
	const rows = await db
		.select({ category: book.category })
		.from(book)
		.where(isNull(book.duplicateOfId));
	const categories = new Set<string>();
	for (const row of rows) {
		for (const item of row.category ?? []) categories.add(item);
	}
	return [...categories].sort();
}

export const bookUpdateInput = z.object({
	name: z.string().trim().min(1).max(200),
	author: z.string().trim().max(200).optional(),
	publisher: z.string().trim().max(200).optional(),
	isbn: z.string().trim().max(32).optional(),
	description: z.string().trim().max(5000).optional(),
	category: z.string().trim().max(500).optional(),
	language: z.enum(["turkish", "english"]).default("turkish"),
});

export function updateBook(db: Database, id: string, input: unknown) {
	const data = bookUpdateInput.parse(input);
	const category = (data.category ?? "")
		.split(",")
		.map((item) => item.trim())
		.filter(Boolean);
	return db
		.update(book)
		.set({
			name: data.name,
			author: data.author || null,
			publisher: data.publisher || null,
			isbn: data.isbn || null,
			description: data.description || null,
			category,
			language: data.language,
		})
		.where(eq(book.id, id))
		.returning()
		.get();
}

export function markBookDuplicate(
	db: Database,
	id: string,
	canonicalId: string,
) {
	return db
		.update(book)
		.set({ duplicateOfId: canonicalId })
		.where(eq(book.id, id))
		.returning()
		.get();
}

/**
 * A listed book that is the same as the given one (same ISBN, or same title
 * by the same author). The catalog is small, so this compares in memory.
 */
export async function findExistingBook(
	db: Database,
	item: { name: string; author?: string; isbn?: string },
) {
	const rows = await db
		.select({
			id: book.id,
			name: book.name,
			author: book.author,
			isbn: book.isbn,
		})
		.from(book)
		.where(isNull(book.duplicateOfId));
	return rows.find((row) => sameBook(item, row))?.id ?? null;
}
