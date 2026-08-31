# Project Requirements

## Current Milestone

- Establish a clean Next.js App Router foundation under `src/`.
- Refine the UI into a polished, Nepal-focused SaaS business intelligence experience.
- Use NPR for normal cafe financial examples in demo/authenticated areas.
- Add reusable role definitions for `super_admin`, `cafe_owner`, `cafe_admin`, `cafe_staff`, and `customer`.
- Add central role-aware navigation configuration.
- Initialize Firebase App, Authentication, Firestore, and Storage from environment variables only.
- Add reusable UI and layout primitives for dashboards and placeholders.
- Create public landing, features, pricing, login, register, and demo pages.
- Create placeholder routes for super admin, cafe, analytics, operations, and customer areas.
- Keep all displayed sample values in `src/data/mock/`.
- Document Firebase cost architecture and development rules.

## Future Functional Requirements

- Multi-cafe tenant onboarding and management.
- Firebase Authentication with production role checks.
- Cafe membership and branch access controls.
- Subscription plan management and payment gateway integration.
- POS, orders, bills, customers, menu, inventory, expenses, staff, and branch modules.
- Historical data import and one-time aggregation workflows.
- Sales, customer, product, profit, inventory, staff, review, ambience, and forecasting analytics.
- Customer account dashboard, order history, bills, spending, rewards, and profile management.
- Exportable reports and scheduled summaries.

## Non-Functional Requirements

- Type-safe shared contracts across modules.
- Responsive dashboard layouts for desktop and mobile.
- Accessible contrast, focus states, and semantic UI controls.
- Tenant-isolated data design with `cafeId` on tenant-owned records.
- Cost-aware Firestore reads using pagination and summaries.
- No secrets committed to source control.
- Vercel-ready build and deployment flow.
