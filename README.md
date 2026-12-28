# ShopSphere — MERN Multi-Vendor Marketplace

A runnable full-stack marketplace starter with public guest browsing, customer shopping, seller tools, and admin moderation.

## Stack
- Frontend: React + Vite
- Backend: Node.js + Express
- Database: MongoDB + Mongoose
- Auth: bcrypt password hashing + JWT in HttpOnly cookie
- Security: Helmet, CORS allowlist, rate limiting, Zod validation, role checks, ownership checks

## Requirements
- Node.js 20+
- MongoDB local instance or MongoDB Atlas connection string

## 1. Configure backend
```bash
cd server
cp .env.example .env
npm install
npm run dev
```
Set `MONGO_URI`, a long random `JWT_SECRET`, and `CLIENT_URL`.
The first admin is created automatically from `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` on server startup. Change the seed password immediately and do not use the example value.

## 2. Configure frontend
In another terminal:
```bash
cd client
cp .env.example .env
npm install
npm run dev
```
Open the Vite URL shown in the terminal (normally http://localhost:5173).

## Roles
- Guest: public product/category search and product details only.
- Customer: cart, COD checkout, order history, wishlist-ready account area.
- Seller: request seller access; after admin approval, create/manage own products and view orders containing their products.
- Admin: approve/reject seller requests, moderate products, and view users.

## Important implementation notes
- The backend is authoritative. Hiding UI is not access control.
- All private API routes require the signed HttpOnly auth cookie and role checks.
- Sellers can only modify products they own. Customers can only view their own orders.
- Product prices and totals are recalculated server-side during checkout.
- This is a development-ready MVP foundation, not a finished audited commerce system. Before production, add a payment provider integration, shipping/tax rules, email verification/password reset, audit logs, image upload service (e.g. Cloudinary), CSRF strategy appropriate to deployment, automated tests, monitoring, and a security review.
- For production, serve frontend and API over HTTPS, use a strong unique JWT secret, restrict CORS to the real domain, and use a managed MongoDB deployment with backups.
