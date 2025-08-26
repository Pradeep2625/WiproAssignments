const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const { Server } = require("socket.io");
const http = require("http");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(cors());
app.use(express.json());

mongoose.connect("mongodb://localhost/task-manager", {
  useNewUrlParser: true,
  useUnifiedTopology: true,
}).then(() => console.log("MongoDB connected"));

// User Schema
const userSchema = new mongoose.Schema({
  username: { type: String, unique: true },
  password: String, // In production, hash passwords
  role: { type: String, enum: ["admin", "teamLead", "teamMember"] },
});
const User = suoloose.model("User", userSchema);

// Task Schema
const taskSchema = new mongoose.Schema({
  title: String,
  description: String,
  status: { type: String, default: "To-Do" },
  assignedTo: String, // Username of assigned user
  createdBy: String, // Username of creator
  deadline: Date,
});
const Task = mongoose.model("Task", taskSchema);

// Login Endpoint
app.post("/login", async (req, res) => {
  const { username, password } = req.body;
  const user = await User.findOne({ username, password });
  if (!user) return res.status(401).json({ error: "Invalid credentials" });
  res.json({ username: user.username, role: user.role });
});

// Task Endpoints
app.get("/tasks", async (req, res) => {
  const { username, role } = req.query;
  let tasks;
  if (role === "admin") {
    tasks = await Task.find(); // Admin sees all tasks
  } else if (role === "teamLead") {
    tasks = await Task.find({ $or: [{ assignedTo: username }, { createdBy: username }] });
  } else {
    tasks = await Task.find({ assignedTo: username }); // Team Member sees only assigned tasks
  }
  res.json(tasks);
});

app.post("/tasks", async (req, res) => {
  const task = new Task(req.body);
  await task.save();
  io.emit("taskUpdate", task);
  res.status(201).json(task);
});

app.put("/tasks/:id", async (req, res) => {
  const task = await Task.findByIdAndUpdate(req.params.id, req.body, { new: true });
  io.emit("taskUpdate", task);
  res.json(task);
});

app.delete("/tasks/:id", async (req, res) => {
  await Task.findByIdAndDelete(req.params.id);
  io.emit("taskUpdate", { _id: req.params.id });
  res.status(204).send();
});

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);
});

server.listen(5000, () => console.log("Server running on port 5000"));

// Seed Users (Run once manually)
async function seedUsers() {
  await User.deleteMany({});
  await User.insertMany([
    { username: "pradeep", password: "123", role: "admin" },
    { username: "Deepu", password: "1234", role: "teamLead" },
    { username: "user1", password: "pass1", role: "teamMember" },
    { username: "user2", password: "pass2", role: "teamMember" },
  ]);
  console.log("Users seeded");
}
// seedUsers();