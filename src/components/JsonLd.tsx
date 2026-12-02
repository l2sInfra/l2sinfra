/**
 * One way to put JSON-LD on a page.
 *
 * Every script block has to escape `<` before it reaches the DOM: JSON.stringify
 * does not, so a value containing `</script>` closes the block early and the
 * rest of the document is parsed as markup. The two existing call sites
 * disagreed about this — /sell escaped and the homepage FAQ did not, with a
 * comment on the escaped one explaining exactly why the other was a latent
 * bug. Both now go through here, so the escape cannot be forgotten at a new
 * call site rather than merely being remembered at most of them.
 */
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}
