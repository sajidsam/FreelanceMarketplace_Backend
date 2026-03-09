# KajKori - Freelance Marketplace Server

Express + MongoDB backend API powering the **KajKori** freelance marketplace platform.

## Tech Stack

- **Runtime:** Node.js (ES Modules)
- **Framework:** Express 5
- **Database:** MongoDB (`freelanceMarket` database)
- **Middleware:** CORS, `express.json()`, `dotenv`

## Environment Variables

Copy `.env.example` to `.env` and set:

```env
PORT=5000
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/?retryWrites=true&w=majority
```

## Running Locally

```bash
npm install
npm run dev
```

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Service banner check |
| `GET` | `/health` | Server health, uptime, and timestamp |
| `POST` | `/tasks` | Create a new freelance task |
| `GET` | `/tasks` | List tasks (supports `?category=`, `?search=`, `?sort=`) |
| `GET` | `/tasks/featured` | Top 6 tasks sorted by ascending deadline |
| `GET` | `/tasks/my-posted/:email` | Fetch tasks posted by a specific buyer email |
| `GET` | `/tasks/:id` | Fetch single task details by ObjectId |
| `PUT` | `/tasks/:id` | Update an existing task |
| `DELETE` | `/tasks/:id` | Delete a task by ID |
| `PATCH` | `/tasks/:id/bid` | Increment `bids_count` on a task |
| `PATCH` | `/tasks/:id/status` | Update task status (`open`, `in-progress`, `completed`, `cancelled`) |
| `POST` | `/tasks/:id/bids` | Submit a bid record and increment `bids_count` |
| `GET` | `/bids/:email` | Fetch bids submitted by a freelancer email |
| `PATCH` | `/bids/:id/status` | Approve or reject a bid (`Pending Approval`, `Approved`, `Rejected`) |
| `GET` | `/stats` | Marketplace summary counts (tasks, open tasks, bids, categories) |
