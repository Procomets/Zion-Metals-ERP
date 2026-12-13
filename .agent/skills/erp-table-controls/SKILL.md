---
name: erp-table-controls
description: Implement the standard Zion Metals ERP data table controls: global search bar with column-scope selector, toggleable inline column-wise filter row, sortable column headers, pagination, and full-screen maximize view.
---

# ERP Table Controls Pattern

Use this pattern whenever building or upgrading a data table in Zion Metals ERP.

## 1. Toolbar Card (`rounded-2xl border border-slate-200 bg-white p-4 mb-5`)
Include:
- **Global Search Input:** `Search all fields (...)` with leading `Search` icon (`lucide-react`).
- **Column-Scope `<select>`:** `All Columns` plus individual searchable columns (`name`, `email`, `role`, etc.).
- **`Column Filters` Toggle Button:**
  - Inactive: `variant="outlined"`, `#FFFFFF` bg, `#E2E8F0` border.
  - Active (`showColumnFilters === true`): `variant="contained"`, `#0B0F17` bg, `#FFFFFF` text.
- **Primary Action CTA:** `+ Add ...` (`variant="contained"`, `#0B0F17` bg).

## 2. Sortable Column Headers (`SortHeader`)
Each sortable `<th>` displays the uppercase label on the left and a directional sort icon on the right, toggling `sortKey` and `sortDir` (`'asc' | 'desc'`):
- Active ascending (`sortKey === colKey && sortDir === 'asc'`): `<ArrowUp size={12} className="text-slate-900" />`
- Active descending (`sortKey === colKey && sortDir === 'desc'`): `<ArrowDown size={12} className="text-slate-900" />`
- Inactive column: `<ArrowUpDown size={12} className="text-slate-400" />`

## 3. Inline Column-Wise Filter Row (`showColumnFilters`)
When `showColumnFilters` is `true`, render a second `<tr>` inside `<thead>` directly below the column headers:
- Each filterable column renders a compact `<input className="w-full h-8 px-2.5 text-xs rounded-lg border border-slate-200 bg-white" placeholder="Filter <col>..." />`.
- Filtering combines the global search (`searchQuery` + `searchColumn`) AND all active per-column filters (`colFilters`) via `useMemo`.
- Reset `currentPage` to `1` whenever `searchQuery`, `searchColumn`, `colFilters`, or `pageSize` changes.

## 4. Full-Screen Maximize View (`tableMaximized`)
- Triggered by `<Maximize2 size={13} />` in the right-most `Actions` header cell.
- Renders a fixed backdrop (`fixed inset-0 bg-black/50 z-[1290]`) and elevates the table card to `position: fixed; top: 3vh; left: 3vw; width: 94vw; height: 94vh; zIndex: 1300`.
- Displays a top bar inside the maximized card with:
  - Left: Module title + count pill (`{sortedRows.length} Records`).
  - Right: `Restore View` button (`Minimize2`) + `X` close `IconButton`.

## 5. Reference Implementation
See `src/features/users/pages/UserManagementPage.tsx`.
