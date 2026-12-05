# ELEVATE-SDE-Task-3

Backend API and database implementation for the **Certificate Issuing & Verification Platform**, developed as Task 3 of the **ELEVATE 5-Week SDE Internship Program (Full Stack Development)**.

This project provides RESTful APIs for citizens to submit certificate requests, track application statuses, and verify issued certificates, along with protected endpoints for administrators to manage applications and certificates.

---

## Tech Stack

* **Backend Technology:** Node.js, Express.js
* **Database:** MySQL (`mysql2` / Sequelize)
* **Authentication:** JSON Web Tokens (JWT)

---

## Database Tables

### 1. `Applications`
* `applicationId`: Primary Key / Unique identifier generated upon submission
* `name`: Applicant's full name
* `phone`: Applicant's phone number
* `gender`: Applicant's gender
* `city`: Applicant's city
* `state`: Applicant's state
* `status`: Application status (`Pending`, `Approved`, `Rejected`)
* `reason`: Optional rejection reason
* `submittedAt`: Timestamp of submission

### 2. `Certificates`
* `certificateId`: Primary Key / Unique identifier generated upon approval
* `applicationId`: Foreign Key referencing `Applications(applicationId)`
* `issuedOn`: Timestamp when the certificate was issued
* `status`: Certificate status (`Valid`, `Revoked`)

### 3. `Admins`
* `username`: Primary Key / Unique admin username
* `password`: Hashed password

---

## API Endpoints

### Citizen / Public Routes

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/applications` | Submit a new certificate request |
| `GET` | `/api/applications/track/:applicationId` | Track application status by `applicationId` |
| `GET` | `/api/certificates/verify/:certificateId` | Verify an issued certificate by `certificateId` |

### Admin Routes (Protected)

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/admin/login` | Admin authentication (returns token/session) |
| `GET` | `/api/admin/applications` | Get a list of all submitted applications |
| `PATCH` | `/api/admin/applications/:applicationId/approve` | Approve application and issue a certificate |
| `PATCH` | `/api/admin/applications/:applicationId/reject` | Reject application (with optional `reason`) |
| `GET` | `/api/admin/certificates` | Get a list of all issued certificates |
| `GET` | `/api/admin/certificates/:certificateId/revoke` | Revoke an issued certificate |

---

## Core Functionality & Rules

* **Validation:** All required fields (`name`, `phone`, `gender`, `city`, `state`) are validated prior to saving to MySQL.
* **Approval Workflow:** Approving an application updates its status to `Approved` and inserts a new record into `Certificates` with status `Valid`.
* **Revocation Workflow:** Revoking a certificate updates only the certificate's status to `Revoked` while keeping the original application record unchanged.
* **Security:** Admin routes are secured via authentication middleware.

---

## Getting Started

### Prerequisites
* Node.js (v18+ recommended)
* MySQL Server (v8.0+ recommended)

### Installation & Setup

1. **Clone the repository:**
   ```bash
   git clone [https://github.com/anshisr07/ELEVATE-SDE-Task-3.git](https://github.com/anshisr07/ELEVATE-SDE-Task-3.git)
   cd ELEVATE-SDE-Task-3
