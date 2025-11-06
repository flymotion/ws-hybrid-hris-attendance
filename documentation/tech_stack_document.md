# Tech Stack Document for WSL HRIS & Attendance System

This document explains, in plain language, the technologies powering the WSL Human Resources Information System (HRIS) & Attendance application. It covers how each part works, why it was chosen, and how it benefits users and developers alike.

## 1. Frontend Technologies

The frontend is everything you see and interact with in your web browser. Our choices make the app fast, accessible, and easy to extend:

- **Next.js (App Router)**
  - Provides the structure for building pages and handling data on the server and client.
  - Delivers fast page loads by rendering content ahead of time (server-side) and updating only what’s needed (client-side).
- **TypeScript**
  - Adds checks to catch mistakes early in development.
  - Makes the code clearer and easier to maintain as the project grows.
- **Tailwind CSS**
  - A utility-first styling tool that lets us create consistent, responsive designs without writing custom CSS from scratch.
- **shadcn/ui**
  - A library of ready-made, accessible user interface components (buttons, forms, tables, dialogs).
  - Speeds up building consistent screens like dashboards, request forms, and data grids.
- **Browser APIs**
  - **navigator.geolocation**: Captures real-time GPS coordinates when employees clock in or out.
  - **navigator.mediaDevices**: Accesses the device camera for optional selfie verification at check-in.
- **Mapping Library (Leaflet or React Map GL)**
  - Visualizes clock-in locations on an interactive map for administrators.

These tools work together to create a polished, mobile-friendly user interface that remains fast and reliable.

## 2. Backend Technologies

The backend powers the app’s logic, data storage, and security behind the scenes:

- **Node.js with Next.js API Routes**
  - Handles server-side requests, such as saving attendance records or generating reports.
  - Keeps frontend and backend code in a single, unified framework.
- **Better Auth**
  - Manages user sign-up, sign-in, and secure sessions.
  - Will be extended for role-based access (Employees vs. Admins) and to send one-time passwords (OTP) via WhatsApp.
- **PostgreSQL**
  - A reliable, open-source relational database.
  - Supports geospatial data types (via PostGIS) for accurate location-based checks.
- **Drizzle ORM**
  - Provides a type-safe way to define database tables and queries.
  - Ensures data is read and written correctly, reducing runtime errors.
- **Zod**
  - A validation library that checks all incoming data (form submissions and API calls).
  - Guarantees that required fields are present and correctly formatted before the data is saved.
- **Service Layer (Custom Utilities)**
  - Encapsulates complex business logic—such as payroll calculations, distance checks, and report generation—in dedicated modules.
  - Keeps API route code clean and easier to test.

Together, these components handle data validation, secure storage, and the core “brains” of the application.

## 3. Infrastructure and Deployment

This section covers how we build, host, and update the application reliably:

- **Version Control with Git & GitHub**
  - Tracks all changes to the codebase.
  - Enables team collaboration, code reviews, and rollbacks if needed.
- **Docker & Docker Compose**
  - Packages the app, database, and all dependencies into containers.
  - Ensures everyone (developers, testers, and production servers) runs the same environment.
- **CI/CD Pipeline (e.g., GitHub Actions)**
  - Automatically runs tests and builds on every pull request.
  - Deploys to staging or production when code is merged, reducing manual errors.
- **Hosting Platform**
  - Can be deployed to services like Vercel (optimized for Next.js) or container platforms on AWS/Azure.
  - Offers scalability, so the system can grow with your organization.
- **Environment Variable Management**
  - Uses `.env` files to securely store credentials (database passwords, API keys).
  - Keeps secrets out of the code repository.

This setup ensures consistent builds, reliable testing, and smooth rollouts of new features.

## 4. Third-Party Integrations

We rely on specialized external services to add functionality quickly and securely:

- **Onesender API**
  - Sends one-time passcodes (OTP) via WhatsApp for additional login security.
- **Cloud Storage (AWS S3 or Cloudinary)**
  - Stores uploaded selfies and other media files.
  - Keeps the database lean by offloading binary data.
- **PDF-lib & xlsx**
  - Generate PDF payslips and Excel reports directly from the application.
- **Logging Service (Pino)**
  - Captures errors and important events in production.
  - Helps with debugging issues related to attendance, payroll, or system health.

These integrations enrich the system without reinventing the wheel.

## 5. Security and Performance Considerations

We have built in multiple layers of protection and speed enhancements:

- **Authentication & Authorization**
  - Secure session handling via Better Auth.
  - Role-Based Access Control (RBAC) ensures only the right users see or modify sensitive data.
- **OTP via WhatsApp**
  - Adds an extra step in login to prevent unauthorized access.
- **Data Validation & Error Handling**
  - Zod checks all inputs.
  - Centralized error handlers provide clear feedback (e.g., "You are outside the allowed office radius").
- **Web Security Best Practices**
  - CSRF protection on all forms.
  - Rate limiting on login and OTP endpoints.
  - Content Security Policy (CSP) headers to reduce cross-site scripting risks.
  - HTTPS encryption for data in transit.
- **Performance Optimizations**
  - Server-side rendering (SSR) and static generation for fast page loads.
  - Code-splitting and lazy loading of components.
  - Caching strategies (e.g., Next.js caching, React Query) for frequently accessed data.

These measures keep user data safe and the application responsive under load.

## 6. Conclusion and Overall Tech Stack Summary

In summary, the WSL HRIS & Attendance System is built with a thoughtfully chosen set of technologies that:

- Provide a **fast and responsive user interface** (Next.js, Tailwind CSS, shadcn/ui).
- Ensure **robust backend services** and **data integrity** (Node.js, PostgreSQL, Drizzle ORM).
- Offer **secure authentication** and **role-based access** (Better Auth, OTP via WhatsApp).
- Enable **easy collaboration** and **reliable deployments** (GitHub, Docker, CI/CD).
- Integrate **third-party services** for messaging, storage, and reporting.
- Incorporate **security best practices** and **performance optimizations** to deliver a smooth, trustworthy experience.

This tech stack aligns with the project’s goals of scalability, maintainability, and user-centric design—ensuring that both employees and administrators can rely on a secure, efficient, and feature-rich HRIS platform.