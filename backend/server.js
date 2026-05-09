const Document = require("./Document");
const Y = require("yjs");
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const app = express();
app.use(cors());

app.use(express.json()); // 🔥 THIS LINE

const server = http.createServer(app);

const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const User = require("./User");

const SECRET = "secret123"; // later move to env

const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"],
  },
});

io.on("connection", (socket) => {

  const token = socket.handshake.auth.token;

  try {
    const decoded = jwt.verify(token, SECRET);
    socket.userId = decoded.id;
  } catch (err) {
    console.log("Unauthorized socket connection");
    socket.disconnect();
    return;
  }
  console.log("User connected:", socket.id);

  let currentDocId = null;
  let ydoc = new Y.Doc();

  socket.on("get-document", async (docId) => {
    currentDocId = docId;

    let doc = await Document.findOne({ docId });

    // 🚫 ACCESS CONTROL
    if (
      doc &&
      doc.ownerId.toString() !== socket.userId.toString() &&
      !doc.sharedWith
        ?.map(id => id.toString())
        .includes(socket.userId.toString())
    ) {
      socket.emit("access-denied");
      return;
    }

    socket.join(docId);

    //let doc = await Document.findOne({ docId });

    if (doc?.data) {
      Y.applyUpdate(ydoc, doc.data);
    }

    socket.emit("document-title", doc?.title || "Untitled Document");
    socket.emit("load-document", Y.encodeStateAsUpdate(ydoc));
  });

  socket.on("update-title", async (title) => {
    if (!currentDocId) return;

    await Document.findOneAndUpdate(
      { docId: currentDocId },
      {
        data: Buffer.from(Y.encodeStateAsUpdate(ydoc)),
        title: title,          // ✅ THIS WAS MISSING
        $setOnInsert: { ownerId: socket.userId },
      },
      { upsert: true }
    );
  });

  socket.on("send-update", async (update) => {
    if (!currentDocId) return;

    Y.applyUpdate(ydoc, new Uint8Array(update));

    socket.to(currentDocId).emit("receive-update", update);

    await Document.findOneAndUpdate(
      { docId: currentDocId },
      { 
        data: Buffer.from(Y.encodeStateAsUpdate(ydoc)),
        $setOnInsert: { ownerId: socket.userId } },
      { upsert: true }
    );
  });

  socket.on("send-awareness", (update) => {
    if (!currentDocId) return;

    socket.to(currentDocId).emit("receive-awareness", update);
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});

app.post("/signup", async (req, res) => {
  const { email, password } = req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    return res.status(400).json({ error: "User already exists" });
  }

  const hashed = await bcrypt.hash(password, 10);

  const user = await User.create({ email, password: hashed });

  res.json(user);
});

app.post("/login", async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: "All fields required" });
  }

  const user = await User.findOne({ email });
  if (!user) {
    return res.status(400).json({error: "User not found"});
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    return res.status(400).json({error: "Wrong password"});
  }

  const token = jwt.sign({ id: user._id }, SECRET);

  res.json({ token });
});

app.get("/documents", async (req, res) => {

  const token = req.headers.authorization?.split(" ")[1];

  try {
    const decoded = jwt.verify(token, SECRET);

    const docs = await Document.find(
      { 
        $or: [
          { ownerId: decoded.id },
          { sharedWith: decoded.id }
        ]
      },
      "docId title"
    ).sort({ _id: -1 });

    res.json(docs);
  } catch (err) {
    res.status(401).json({ error: "Unauthorized" });
  }
});

app.post("/share", async (req, res) => {
  const { docId, email } = req.body;

  const token = req.headers.authorization?.split(" ")[1];

  try {
    const decoded = jwt.verify(token, SECRET);

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const doc = await Document.findOne({ docId });
    if (!doc) {
      return res.status(404).json({ error: "Document not found" });
    }

    // 🚫 only owner can share
    if (doc.ownerId.toString() !== decoded.id.toString()) {
      return res.status(403).json({ error: "Not allowed" });
    }

    const userId = user._id.toString();

    if (!doc.sharedWith.map(id => id.toString()).includes(userId)) {
      doc.sharedWith.push(userId);
      await doc.save();
    }

    res.json({ message: "Shared successfully" });

  } catch (err) {
    res.status(401).json({ error: "Unauthorized" });
  }
});

server.listen(3001, () => {
  console.log("Server running on port 3001");
});