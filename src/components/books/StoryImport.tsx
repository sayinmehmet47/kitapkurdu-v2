import { useState } from "react";
import { Button } from "#/components/ui/button";
import { addStory, previewStories } from "#/lib/book-server-fns";

const outcomes = {
	added: "Eklendi",
	skipped: "Zaten kitaplıkta",
	failed: "Eklenemedi, tekrar dene",
};
export function StoryImport({ disabled }: { disabled: boolean }) {
	const [preview, setPreview] =
		useState<Awaited<ReturnType<typeof previewStories>>>();
	const [selected, setSelected] = useState<string[]>([]);
	const [results, setResults] = useState<Record<string, keyof typeof outcomes>>(
		{},
	);
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState("");
	async function load() {
		setBusy(true);
		setMessage("");
		try {
			setPreview(await previewStories());
		} catch {
			setMessage("Öyküler yüklenemedi. Tekrar dene.");
		} finally {
			setBusy(false);
		}
	}
	async function save() {
		setBusy(true);
		const totals = { added: 0, skipped: 0, failed: 0 };
		for (const revision of selected) {
			setMessage(
				`${totals.added + totals.skipped + totals.failed + 1} / ${selected.length} işleniyor…`,
			);
			const result = await addStory({ data: revision }).catch(
				() => "failed" as const,
			);
			totals[result]++;
			setResults((previous) => ({ ...previous, [revision]: result }));
			if (result !== "failed")
				setSelected((previous) => previous.filter((id) => id !== revision));
		}
		setMessage(
			`${totals.added} eklendi · ${totals.skipped} atlandı · ${totals.failed} başarısız`,
		);
		setBusy(false);
	}
	return (
		<section
			className="mt-6 rounded-lg border border-border p-4"
			aria-label="Türk klasikleri"
		>
			<h2 className="font-serif text-xl font-semibold">Türk klasikleri</h2>
			<p className="my-2 text-sm text-muted-foreground">
				Ömer Seyfettin’in sekiz öyküsünü incele. Yalnızca seçtiğin öyküler EPUB
				olarak eklenir.
			</p>
			{preview ? (
				<>
					<p className="text-sm">
						{preview.author} · Vikikaynak ·{" "}
						<a
							href={preview.license}
							className="underline"
							target="_blank"
							rel="noreferrer"
						>
							CC BY-SA 4.0
						</a>
					</p>
					<ul className="my-3 divide-y divide-border">
						{preview.catalog.map((item) => {
							const status = results[item.revision];
							return (
								<li key={item.id} className="py-3">
									<div className="flex flex-wrap items-center justify-between gap-2">
										<label className="flex items-center gap-2 font-medium">
											<input
												type="checkbox"
												className="size-4 accent-primary"
												checked={selected.includes(item.revision)}
												disabled={
													busy ||
													disabled ||
													status === "added" ||
													status === "skipped"
												}
												onChange={(event) =>
													setSelected(
														event.target.checked
															? [...selected, item.revision]
															: selected.filter((id) => id !== item.revision),
													)
												}
											/>
											{item.name}
										</label>
										<a
											href={item.source}
											target="_blank"
											rel="noreferrer"
											aria-label={`${item.name} kaynağı`}
											className="text-sm underline"
										>
											Kaynak ↗
										</a>
									</div>
									<p className="mt-1 pl-6 text-sm text-muted-foreground">
										{item.description}
									</p>
									{status && (
										<p className="pl-6 font-medium text-primary">
											{outcomes[status]}
										</p>
									)}
								</li>
							);
						})}
					</ul>
					<Button
						type="button"
						disabled={disabled || busy || !selected.length}
						onClick={save}
					>
						Öyküleri ekle ({selected.length})
					</Button>
				</>
			) : (
				<Button
					type="button"
					variant="outline"
					disabled={disabled || busy}
					onClick={load}
				>
					Öyküleri incele
				</Button>
			)}
			{message && <output className="mt-2 block text-sm">{message}</output>}
		</section>
	);
}
