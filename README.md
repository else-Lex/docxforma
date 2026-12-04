# DOCXForma

Private browser-local Word formatting. No backend, paid API, analytics or runtime dependencies. Requires a modern browser supporting DecompressionStream('deflate-raw').

## Run

Node 22: `npm test`, `npm run build`. Serve the project using `npm run dev` (Python 3 required) and open http://localhost:8080. Enable Settings → Pages → Source → GitHub Actions for deployment.

## Scope

DOCX (transitional OOXML), local batch processing, editable templates, text/paragraph/page formatting, basic structural classification, text preview and JSON reports. Original files untouched. Explicit opt-in for cleanup. Images, relationships and untouched ZIP parts retained. No exact Word pagination or creation of page-number fields. Default formatting can change visual emphasis through color/font. Review complex output in Word. Signed, tracked-change, active-content and unsupported archives may be rejected.

## Architecture

src/zip.js bounded ZIP codec; engine.js OOXML analysis/formatting; templates.js validation and local storage; app.js UI; i18n.js translations. No network calls from the formatter. See ROADMAP.md and PROJECT_CONTEXT.md.

Academic presets are configurable examples, not certified GOST compliance.
