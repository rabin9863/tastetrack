# Development Guidelines

- Branch from `develop` for feature work.
- Do not commit directly to `main`.
- Use meaningful commit messages that describe the user-facing or architectural change.
- Open pull requests for review before merging shared module work.
- Avoid changing shared architecture, role contracts, navigation config, or Firebase conventions without team coordination.
- Keep mock data small and store it only in `src/data/mock/`.
- Do not commit `.env.local` or real Firebase credentials.
- Do not simulate production backend behavior in frontend placeholders.
- Keep modules scoped and reusable so separate developers can work independently.
- Run `npm run build` before handing off substantial changes.
