# System Architecture

TasteTrack is designed as a SaaS multi-tenant application for cafes and growing food businesses in Nepal. Each cafe will be treated as a tenant, and tenant-owned records will be scoped by `cafeId`. Branch-specific data can additionally include `branchId`.

## Role-Based Architecture

The current foundation defines shared roles centrally and uses role-aware navigation to keep dashboard surfaces separate:

- Super Admin: platform operations.
- Cafe Owner: full cafe analytics and operations.
- Cafe Admin: manager-level cafe workflows.
- Cafe Staff: front-of-house operational workflows.
- Customer: personal account and cafe interaction history.

Production authorization will be implemented in a later milestone. This foundation only prepares the shared role contracts and route surfaces.

## Analytics-First Design

TasteTrack is not a POS-first system. Operational modules will feed clean cafe data into analytics workflows. Dashboards should read small summary documents rather than repeatedly calculating metrics from raw operational data.

## Frontend

The frontend uses Next.js App Router with grouped public, auth, cafe dashboard, super admin, customer, and demo surfaces. Shared UI components live in `src/components`, while role/navigation configuration lives in `src/config`.

## Firebase

Firebase is initialized in `src/lib/firebase/config.ts` using public environment variables. The foundation exposes Firebase App, Authentication, Firestore, and Storage instances without creating production data or fake backend behavior.

## Future Aggregation Layer

Historical imports and operational writes should eventually feed aggregation jobs that maintain daily, monthly, product, customer, and inventory summary documents. Dashboards should read these summaries.

## Future Predictive Analytics Layer

Forecasting will be added only after reliable aggregated historical data exists. Predictive features should consume prepared summary inputs rather than scanning all raw orders.
