import React from "react";

import { useState, useEffect } from "react";
import { createCurriculum, listCurriculum } from "../api/api";

export default function CurriculumManager() {
  const [subject, setSubject] = useState("");
  const [module, setModule] = useState("");
  const [description, setDescription] = useState("");
  const [curriculum, setCurriculum] = useState([]);

  const handleAdd = async () => {
    await createCurriculum(subject, module, description);
    alert("Curriculum added!");
    fetchCurriculum();
  };

  const fetchCurriculum = async () => {
    const res = await listCurriculum();
    setCurriculum(res.data);
  };

  useEffect(() => {
    fetchCurriculum();
  }, []);

  return (
    <div>
      <h2>Curriculum Management</h2>
      <input placeholder="Subject" value={subject} onChange={e => setSubject(e.target.value)} />
      <input placeholder="Module" value={module} onChange={e => setModule(e.target.value)} />
      <textarea placeholder="Description" value={description} onChange={e => setDescription(e.target.value)} />
      <button onClick={handleAdd}>Add Curriculum</button>

      <h3>Existing Curriculum</h3>
      <ul>
        {curriculum.map(item => (
          <li key={item.id}>
            <strong>{item.subject}</strong> - {item.module}
            <p>{item.description}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
