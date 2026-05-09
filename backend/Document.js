const mongoose = require("./db");

const DocumentSchema = new mongoose.Schema({
  docId: String,
  data: Buffer,
  title: {
    type: String,
    default: "Untitled Document",
  },
  //userId: String,
  ownerId : String,
  sharedWith: [String],
});

module.exports = mongoose.model("Document", DocumentSchema);