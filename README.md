# LearnHub – Scalable E-Learning Marketplace
A production-oriented full-stack e-learning marketplace that enables instructors to create and sell courses, featuring secure authentication, role-based access control, structured course delivery, search, and enrollment.

---

## 🚀 Overview

LearnHub enables instructors to create and sell courses while providing students with secure and structured access to learning content.

This project emphasizes:

* Secure authentication systems
* Event-driven payment workflows
* Scalable backend architecture
* Product-level search system design
* Marketplace features (reviews, ratings, admin control)

---

## 🔐 Advanced Authentication & Security

* JWT-based Authentication (Access + Refresh Tokens)
* Refresh Token Rotation
* Token Family Management & Revocation
* Reuse Detection (Prevents replay attacks)
* Access Token Blacklisting using Redis
* Secure Logout with token invalidation

---

## 💳 Payment System (Event-Driven Architecture)

* Razorpay Integration
* Webhook-based Payment Verification
* Queue + Worker Architecture for async processing
* Payment Reconciliation & Ledger System

---

## 📚 Course Management System

* Course → Module → Lesson hierarchy
* Instructor-driven course creation
* Student enrollment system
* Dynamic reordering of modules and lessons
---
## 🛠️ Admin & Platform Control

- Centralized admin control with role-based privilege management
- Manage users, roles (student/instructor)
- Monitor platform-level activities
- Control course publishing and access
---

## 📄 Secure Content Delivery

* PDF-based lesson system
* Secure file uploads using Multer
* Token-protected file access
* Per-request JWT-based secure file streaming

---

## 🔍 Search System

* Multi-entity search across Courses, Modules, and Lessons
* Custom relevance scoring using SQL
* Business-driven result distribution (Courses, Modules, Lessons)
* Supports filtering (price, rating, category) and sorting
* Pagination using LIMIT & OFFSET
* Safe parameterized queries

> Designed for structured search, with plans to upgrade to PostgreSQL full-text search for improved performance and relevance ranking.

---
## ⭐ Reviews & Ratings

- Students can rate and review courses
- Supports feedback-driven course quality improvement
- Integrated with course discovery and filtering
---

## 🗄️ Database Design (PostgreSQL)

* PostgreSQL as primary database
* Schema-based modular design:

  * `auth` → authentication & users
  * `lms` → courses, modules, lessons
  * `payments` → transactions & ledger
* Use of triggers & functions for:

  * Data integrity
  * Automation
  * Business logic enforcement

---

## ⚡ System Architecture Highlights

* Service-based architecture (Controllers → Services → DB)
* Role-Based Access Control (RBAC)
* Redis integration:

  * Token blacklisting
  * Caching
* Rate limiting middleware
* Queue-based background processing

---
## 🧠 Key Engineering Highlights

- Implemented secure JWT lifecycle with refresh token rotation and reuse detection
- Designed event-driven payment system using webhooks, queues, and background workers
- Built multi-entity search system with custom ranking and result distribution
- Applied database-level logic using PostgreSQL triggers and functions
- Implemented secure file streaming using short-lived JWT-based access tokens
---

## 🏗️ Tech Stack

* **Backend:** Node.js, Express.js
* **Frontend:** HTML, CSS, JavaScript
* **Database:** PostgreSQL
* **Cache & Queue:** Redis
* **Payments:** Razorpay
* **File Storage:** Local (designed to scale to cloud like AWS S3)

---

## 📂 Project Structure

```
LearnHub/
│
├── backend/        # APIs, services, workers
├── frontend/       # UI layer
├── docs/
│   └── database/   # SQL schemas & design
│
├── .gitignore
├── LICENSE
└── README.md
```

---

## ⚙️ Setup Instructions

### 1. Clone the repository

```
git clone https://github.com/RAm-SaGar-863/LearnHub-Scalable-E-Learning-Marketplace.git
cd LearnHub
```

### 2. Backend setup

```
cd backend
npm install
```

### 3. Configure environment variables

Create a `.env` file:

```
PORT=5000
DB_URL=your_database_url
JWT_SECRET=your_secret
REDIS_URL=your_redis_url
RAZORPAY_KEY=your_key
RAZORPAY_SECRET=your_secret
```

### 4. Run the server

```
npm run dev
```

---

## 📊 Database Scripts

Available in:

```
docs/database/
```

Includes:

* Auth schema
* LMS schema
* Payment schema
* Triggers & functions

---

## 🔮 Future Enhancements

* Video streaming with CDN integration
* Recommendation system
* Instructor analytics dashboard
* Full-text search upgrade
* Docker & CI/CD pipeline

---

## 👨‍💻 Author

**Ram Sagar Kaduthuri**

---

## 📄 License

This project is licensed under the MIT License.

