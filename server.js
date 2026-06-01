// server.js
import express from "express";
import { fetchUser } from "./Controllers/Home.js"; // import controller
const mongodb = require('mongodb');


const app = express();
const port = 5000;

// route
app.get("/", fetchUser);

// start server
app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
