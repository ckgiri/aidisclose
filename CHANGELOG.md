# Changelog

## 1.0.1

- README: logo and screenshot.
- No code changes.

## 1.0.0

First release.

- `label()`, `discloseText()` and `spokenDisclosure()`: visible disclosure in 11 languages, as text and accessible HTML.
- `markImage()`: writes the IPTC digital source type into JPEG, PNG and WebP metadata, keeping existing metadata and the pixels. Refuses to modify images with C2PA Content Credentials unless forced.
- `isAIGenerated()`: reads C2PA manifests, the IPTC digital source type, and image generators' PNG metadata.
- `jsonLd()`, `jsonLdScript()` and `apiField()`: schema.org structured data and a disclosure field for APIs.
- `rules()`: plain-English summaries of the AI labelling rules in China, India, the EU and California, with sources.
