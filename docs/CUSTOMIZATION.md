# Customization

Frontend paths below are relative to `frontend/`.

- Site metadata and branding settings live in `config/site.ts`.
- Sidebar routes live in `config/navigation.ts`.
- Theme tokens and Khmer typography live in `app/globals.css`.
- Shared UI primitives live in `components/ui/`.
- API requests and translations live in `lib/cham/`.
- Replace `public/brand/logo.png` and run `node scripts/prepare-brand.mjs` from `frontend/` to regenerate derived assets. The script also updates the backend report logo.

Backend permissions, business rules and migrations live in `backend/src/main/`. Run frontend lint and type checking and backend verification after changes.
