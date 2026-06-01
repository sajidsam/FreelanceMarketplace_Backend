// Controllers/Home.js
import axios from "axios";

export const fetchUser = async (req, res) => {
  try {
    const userData = await axios.get("https://jsonplaceholder.typicode.com/users");
    res.json(userData.data); // safe and clean
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ success: false, message: "Failed to fetch users" });
  }
};
