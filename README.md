# ExpenseFlow V2.0

A cloud-connected personal finance management application developed as an improved version of my original academic Expense Tracker project.

ExpenseFlow introduces persistent cloud storage, user authentication, complete CRUD operations, monthly income management, and an improved financial dashboard.

## Live Demo

[Launch ExpenseFlow V2](https://expenseflow-v2.vercel.app)

## Project Information

- **Project Type:** Personal Development Project
- **Version:** 2.0
- **Architecture:** Frontend with Backend-as-a-Service (BaaS)
- **Database:** PostgreSQL
- **Cloud Platform:** Supabase
- **Deployment:** Vercel
- **Status:** Live

## Project Evolution

The original Expense Tracker V1.0 was developed collaboratively as an academic project using HTML, CSS, JavaScript, and LocalStorage.

After identifying its architectural, functional, and security limitations, I worked on an improved version that integrates cloud-based services and provides a more comprehensive expense management experience.

[View Expense Tracker V1.0](https://github.com/dhammekj/expense-tracker-v1)

## Features

- Username-based registration and login
- Supabase authentication
- Persistent cloud database
- Monthly income management
- Automatic balance calculation
- Expense categorization
- Complete transaction CRUD operations
- Transaction search and filtering
- Daily, monthly, and yearly analytics
- Modern financial dashboard
- Database-level access control using Row Level Security

## Technology Stack

| Technology | Purpose |
|---|---|
| HTML5 | Application structure |
| CSS3 | User interface and styling |
| JavaScript | Application logic and DOM manipulation |
| Chart.js | Financial data visualization |
| Supabase | Authentication and backend services |
| PostgreSQL | Relational database |
| Supabase JS SDK | Client-to-backend communication |
| GitHub | Version control |
| Vercel | frontend hosting |

## System Architecture

```mermaid
flowchart TD
    A[User] --> B[Web Interface]
    B --> C[JavaScript Application Logic]
    C --> D[Supabase JS SDK]
    D --> E[Supabase Authentication]
    D --> F[Supabase Data API]
    F --> G[Row Level Security]
    G --> H[PostgreSQL Database]
    H --> I[Transactions]
    H --> J[Monthly Income]
```

## Project Structure

```text
expenseflow-v2/
├── index.html
├── dashboard.html
├── history.html
├── analytics.html
├── script.js
├── tracker.js
├── supabase.js
├── style.css
└── README.md
```

## CRUD Operations

| Operation | Functionality |
|---|---|
| Create | Add new expense records |
| Read | Retrieve and display transactions |
| Update | Edit existing transactions |
| Delete | Remove expense records |

## Database Design

The application uses PostgreSQL through Supabase.

### Main Tables

- **auth.users:** User authentication records managed by Supabase.
- **transactions:** User expense records.
- **monthly_income:** Monthly income records associated with individual users.

Row Level Security policies are configured to restrict access to user-owned financial records.

## V1.0 vs V2.0

| Feature | V1.0 | V2.0 |
|---|---|---|
| Storage | LocalStorage | PostgreSQL |
| Authentication | Browser-based | Supabase Auth |
| CRUD | Partial | Complete |
| Monthly income | Basic | Dedicated monthly records |
| Transaction categories | Limited | Supported |
| Search and filtering | Limited | Supported |
| Analytics | Basic | Enhanced |
| Cross-device access | No | Supported |
| Row Level Security | No | Configured |
| Interface | Basic | Modern dashboard |

## Running Locally

Clone the repository:

```bash
git clone https://github.com/dhammekj/expenseflow-v2.git
```

Navigate to the project directory:

```bash
cd expenseflow-v2
```

Start a local HTTP server:

```bash
python -m http.server 8000
```

Open the application:

```text
http://localhost:8000
```

An internet connection is required to communicate with Supabase and load external dependencies.

## Security Considerations

- Authentication is managed through Supabase.
- Row Level Security is configured for financial records.
- The frontend uses a public Supabase API key.
- Privileged database credentials must never be exposed in client-side code.

## Known Limitations

- Username-based authentication uses synthetic email addresses.
- Email verification and password recovery are not implemented.
- Cross-account access controls require further security testing.
- The application is an educational portfolio project rather than a production financial platform.

## Future Improvements

- Real email verification and password recovery
- Export transactions as CSV or PDF
- Recurring expense management
- Automated application testing
- Improved accessibility
- Enhanced financial reporting
