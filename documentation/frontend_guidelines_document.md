# Frontend Guideline Document

This document outlines the frontend architecture, design principles, and technologies used in the **WSL HRIS & Attendance System** built on top of the `ws-hybrid-hris-attendance` starter. It is written in everyday language to ensure clarity for all readers.

---

## 1. Frontend Architecture

### 1.1 Overview
- **Framework**: Next.js (App Router) as the primary framework. We use server components for data-heavy pages and client components for interactive features (e.g., GPS capture, camera access).
- **Language**: TypeScript across the entire codebase for type safety and fewer runtime bugs.
- **UI Library**: `shadcn/ui` provides a set of accessible, styled components that plug directly into Tailwind CSS.
- **Styling**: Tailwind CSS as a utility-first CSS framework, ensuring consistent styling and small bundle size.
- **Authentication**: Better Auth handles sign-up, sign-in, session management, and will be extended for role-based access control (RBAC) and WhatsApp OTP via Onesender.
- **Data Layer**: Drizzle ORM with PostgreSQL for type-safe database operations and support for location data (PostGIS).
- **APIs & Routing**: Next.js API routes under `/app/api` for server logic (attendance, payroll, reports). The App Router handles page routes under `/app`.
- **Containerization**: Docker and Docker Compose guarantee consistent environments across development, testing, and production.

### 1.2 Scalability, Maintainability, Performance
- **Modular Structure**: Separating UI (`/components`), pages (`/app`), business logic (`/lib`), and data definitions (`/db`) lets multiple developers work in parallel without conflicts.
- **Server/Client Split**: Server components reduce client bundle size for data-heavy pages (reports, admin dashboards). Client components enable interactivity (geolocation, media capture).
- **Type Safety**: TypeScript + Drizzle ORM schemas reduce bugs and make refactoring safer.
- **Caching & Data Fetching**: Leveraging Next.js caching, and optionally React Query for client-side data updates, keeps UI responsive and network usage efficient.

---

## 2. Design Principles

### 2.1 Usability
- Clear, consistent navigation—sidebars dynamically adjust to user roles (Employee vs. Admin).
- Accessible form controls and buttons with descriptive labels and focus states.

### 2.2 Accessibility
- Semantic HTML and ARIA attributes where needed.
- High-contrast mode support (dark mode included) for users with visual impairments.
- Keyboard navigability across forms, dialogs, and navigation menus.

### 2.3 Responsiveness
- Mobile-first approach: All key flows (e.g., clock-in, leave requests) work on mobile browsers.
- Breakpoints defined in Tailwind’s default (sm, md, lg, xl) to ensure layouts adapt gracefully.

### 2.4 Consistency
- Shared component library (`shadcn/ui`) prevents one-off styles.
- Standardized spacing, typography, and color scales defined in Tailwind config.

---

## 3. Styling and Theming

### 3.1 Styling Approach
- **Utility-first** with Tailwind CSS: No global CSS files; styles are composed via utility classes in JSX.
- **Component Variants**: `shadcn/ui` variants extend Tailwind classes for buttons, dialogs, tables, etc.
- **Dark Mode**: Built-in Tailwind dark mode classes (`dark:`) toggle colors and surfaces.

### 3.2 Theming & Visual Style
- **Overall Style**: Modern flat design with subtle glassmorphism accents (semi-transparent cards with soft shadows).
- **Color Palette**:
  • Primary: #4F46E5 (Indigo 600)
  • Secondary: #0EA5E9 (Sky 500)
  • Accent: #F59E0B (Amber 500)
  • Neutral (Background): #F3F4F6 (Gray 100)
  • Surface: #FFFFFF (White)
  • Text Base: #111827 (Gray 900)
  • Dark Mode Background: #1F2937 (Gray 800)
  • Dark Mode Surface: #374151 (Gray 700)

### 3.3 Typography
- **Font Family**: Inter, sans-serif (import via Google Fonts or local CDN).
- **Scale**: Use Tailwind’s text sizes (e.g., `text-sm`, `text-base`, `text-lg`) for headings, body, captions.

