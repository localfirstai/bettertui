import { getCollection } from "astro:content";

/** Escape a string for use inside an XML element or attribute. */
function escapeXml(value) {
  return value.replace(/[<>&'"]/g, (char) => {
    switch (char) {
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case "&":
        return "&amp;";
      case "'":
        return "&apos;";
      case '"':
        return "&quot;";
      default:
        return char;
    }
  });
}

export async function GET(context) {
  const posts = (await getCollection("blog")).sort(
    (a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf(),
  );

  const items = posts
    .map((post) => {
      const link = new URL(`/blog/${post.id}/`, context.site).href;
      const updated = post.data.updatedDate ?? post.data.pubDate;
      return [
        "    <item>",
        `      <title>${escapeXml(post.data.title)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <description>${escapeXml(post.data.description)}</description>`,
        `      <pubDate>${post.data.pubDate.toUTCString()}</pubDate>`,
        `      <lastBuildDate>${updated.toUTCString()}</lastBuildDate>`,
        ...(post.data.tags ?? []).map((tag) => `      <category>${escapeXml(tag)}</category>`),
        "    </item>",
      ].join("\n");
    })
    .join("\n");

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    "    <title>BetterTUI Blog</title>",
    `    <link>${context.site}</link>`,
    "    <description>Updates, guides, and deep dives on building terminal interfaces with BetterTUI.</description>",
    `    <atom:link href="${escapeXml(new URL("rss.xml", context.site).href)}" rel="self" type="application/rss+xml" />`,
    `    <lastBuildDate>${
      posts[0] ? posts[0].data.pubDate.toUTCString() : new Date(0).toUTCString()
    }</lastBuildDate>`,
    ...(items ? [items] : []),
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
    },
  });
}
