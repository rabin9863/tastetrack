# TasteTrack Defense Diagrams

## 1. Overall System Architecture

```mermaid
flowchart LR
    User["Authenticated or prospective user"] --> UI["Next.js App Router workspace"]
    UI <-->|"Email/password and ID token"| Auth["Firebase Authentication"]
    UI <-->|"Rule-checked catalog, workspace and aggregate access"| Rules["Firestore client SDK and rules"]
    UI -->|"ID token and scoped request"| API["Next.js Node.js Route Handlers"]
    API --> Gate["Verify token, tenant, role and relevant scope"]
    Gate --> SDK["Firebase Admin SDK"]
    Rules <--> Store["Cloud Firestore"]
    SDK <--> Store
    Store --- Operational["Operational documents"]
    Store --- Summaries["Analytics collections"]
    Gate --> Write["Transactional operational and aggregate writes"]
    Write --> SDK
    Rules --> Dashboards["Live analytics dashboards"]
    SDK -->|"Authorized customer or inventory totals"| Dashboards
```

## 2. User Role and Access

```mermaid
flowchart TD
    Identity["Firebase Auth UID"] --> Profile["Active user profile"]
    Profile --> Resolve{"Resolve effective access"}
    Resolve -->|"Active platform role"| Platform["Super Admin"]
    Resolve -->|"Active cafe membership"| Cafe{"Cafe role"}
    Resolve -->|"Active relationship when no cafe role applies"| Customer["Customer"]
    Resolve -->|"No usable role"| Pending["Pending access or account state"]
    Pending -->|"Eligible account"| Setup["Onboarding creates owner membership"]
    Cafe --> Owner["Cafe owner"]
    Cafe --> Admin["Cafe admin"]
    Cafe --> Staff["Cafe staff"]
    Platform --> PlatformSpace["Platform cafe and subscription oversight"]
    Owner --> Manager["Cafe operations and entitled analytics / CSV import"]
    Admin --> Manager
    Owner --> Profit["Entitled profit analytics"]
    Staff --> StaffSpace["Assigned-branch service and cafe catalog/contact access"]
    Customer --> Personal["Customer area and account profile"]
```

## 3. Dine-In Table Order Workflow

```mermaid
flowchart TD
    Available["Available table in active branch"] --> Open["Open workspace and add items"]
    Open --> Save{"First save validates availability"}
    Save -->|"Accepted"| Occupied["Occupied table linked to one unpaid order"]
    Save -->|"Another order exists"| Reload["Reload current floor or order"]
    Occupied --> Reopen["Reopen and add or revise items"]
    Reopen --> Rev{"Save with matching revision"}
    Rev -->|"Stale revision"| Reload
    Rev -->|"Saved"| Occupied
    Occupied --> Checkout{"Checkout saved revision and record payment"}
    Checkout -->|"Validation or configured stock shortage"| Occupied
    Checkout -->|"Commit"| Bill["Completed order and immutable receipt"]
    Bill --> Update["Applicable stock, customer and analytics updates"]
    Update --> Release["Table available in same transaction"]
    Occupied -->|"Manager cancels eligible unpaid order"| Release
```

## 4. Takeaway Workflow

```mermaid
flowchart TD
    Start["POS or Takeaway entry"] --> Cart["New takeaway cart"]
    Cart -->|"Save unpaid"| Queue["Branch queue with multiple independent open orders"]
    Queue --> Reopen["Reopen selected order"]
    Reopen --> Edit["Edit cart and save matching revision"]
    Edit --> Queue
    Cart -->|"Immediate checkout"| Pay["Record payment"]
    Queue -->|"Checkout selected saved order"| Pay
    Pay --> Paid["Completed takeaway order and bill"]
    Paid --> Effects["Apply eligible inventory, customer and analytics changes"]
    Paid --> Result["Paid order leaves open queue if previously saved"]
```

## 5. Analytics Data Flow