---

## 4. Component Structure

### 4.1 Organization
- `/components/ui`: Reusable UI primitives from `shadcn/ui` (Button, Table, Dialog, Form).
- `/components/layout`: Layout components (Header, Sidebar, Footer).
- `/components/hr`: HRIS-specific components (ClockInButton, AttendanceHistoryTable, LeaveRequestForm, AdminEmployeeDataTable).

### 4.2 Reusability & Maintainability
- **Atomic Design**: Small building blocks (atoms) compose more complex molecules and organisms.
- **Props & Slots**: Components accept props for customization; minimize inline styles.
- **Naming**: Follow BEM-like convention in class names for custom components (e.g., `.hr-attendance__button`).

---

## 5. State Management

### 5.1 Authentication State
- **Context API**: A React Context provides user info (ID, role, tokens) to components.
- **Session Fetching**: `getServerSession` or `useSession` (Better Auth) to hydrate initial state.

### 5.2 Data & Caching
- **React Query (recommended)**: Fetch, cache, and mutate API data (attendance logs, employee lists) with built-in retries and background updates.
- **Local State**: Component state (`useState`) for transient UI states (open/close dialogs, form input values).

---

## 6. Routing and Navigation

### 6.1 Page Routing
- **Next.js App Router** under `/app`:
  - Public routes: `/sign-in`, `/sign-up`.
  - Protected routes: `/dashboard`, `/employee/*`, `/admin/*` guarded by middleware.

### 6.2 Navigation
- **Dynamic Sidebar**: Renders links based on `user.role`.
- **Link Component**: Use `next/link` for client-side transitions.
- **Navigation Hooks**: `useRouter` or `usePathname` for active link highlighting.

---

## 7. Performance Optimization

- **Code Splitting**: Next.js automatically splits by route; use `dynamic()` imports for large non-critical components (e.g., map visualizations).
- **Lazy Loading**: Defer loading of heavy assets (maps, analytics) until needed.
- **Image Optimization**: `next/image` for automatic resizing and lazy loading.
- **Asset Minification**: Tailwind CSS purge removes unused styles; Next.js bundles are minified in production.
- **Caching**: HTTP caching headers for static assets, ISR (Incremental Static Regeneration) for rarely changing pages.

---

## 8. Testing and Quality Assurance

### 8.1 Unit Testing
- **Tool**: Jest or Vitest + React Testing Library.
- **Scope**: Business logic (payroll calculations, geolocation distance checks), utility functions, isolated components.

### 8.2 Integration Testing
- **Tool**: Jest/Vitest with a test database (SQLite or in-memory Postgres).
- **Scope**: API routes (clock-in, leave request), Drizzle ORM queries.

### 8.3 End-to-End Testing
- **Tool**: Playwright or Cypress.
- **Flows**: Full user journeys:
  • Employee sign-in -> Clock in -> View history.
  • Admin sign-in -> Approve leave -> Generate report.

### 8.4 Linting & Formatting
- **ESLint**: Enforce code style, catch common errors.
- **Prettier**: Automatic code formatting on save or CI.
- **Type Checking**: `tsc --noEmit` as part of CI to catch type errors.

---

## 9. Conclusion and Overall Frontend Summary

This frontend setup for the WSL HRIS & Attendance System balances modern best practices with practical developer ergonomics. By leveraging Next.js, TypeScript, Tailwind CSS, and a component-based architecture, we achieve:  
• **Scalability** through modular code and server/client splitting.  
• **Maintainability** via strict type safety and clear folder structure.  
• **Performance** with automatic code splitting, image optimization, and caching.  
• **Accessibility** and **Usability** through semantic HTML, ARIA support, and responsive design.  

Combined with a rigorous testing strategy, containerized environments, and a well-defined design system, this frontend guideline ensures the HRIS application is robust, user-friendly, and ready for production. Unique features—like geolocation-based clock-in with selfie verification and role-based dynamic navigation—set this project apart and meet the specific needs of both employees and administrators.