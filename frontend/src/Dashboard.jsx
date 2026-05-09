import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { v4 as uuid } from "uuid";

function Dashboard() {
  const [docs, setDocs] = useState([]);
  const navigate = useNavigate();
  const [dark, setDark] = useState(
    localStorage.getItem("theme") === "dark"
  );

  useEffect(() => {
    fetch("http://localhost:3001/documents", {
      headers: {
        Authorization: "Bearer " + localStorage.getItem("token"),
      },
    })
      .then((res) => res.json())
      .then((data) => setDocs(data))
      .catch((err) => console.error(err));
  }, []);

  useEffect(() => {
    if (dark) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  }, [dark]);

  const createNewDoc = () => {
    const id = uuid();
    navigate(`/documents/${id}`);
  };

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900 text-gray-800 dark:text-white p-6">
      <div className="min-h-screen p-6">

        {/* Header */}
        <div className="flex justify-between items-center mb-8">
  
          <h1 className="text-3xl font-bold flex items-center gap-2">
            📄 Documents
          </h1>

          <div className="flex gap-4">
    
            <button
              onClick={() => {
                localStorage.removeItem("token");
                window.location.href = "/login";
              }}
              className="bg-red-500 text-white px-4 py-2 rounded-lg hover:bg-red-600"
            >
              Logout
            </button>

            <button
              onClick={() => setDark(!dark)}
              className="bg-gray-800 text-white px-4 py-2 rounded-lg"
            >
              {dark ? "☀️ Light" : "🌙 Dark"}
            </button>

          </div>
        </div>

        {/* New Doc Button */}
        <button
          onClick={createNewDoc}
          className="bg-indigo-500 text-white px-5 py-2 rounded-xl mb-6 hover:bg-indigo-600"
        >
          ➕ New Document
        </button>

        {/* Docs Grid */}
        <div className="space-y-4">
          {docs.map((doc) => (
            <div
              key={doc.docId}
              onClick={() => navigate(`/documents/${doc.docId}`)}
              className="bg-white dark:bg-gray-700 p-5 rounded-2xl shadow-md hover:shadow-lg cursor-pointer transition"
            >
              <h2 className="font-semibold text-lg mb-2">
                {doc.title}
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-300 truncate">
                {doc.docId}
              </p>
            </div>
          ))}
        </div>

      </div>
    </div>
  );
}

export default Dashboard;