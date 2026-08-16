QR-Based Personnel and Field Management System
Project Overview

The QR-Based Personnel and Field Management System is a web-based SaaS platform designed to centralize employee attendance, field operations, and location-based workforce management.

The platform enables organizations to manage personnel, monitor employee activities, control access, and maintain attendance records through a centralized management environment supported by QR-based verification and real-time data synchronization.

The system is designed with a security-oriented architecture and incorporates authentication, role-based authorization, session management, rate limiting, account protection, and controlled access to administrative resources.

Core Capabilities
QR-Based Attendance

The system provides QR-based check-in and check-out functionality for designated branches and work locations.

Personnel Management

Administrators can manage employee records and monitor personnel-related activities through the management interface.

The system also supports blacklist validation to prevent restricted personnel from accessing designated operations.

Role-Based Access Control

The application supports role-based authorization for:

Administrator
Human Resources

Protected routes are validated through middleware and JWT-based authentication.

Authentication and Session Security

The application uses Firebase Authentication together with a custom JWT-based session architecture implemented with the jose library.

Brute-Force Protection

Administrative authentication endpoints include rate limiting and account lockout mechanisms to reduce the risk of automated credential attacks.

Security Notifications

The system integrates with the Resend API to provide automated security-related email notifications, including six-digit verification codes.

Real-Time Monitoring

Firebase Firestore real-time listeners synchronize personnel activity with the management interface.

Reporting and Data Export

Attendance and personnel activity data can be filtered and exported in .xlsx format using ExcelJS.

Technology Stack
Frontend
Next.js App Router
React
TypeScript
Tailwind CSS
Lucide Icons
Backend
Next.js Route Handlers
Next.js Middleware
Database and Authentication
Firebase Firestore
Firebase Authentication
Firebase Admin SDK
Security
JWT
jose
Role-Based Access Control
Rate Limiting
Account Lockout
Protected Middleware Routes
Environment-Based Secret Management
Integrations
Resend
ExcelJS
qrcode.react
Security Architecture

Security is implemented across multiple layers of the application.

Authentication is handled through Firebase Authentication, while protected sessions are validated using JWT tokens.

Middleware controls access to administrative and monitoring routes based on authenticated user roles.

Sensitive configuration values are stored using environment variables and excluded from source control through .gitignore.

Firebase service account credentials, JWT secrets, Resend API keys, and other sensitive credentials must never be committed to the repository.

Installation

Clone the repository:
git clone https://github.com/emiralddev/personnel-tracking-system.git
cd personnel-tracking-system
Install dependencies:
npm install

Create a .env.local file and configure the required environment variables.

Start the development server:
npm run dev

The application will be available at:
http://localhost:3000

Project Status

This project is developed as a SaaS-oriented personnel and field management platform, with an architecture designed to support secure authentication, real-time operational monitoring, QR-based attendance workflows, and structured reporting.

License

This project is currently intended for development and demonstration purposes.