```mermaid
flowchart LR
    Pay["Paid live checkout"] --> Sale["Sales aggregation with Kathmandu payment date"]
    Expense["Recorded expense create, edit or delete"] --> Ledger["Daily and monthly expense deltas"]
    Move["Stock movement including checkout recipe usage"] --> Stock["Lifetime inventory deltas"]
    Import["Confirmed historical CSV record"] -->|"Historical paid sale"| Sale
    Import -->|"Dated expense"| Ledger
    Import -->|"Analytics-only stock movement"| Stock
    Sale --> Time["Daily, monthly and hourly aggregates"]
    Sale --> Entities["Product and applicable customer and staff aggregates"]
    Sale --> Profit["Daily and monthly profit aggregates"]
    Ledger --> Profit
    Stock --> Inventory["Inventory aggregates"]
    Time --> Dashboard["Scoped analytics and deterministic Business Insights"]
    Entities --> Dashboard
    Profit --> Dashboard
    Inventory --> Dashboard
```

## 6. Historical Import Workflow

```mermaid
flowchart TD
    Upload["Upload UTF-8 CSV and select type and default branch"] --> Detect["Parse rows and suggest column aliases"]
    Detect --> Map["Map columns, dates and optional branch/product/staff aliases"]
    Map --> Validate["Normalize and validate within cafe scope"]
    Validate --> Preview{"Review preview and issue report"}
    Preview -->|"Critical issue"| Map
    Preview -->|"Correct the source file"| Upload
    Preview -->|"Accept current ready revision"| Confirm["Explicit confirmation"]
    Confirm --> Process["Client requests bounded chunks"]
    Process --> Check{"Scope and source identity"}
    Check -->|"New valid record"| Commit["Write source, applicable rollups and marker with cursor"]
    Check -->|"Already processed"| Skip["Record a skip and advance cursor"]
    Check -->|"Permanent record error"| Issue["Record the failure and advance cursor"]
    Commit --> Progress{"Job cursor"}
    Skip --> Progress
    Issue --> Progress
    Progress -->|"More records"| Process
    Progress -->|"End reached"| History["Completed job and results in Import History"]
    Process -->|"Interrupted"| Resume["Reopen job and resume at stored cursor"]
    Resume --> Process
```

## 7. High-Level Firestore Data Relationships

Relationships are logical references in documents and path scope. Dashed arrows show links that may be absent or historical snapshots that may have no live counterpart.

```mermaid
flowchart LR
    Users["users"] -->|"UID"| Platform["platformUsers"]
    Users --> Memberships["cafeMemberships"]
    Cafes["cafes"] --> Memberships
    Users --> Relationships["cafeCustomerRelationships"]
    Cafes --> Relationships
    Relationships --> Customers["customers"]
    Memberships -.->|"Optional existing membership link"| Staff["staffProfiles"]
    Cafes --> Branches["branches"]
    Cafes --> Subscriptions["subscriptions"]
    Cafes --> Categories["categories"]
    Categories --> Menu["menuItems"]
    Menu -.-> Recipes["menuItemIngredients"]
    Recipes --> Inventory["inventoryItems"]
    Branches --> Tables["tables"]
    Branches --> Orders["orders"]
    Tables -.->|"Active order ID while occupied"| Orders
    Orders -->|"Paid order and bill share document ID"| Bills["bills"]
    Orders -.->|"Customer reference when linked"| Customers
    Orders -.->|"Staff when linked"| Staff
    Orders -.->|"Line snapshot product references"| Menu
    Cafes --> Expenses["expenses"]
    Expenses -.->|"Optional branch"| Branches
    Branches --> Counters["salesCounters branch/day path"]
    Branches --> Stock["cafes branchInventory items path"]
    Inventory --> Stock
    Branches --> Movements["inventoryTransactions"]
    Inventory --> Movements
    Cafes --> Aggregates["analytics collections"]
    Branches -.->|"Branch dimension when present"| Aggregates
    Cafes --> Jobs["importJobs"]
    Jobs --> Staging["Private raw rows and reviewed records/reports"]
    Jobs -.->|"Import metadata on records"| Orders
```

[Source paths and collection inventory](report-evidence/INVENTORY.md) · [Full report](MIDTERM_REPORT.md)
