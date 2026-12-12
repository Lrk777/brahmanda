# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Repo + live link (confirmed). Python data pipeline (curated sources → typed schema → validation → graph JSON + search index + build report) with pytest; a static HTML/CSS/JS front end built from the pipeline output and published as a claude.ai artifact. AI layer runs through the artifact `sample` capability (Claude with page-side tools); narration through `tts`. No backend server.

## Users

1. Learners of all ages (and parents) who want to meet the figures of Hindu culture non-linearly, wandering rather than reading in order.
2. Recruiters and reviewers (secondary, private): they reach a completely separate engineering view only through a link the builder shares (a hash route such as #atelier). The public experience never shows, links to, or hints at this view or the engineering behind it.

## Product Purpose

Brahmāṇḍa is a living cosmos of Hindu figures (devas, devīs, avatāras, asuras, ṛṣis, saints and ācāryas, kings and heroes, celestial beings, and the scriptures) where every link between two figures names the text it comes from. Visitors open single cards, find the hidden chain linking any two figures, take guided journeys that end in quizzes, and ask an AI guide that answers only from cited links. Success: a visitor wanders for minutes, learns relationships they did not know, and trusts what they read.

## Positioning

A wonder-first explorer (inspired by a "Hinduverse" style cosmos) fused with citation discipline (inspired by Viśvarūpa's verse-cited graph): every edge carries a source, and the AI guide is a tool-using agent constrained to the graph, so it cannot invent relationships.

## Operating Context

Opened from a shared link, on phones and laptops, often in a 720px side pane. Sessions are exploratory. Recruiters open the private engineering view from a shared link; it is absent from public navigation, footer, search metadata and copy.

## Capabilities and Constraints

- Curated dataset (~260 figures, ~450 relations); not 1,000+. Sources are cited at text/book/chapter level; verse numbers only where well established.
- Single self-contained page; no remote images (CSP). Fonts via Google Fonts allowed.
- AI and narration light up only when the platform grants them; the page must work fully without them.
- Content is respectful of a living tradition; regional and sectarian variants are labelled "tradition" rather than asserted as universal.

## Brand Commitments

Name: Brahmāṇḍa (ब्रह्माण्ड, "the cosmic egg"). Theme pinned by the user: cosmic, Hindu cosmos, visually magical and illustrative.

## Evidence on Hand

No real usage data, testimonials or metrics. Dataset statistics shown on the page are computed from the shipped data. Do not invent users, accuracy rates or press.

## Product Principles

1. Wonder first, citation always.
2. Nothing is asserted without a source; variants are labelled.
3. Works for a child and holds up for a scholar.
4. The public sees only the cosmos; the engineering lives in a separate, unlinked recruiter view.
