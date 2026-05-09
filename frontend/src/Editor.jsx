import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Quill from "quill";
import "quill/dist/quill.snow.css";
import * as Y from "yjs";
import { QuillBinding } from "y-quill";
import { io } from "socket.io-client";
import { useParams } from "react-router-dom";
import { Awareness } from "y-protocols/awareness";
import * as awarenessProtocol from "y-protocols/awareness";
import QuillCursors from "quill-cursors";

Quill.register("modules/cursors", QuillCursors);

function Editor() {
  const socketRef = useRef(null);
  const editorRef = useRef(null);
  const { id } = useParams(); // ✅ get doc id
  
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState("Saved");
  const saveTimeout = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
  if (!editorRef.current) return;

  socketRef.current = io("http://localhost:3001", {
    auth: {
      token: localStorage.getItem("token"),
    },
  });

  const socket = socketRef.current;

  const ydoc = new Y.Doc();
  const ytext = ydoc.getText("quill");
  const awareness = new Awareness(ydoc);

  const quill = new Quill(editorRef.current, {
    theme: "snow",
    modules: { cursors: true },
  });

  const binding = new QuillBinding(ytext, quill, awareness);

  // identity
  awareness.setLocalStateField("user", {
    name: "User-" + Math.floor(Math.random() * 1000),
    color: "#" + Math.floor(Math.random() * 16777215).toString(16),
  });

  // 🟢 LOAD TITLE
  socket.on("document-title", setTitle);

  // 🔴 REQUEST DOCUMENT
  socket.emit("get-document", id);

  // 🟢 LOAD DOC
  socket.once("load-document", (update) => {
    Y.applyUpdate(ydoc, new Uint8Array(update));
  });

  // ✅ SAVE STATUS
  socket.on("saved", () => {
    setStatus("Saved");
  });

  // 🔄 SEND UPDATE
  ydoc.on("update", (update) => {
    // send immediately (CRITICAL)
    socket.emit("send-update", Array.from(update));

    // UI debounce only
    setStatus("Saving...");

    if (saveTimeout.current) {
      clearTimeout(saveTimeout.current);
    }

    saveTimeout.current = setTimeout(() => {
      setStatus("Saved");
    }, 500);
  });

  // 🔄 RECEIVE UPDATE
  socket.on("receive-update", (update) => {
    Y.applyUpdate(ydoc, new Uint8Array(update));
  });

  socket.on("access-denied", () => {
    alert("You do not have access to this document");
    navigate("/");
  });

  // 🟣 AWARENESS
  awareness.on("update", ({ added, updated, removed }) => {
    const changed = added.concat(updated, removed);
    const update = awarenessProtocol.encodeAwarenessUpdate(awareness, changed);
    socket.emit("send-awareness", Array.from(update));
  });

  socket.on("receive-awareness", (update) => {
    awarenessProtocol.applyAwarenessUpdate(
      awareness,
      new Uint8Array(update)
    );
  });



  // 🔥 CLEANUP
  return () => {
    socketRef.current.disconnect();   // VERY IMPORTANT

    socket.off("receive-update");
    socket.off("receive-awareness");
    socket.off("document-title");
    socket.off("saved");

    binding.destroy();
    ydoc.destroy();
    //editorRef.current.innerHTML = "";
  };
}, [id]);

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900 text-gray-800 dark:text-white p-6">
      <div className="min-h-screen p-6">

        {/* Top Bar */}
        <div className="flex justify-between items-center mb-4">
          <button
            onClick={() => navigate("/")}
            className="text-blue-500 hover:underline"
          >
            ← Back
          </button>

          <p className="text-sm text-gray-500">{status}</p>
        </div>

        {/* Title */}
        <input
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            socketRef.current.emit("update-title", e.target.value);
          }}
          className="w-full p-3 border rounded-xl mb-4 dark:bg-gray-700 dark:border-gray-600"
        />

        {/* Share */}
        <input
          placeholder="Share via email (press Enter)"
          className="w-full p-3 border rounded-xl mb-4 dark:bg-gray-700 dark:border-gray-600"
          onKeyDown={async (e) => {
                  if (e.key === "Enter") {
                    const res = await fetch("http://localhost:3001/share", {
                      method: "POST",
                      headers: {
                        "Content-Type": "application/json",
                        Authorization: "Bearer " + localStorage.getItem("token"),
                      },
                      body: JSON.stringify({
                        docId: id,
                        email: e.target.value,
                      }),
                    });

                    const data = await res.json();

                    if (!res.ok) {
                      alert(data.error || "Share failed");
                      return;
                    }

                    alert("Shared successfully!");
                    e.target.value = "";
                  }
                }}
        />

        {/* Editor Box */}
        <div className="bg-white dark:bg-gray-800 p-5 rounded-2xl shadow-md hover:shadow-lg cursor-pointer transition">
          <div ref={editorRef}></div>
        </div>

      </div>
    </div>
  );
}

export default Editor;