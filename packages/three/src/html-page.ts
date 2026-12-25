/** The frame of every page this package writes: one file that needs no network, with the viewer and its data in it. */
export interface HtmlPage {
  /** Plain text. `style` and `body` are finished CSS and HTML. */
  readonly title: string;
  readonly style: string;
  readonly body: string;
  /** What the viewer shows. The bundle reads it from `window.ASANAKIT_VIEWER`. */
  readonly payload: object;
  /** The text of the viewer bundle. */
  readonly bundle: string;
}

/** `</script>` inside inlined JSON or JS would end the tag; escape every `</`. */
const inline = (text: string): string => text.replaceAll('</', '<\\/');

export const escapeHtml = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

export const htmlPage = ({ title, style, body, payload, bundle }: HtmlPage): string => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} - asanakit</title>
<style>${style}</style>
</head>
<body>
${body}
<script>window.ASANAKIT_VIEWER = ${inline(JSON.stringify(payload))};</script>
<script>${inline(bundle)}</script>
</body>
</html>
`;
