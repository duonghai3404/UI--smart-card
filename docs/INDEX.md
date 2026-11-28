# Documents Index — Smart Student Card

This repository includes **11** Smart Student Card specs (converted Markdown) plus original `.docx` for fidelity. It intentionally **excludes** the unrelated POS-lite scheduling report from the same Drive folder.

| Area | Markdown | Source | Status / guidance |
|---|---|---|---|
| Business scope & use cases | [business-requirements.md](reference/business-requirements.md) | [Drive](https://docs.google.com/document/d/1nxS8jX7FCaoa73cSOIQV29r6sXNWY5QD/edit) | Earlier business exploration; may conflict with later authoritative wallet architecture |
| End-to-end architecture | [system-design.md](reference/system-design.md) | [Drive](https://docs.google.com/document/d/1ra8T_zcGZL5CVAXEST17NvO-eJFncOVp/edit) | Initial architecture baseline |
| Backend | [backend-design.md](reference/backend-design.md) | [Drive](https://docs.google.com/document/d/1YofnWceqfqtZpALQuvpp2ApKx2ki6d59/edit) | ORM still proposed |
| Database | [database-design.md](reference/database-design.md) | [Drive](https://docs.google.com/document/d/1DzxPdKeQhKDnzuM3kJ0SvbVIBduZmKMs/edit) | Logical design; formal DDL needs implementation |
| Public API | [api-design.md](reference/api-design.md) | [Drive](https://docs.google.com/document/d/1_jrl1FVUhUYjPHh7ck4g9VKw7Rcl0arl/edit) | REST/OpenAPI design; not generated OpenAPI `.yaml` |
| Java Card APDU | [java-card-design.md](reference/java-card-design.md) | [Drive](https://docs.google.com/document/d/1ckRoi2mAngiO1G_ltuFCuIasrfan2_C5/edit) | Detailed APDU and POC decisions |
| Simulator | [simulator-design.md](reference/simulator-design.md) | [Drive](https://docs.google.com/document/d/1tDCN6j0kAfrxzEEvrK7amQfXdpxkjQeD/edit) | Session & recovery; persistence needs POC |
| Security v1.1 | [security-design-v1.1.md](reference/security-design-v1.1.md) | [Drive](https://docs.google.com/document/d/1p6ZvMNEsqKN4BH4NmQNtLhBN15-ar9xK/edit) | Later version preferred for changed security scope |
| Security v1.0 | [security-design-v1.0.md](reference/security-design-v1.0.md) | [Drive](https://docs.google.com/document/d/1AEuxUvxqazdQegxiiuNVmWb01Wl_2ZDf/edit) | Historical; consult for differences, not override v1.1 |
| UI/UX | [ui-ux-design.md](reference/ui-ux-design.md) | [Drive](https://docs.google.com/document/d/1vHUt1CZ72fVye7O3ym1Moctu3V0l-e0A/edit) | Flutter Student / Next.js Admin; many visual decisions proposed |
| Deployment | [deployment-design.md](reference/deployment-design.md) | [Drive](https://docs.google.com/document/d/1QNmfPeVL0rO5mRUL87cWzgF9utqIii9B/edit) | Local Compose proposal, production open questions |

## How to use

1. Start with `ARCHITECTURE.md` for map, then read the **complete** source file for your task.
2. For security work, read **both** `security-design-v1.1.md` and `java-card-design.md`; for financial work read Database, Backend and API as a set.
3. Treat `DECISIONS.md` as the conflict register. Never silently use a legacy statement if newer architecture disagrees.
4. When Markdown shows incomplete diagrams, tables, equations or embedded objects, inspect the equivalent file in `source-docx/` and image files in `assets/`.
5. Design/Figma URL is in `FIGMA_REFERENCE.md`; it is a **link only**, not a verified export of design nodes.

## Conversion provenance

`source-manifest.json` lists original Drive file IDs, source paths, SHA-256, Markdown names and media counts. No claim of exact reproduction of Word layout; tables/images may require manual review.
