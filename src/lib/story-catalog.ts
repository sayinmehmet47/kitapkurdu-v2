import { strToU8, zipSync } from "fflate";
import stories from "./stories.json" with { type: "json" };

export const license = "https://creativecommons.org/licenses/by-sa/4.0/";
export const author = "Ömer Seyfettin";
export const publisher = "KitapKurdu";
export const catalog = Object.entries(stories).map(([revision, story]) => ({
	revision,
	name: story.name,
	description: story.description,
	source: `https://tr.wikisource.org/w/index.php?oldid=${revision}`,
	id: `tr-wikisource-${revision}`,
}));
const escapeXml = (s: string) =>
	s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

// Only reviewed, fixed revisions are accepted. No remote content or HTML enters the reader.
export function storyEpub(revision: string) {
	const item = catalog.find((row) => row.revision === revision);
	if (!item) throw new Error("Unknown source revision");
	const { paragraphs } = stories[revision as keyof typeof stories];
	const title = escapeXml(item.name);
	const xhtml = (body: string) =>
		strToU8(`<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="tr" lang="tr"><head><title>${title}</title></head><body>${body}</body></html>`);
	const rights = "Vikikaynak katkıda bulunanlar · CC BY-SA 4.0";
	const credits = `<hr/><h2>Kaynak ve lisans</h2><p>${author}, ${title}. ${rights}.</p>
 <p><a href="${item.source}">${item.source}</a></p>
 <p>KitapKurdu bu metni EPUB biçimine dönüştürdü. Sayfa düzeni değiştirildi, site menüleri ve editoryal dipnotlar çıkarıldı. Bu uyarlama aynı lisansla paylaşılır.</p>
 <p><a href="${license}">${license}</a></p>`;
	return zipSync(
		{
			mimetype: [strToU8("application/epub+zip"), { level: 0 }],
			"META-INF/container.xml": strToU8(
				`<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`,
			),
			"book.opf":
				strToU8(`<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid" xml:lang="tr">
 <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
 <dc:identifier id="uid">${item.source}</dc:identifier><dc:title>${title}</dc:title><dc:creator>${author}</dc:creator>
 <dc:language>tr</dc:language><dc:publisher>${publisher}</dc:publisher><dc:subject>Öykü</dc:subject><dc:subject>Türk Klasikleri</dc:subject>
 <dc:description>${escapeXml(item.description)}</dc:description><dc:source>${item.source}</dc:source><dc:rights>${rights} ${license}</dc:rights>
 <meta property="dcterms:modified">2026-12-17T00:00:00Z</meta></metadata>
 <manifest><item id="story" href="story.xhtml" media-type="application/xhtml+xml"/><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/></manifest>
 <spine><itemref idref="story"/></spine></package>`),
			"nav.xhtml": xhtml(
				`<nav epub:type="toc"><h1>İçindekiler</h1><ol><li><a href="story.xhtml">${title}</a></li></ol></nav>`,
			),
			"story.xhtml": xhtml(
				`<h1>${title}</h1><p>${author}</p>${paragraphs.map((p) => `<p>${escapeXml(p)}</p>`).join("")}${credits}`,
			),
		},
		{ mtime: new Date(2026, 11, 17), level: 6 },
	);
}
