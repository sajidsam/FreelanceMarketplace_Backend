import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { MongoClient, ServerApiVersion, ObjectId } from "mongodb";
import { validateObjectId } from "./middleware/validateObjectId.js";

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

const corsOrigin = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map((origin) => origin.trim())
  : "*";

app.use(cors({ origin: corsOrigin }));
app.use(express.json());

const uri = process.env.MONGODB_URI || "mongodb://localhost:27017";
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

async function run() {
  try {
    // Connect the client to the server
    await client.connect();
    console.log("Connected successfully to MongoDB");

    const db = client.db("freelanceMarket");
    const tasksCollection = db.collection("tasks");
    const bidsCollection = db.collection("bids");

    app.get("/", (req, res) => {
      res.send("Freelance Market Server is running");
    });

    app.get("/health", (req, res) => {
      res.status(200).json({
        status: "ok",
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
      });
    });

    // 1. POST /tasks (Add a new task)
    app.post("/tasks", async (req, res) => {
      try {
        const { title, category, description, deadline, budget, skills, duration, buyer_email, client } = req.body;
        if (!title || !category || !description || !budget) {
          return res.status(400).send({ error: "Missing required task fields (title, category, description, budget)" });
        }

        const newTask = {
          ...req.body,
          title: String(title).trim(),
          category: String(category).trim(),
          description: String(description).trim(),
          deadline: deadline || null,
          budget,
          duration: duration || "1 week",
          skills: Array.isArray(skills) ? skills : [],
          client: client || "Anonymous Client",
          buyer_email: buyer_email || null,
          status: "open",
          bids_count: 0,
          createdAt: new Date().toISOString(),
        };

        const result = await tasksCollection.insertOne(newTask);
        res.status(201).send(result);
      } catch (error) {
        res.status(500).send({ error: "Failed to add task" });
      }
    });

    // 2. GET /tasks (Browse Tasks with optional category, search, and sort filters)
    app.get("/tasks", async (req, res) => {
      try {
        const { category, search, sort } = req.query;
        const query = {};

        if (category && category !== "all") {
          query.category = category;
        }

        if (search && search.trim()) {
          const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          const regex = new RegExp(escaped, "i");
          query.$or = [
            { title: regex },
            { description: regex },
            { skills: regex },
          ];
        }

        let sortOption = { _id: -1 };
        if (sort === "deadline") sortOption = { deadline: 1 };
        else if (sort === "bids") sortOption = { bids_count: -1 };
        else if (sort === "budget_asc") sortOption = { budget: 1 };
        else if (sort === "budget_desc") sortOption = { budget: -1 };

        const result = await tasksCollection.find(query).sort(sortOption).toArray();
        res.send(result);
      } catch (error) {
        res.status(500).send({ error: "Failed to fetch tasks" });
      }
    });

    // 3. GET /tasks/featured (Top 6 tasks by deadline)
    app.get("/tasks/featured", async (req, res) => {
      try {
        // Sort by deadline ascending (most recent deadlines first)
        const cursor = tasksCollection.find().sort({ deadline: 1 }).limit(6);
        const result = await cursor.toArray();
        res.send(result);
      } catch (error) {
        res.status(500).send({ error: "Failed to fetch featured tasks" });
      }
    });

    // 4. GET /tasks/my-posted/:email (User specific)
    app.get("/tasks/my-posted/:email", async (req, res) => {
      try {
        const email = req.params.email;
        const query = { buyer_email: email };
        const cursor = tasksCollection.find(query);
        const result = await cursor.toArray();
        res.send(result);
      } catch (error) {
        res.status(500).send({ error: "Failed to fetch your tasks" });
      }
    });

    // 5. GET /tasks/:id (Task Details)
    app.get("/tasks/:id", validateObjectId, async (req, res) => {
      try {
        const id = req.params.id;
        const query = { _id: new ObjectId(id) };
        const result = await tasksCollection.findOne(query);
        if (!result) return res.status(404).send({ error: "Task not found" });
        res.send(result);
      } catch (error) {
        res.status(500).send({ error: "Failed to fetch task" });
      }
    });

    // 6. PUT /tasks/:id (Update a task)
    app.put("/tasks/:id", validateObjectId, async (req, res) => {
      try {
        const id = req.params.id;
        const updatedTask = req.body;
        if (!updatedTask.title || !updatedTask.description) {
          return res.status(400).send({ error: "Title and description are required" });
        }
        const filter = { _id: new ObjectId(id) };
        const updateDoc = {
          $set: {
            title: String(updatedTask.title).trim(),
            category: updatedTask.category,
            description: String(updatedTask.description).trim(),
            deadline: updatedTask.deadline,
            budget: updatedTask.budget,
            updatedAt: new Date().toISOString(),
          },
        };
        const result = await tasksCollection.updateOne(filter, updateDoc);
        if (result.matchedCount === 0) return res.status(404).send({ error: "Task not found" });
        res.send(result);
      } catch (error) {
        res.status(500).send({ error: "Failed to update task" });
      }
    });

    // 7. DELETE /tasks/:id (Delete a task)
    app.delete("/tasks/:id", validateObjectId, async (req, res) => {
      try {
        const id = req.params.id;
        const query = { _id: new ObjectId(id) };
        const result = await tasksCollection.deleteOne(query);
        res.send(result);
      } catch (error) {
        res.status(500).send({ error: "Failed to delete task" });
      }
    });

    // 8. PATCH /tasks/:id/bid (Increment bids count)
    app.patch("/tasks/:id/bid", validateObjectId, async (req, res) => {
      try {
        const id = req.params.id;
        const filter = { _id: new ObjectId(id) };
        const updateDoc = {
          $inc: { bids_count: 1 }
        };
        const result = await tasksCollection.updateOne(filter, updateDoc);
        res.send(result);
      } catch (error) {
        res.status(500).send({ error: "Failed to increment bid" });
      }
    });

    // 9. PATCH /tasks/:id/status (Update task lifecycle status)
    app.patch("/tasks/:id/status", validateObjectId, async (req, res) => {
      try {
        const id = req.params.id;
        const { status, hiredFreelancer } = req.body;
        const allowedStatuses = ["open", "in-progress", "completed", "cancelled"];
        if (!allowedStatuses.includes(status)) {
          return res.status(400).send({ error: "Invalid status value" });
        }

        const updateFields = {
          status,
          updatedAt: new Date().toISOString(),
        };
        if (hiredFreelancer) updateFields.hiredFreelancer = hiredFreelancer;

        const result = await tasksCollection.updateOne(
          { _id: new ObjectId(id) },
          { $set: updateFields }
        );
        if (result.matchedCount === 0) return res.status(404).send({ error: "Task not found" });
        res.send(result);
      } catch (error) {
        res.status(500).send({ error: "Failed to update task status" });
      }
    });

    // 10. POST /tasks/:id/bids (Create a bid record and increment task bids_count)
    app.post("/tasks/:id/bids", validateObjectId, async (req, res) => {
      try {
        const id = req.params.id;
        const { bidAmount, deliveryDays, proposal, freelancerEmail, freelancerName } = req.body;
        if (!bidAmount || !deliveryDays || !proposal) {
          return res.status(400).send({ error: "Missing bidAmount, deliveryDays, or proposal" });
        }

        const task = await tasksCollection.findOne({ _id: new ObjectId(id) });
        if (!task) return res.status(404).send({ error: "Task not found" });

        const bidDoc = {
          taskId: id,
          taskTitle: task.title,
          taskCategory: task.category,
          budget: task.budget,
          clientName: task.client || "Client",
          bidAmount,
          deliveryDays,
          proposal: String(proposal).trim(),
          freelancerEmail: freelancerEmail || null,
          freelancerName: freelancerName || "Freelancer",
          status: "Pending Approval",
          submittedAt: new Date().toISOString(),
        };

        const insertResult = await bidsCollection.insertOne(bidDoc);
        await tasksCollection.updateOne(
          { _id: new ObjectId(id) },
          { $inc: { bids_count: 1 } }
        );

        res.status(201).send({ insertedId: insertResult.insertedId, bid: bidDoc });
      } catch (error) {
        res.status(500).send({ error: "Failed to submit bid" });
      }
    });

    // 11. GET /bids/:email (Get bids submitted by a freelancer)
    app.get("/bids/:email", async (req, res) => {
      try {
        const email = req.params.email;
        const result = await bidsCollection
          .find({ freelancerEmail: email })
          .sort({ submittedAt: -1 })
          .toArray();
        res.send(result);
      } catch (error) {
        res.status(500).send({ error: "Failed to fetch bids" });
      }
    });

    // 12. GET /stats (Marketplace summary counters)
    app.get("/stats", async (req, res) => {
      try {
        const [totalTasks, openTasks, totalBids, categories] = await Promise.all([
          tasksCollection.countDocuments(),
          tasksCollection.countDocuments({ status: { $ne: "completed" } }),
          bidsCollection.countDocuments(),
          tasksCollection.aggregate([
            { $group: { _id: "$category", count: { $sum: 1 } } },
          ]).toArray(),
        ]);

        res.json({ totalTasks, openTasks, totalBids, categories });
      } catch (error) {
        res.status(500).send({ error: "Failed to fetch marketplace stats" });
      }
    });

    // 13. PATCH /bids/:id/status (Approve or reject a submitted bid)
    app.patch("/bids/:id/status", validateObjectId, async (req, res) => {
      try {
        const id = req.params.id;
        const { status } = req.body;
        const allowed = ["Pending Approval", "Approved", "Rejected"];
        if (!allowed.includes(status)) {
          return res.status(400).send({ error: "Invalid bid status" });
        }

        const result = await bidsCollection.updateOne(
          { _id: new ObjectId(id) },
          { $set: { status, updatedAt: new Date().toISOString() } }
        );
        if (result.matchedCount === 0) return res.status(404).send({ error: "Bid not found" });
        res.send(result);
      } catch (error) {
        res.status(500).send({ error: "Failed to update bid status" });
      }
    });

    // 404 & error fallback handlers
    app.use((req, res) => {
      res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
    });

    app.use((err, req, res, next) => {
      console.error("Unhandled server error:", err);
      if (res.headersSent) return next(err);
      res.status(500).json({ error: "Internal server error" });
    });

  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);

const server = app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});

async function shutdown(signal) {
  console.log(`${signal} received, closing MongoDB connection...`);
  server.close(async () => {
    await client.close();
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
