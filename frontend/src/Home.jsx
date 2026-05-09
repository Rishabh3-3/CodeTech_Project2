import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { v4 as uuid } from "uuid";

function Home() {
  const navigate = useNavigate();

  useEffect(() => {
    const id = uuid();
    navigate(`/documents/${id}`);
  }, []);

  return <h2>Creating document...</h2>;
}

export default Home;