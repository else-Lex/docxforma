# Changelog

## 0.1.1 — regression hardening
- Browser integration tests: DOCX preservation, formatting, cleanup, UI, download, local template persistence, network isolation.
- Added deflate, truncation, duplicate entry and expansion tests.
- Corrected explicit page-break removal in empty paragraphs; keep newly requested heading breaks; avoid cleanup of field text; retain empty-only documents; cap total input batch size.
- Separate test and deployment jobs.

## 0.1.0
- Initial browser-local formatting service. Original 5 unit tests and static build passed on GitHub Actions. Pages setup failed because Pages was not enabled.
