# Sales History refactor

This is a feature-folder refactor of the uploaded `SalesHistory.tsx`. The existing UI markup, Tailwind classes, endpoint paths, ETag/LRU cache, date/search pagination, today's seller grouping, edit validation, return/delete actions, and PrintInvoice adapter have been retained.

## Install

Copy the `sales-history` folder into `app/_components/` and replace `app/_components/SalesHistory.tsx` with the thin re-export from this package. Keep your existing `app/_components/PrintInvoice.tsx` and `app/utils/types.ts`.

## Structure

- `types/`: shared sales domain/API types
- `services/`: API requests and ETag/LRU cache
- `hooks/`: list data, independent today statistics, and page-level actions/UI state
- `utils/`: display helpers, PrintInvoice adapter, edit form conversion/validation
- `components/`: reusable presentational components and dialogs
- `views/`: page composition and event wiring
- `constants/`: shared Tailwind design tokens

## Notes

The page-level event orchestration and modal/print/action state live in `hooks/useSalesHistoryPage.ts`; data fetching and today's stats are isolated in their own custom hooks. `views/SalesHistoryView.tsx` is now primarily composition and rendering. The edit modal owns its draft form state and validation helpers are in `utils/editBill.helpers.ts`.

This package was generated from the supplied single file only. Run your project's TypeScript and Next.js build after copying it, because the surrounding project aliases and local component dependencies are not included in the upload.
