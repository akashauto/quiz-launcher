"use client";
import { useEffect, useState } from "react";
import { makeClient } from "../../lib/supabase";

const blank = () => ({ id: crypto.randomUUID(), body: "", choices: ["", "", "", ""], correct_index: 0, time_limit: 20 });

const css = `
.wrap{max-width:720px;margin:0 auto;padding:24px}
.wrap input,.wrap textarea{font:inherit;padding:10px;border:0;border-radius:8px;width:100%;box-sizing:border-box}
.wrap button{font:inherit;padding:8px 14px;border:0;border-radius:8px;cursor:pointer;margin:8px 8px 0 0}
.wrap .main{background:#fca311;font-weight:700}
.card{background:#1f3157;border-radius:12px;padding:16px;margin:16px 0}
.choice{display:flex;gap:10px;align-items:center;margin-top:8px}
.choice input[type=radio]{width:22px;height:22px;flex:none}
`;

export default function Host() {
  const [db, setDb] = useState(null);
  const [note, setNote] = useState("Checking your host link…");
  const [quizzes, setQuizzes] = useState([]);
  const [quiz, setQuiz] = useState(null);
  const [paste, setPaste] = useState("");

  useEffect(() => {
    window.addEventListener("hashchange", () => location.reload(), { once: true });
    const fromLink = new URLSearchParams(location.hash.slice(1)).get("key");
    if (fromLink) {
      localStorage.setItem("hostKey", fromLink);
      history.replaceState(null, "", location.pathname);
    }
    const key = localStorage.getItem("hostKey");
    if (!key) return setNote("Open your private host link to use this page.");
    const client = makeClient(key);
    client.rpc("is_host").then(({ data, error }) => {
      if (error) return setNote(error.message);
      if (!data) return setNote("That host key is not right. Open your host link again.");
      setDb(client);
      setNote("");
      loadList(client);
    });
  }, []);

  async function loadList(client = db) {
    const { data, error } = await client.from("quizzes").select("id, title").order("created_at", { ascending: false });
    if (error) return setNote(error.message);
    setQuizzes(data);
  }

  async function edit(item) {
    const { data, error } = await db.from("questions").select("*").eq("quiz_id", item.id).order("sort_order");
    if (error) return setNote(error.message);
    setNote("");
    setQuiz({ ...item, questions: data });
  }

  async function remove(item) {
    if (!confirm(`Delete "${item.title}"?`)) return;
    const { error } = await db.from("quizzes").delete().eq("id", item.id);
    if (error) return setNote(error.message);
    loadList();
  }

  const setQuestions = (questions) => setQuiz({ ...quiz, questions });
  const change = (i, patch) => setQuestions(quiz.questions.map((q, n) => (n === i ? { ...q, ...patch } : q)));

  function moveUp(i) {
    const list = [...quiz.questions];
    [list[i - 1], list[i]] = [list[i], list[i - 1]];
    setQuestions(list);
  }

  function importRows() {
    const rows = paste.split("\n").filter((r) => r.trim()).map((r) => r.split("\t").map((c) => c.trim()));
    const bad = rows.findIndex((r) => r.length < 6 || !/^[abcd]$/i.test(r[5]));
    if (bad >= 0) return setNote(`Row ${bad + 1} needs a question, four choices and the correct letter.`);
    const added = rows.map((r) => ({
      ...blank(), body: r[0], choices: r.slice(1, 5),
      correct_index: "ABCD".indexOf(r[5].toUpperCase()), time_limit: Number(r[6]) || 20,
    }));
    setQuestions([...quiz.questions.filter((q) => q.body), ...added]);
    setPaste("");
    setNote(`Added ${added.length} questions.`);
  }

  async function save() {
    const { id, title, questions } = quiz;
    if (!title.trim() || !questions.length) return setNote("Add a title and at least one question.");
    const bad = questions.findIndex((q) => !q.body.trim() || q.choices.some((c) => !c.trim()) ||
      !Number.isInteger(q.time_limit) || q.time_limit < 5 || q.time_limit > 120);
    if (bad >= 0) return setNote(`Check question ${bad + 1}: fill every box and use 5 to 120 seconds.`);
    const rows = questions.map((q, i) => ({
      id: q.id, quiz_id: id, sort_order: i, body: q.body.trim(),
      choices: q.choices.map((c) => c.trim()), correct_index: q.correct_index, time_limit: q.time_limit,
    }));
    let { error } = await db.from("quizzes").upsert({ id, title: title.trim() });
    if (!error) ({ error } = await db.from("questions").upsert(rows));
    if (!error) ({ error } = await db.from("questions").delete().eq("quiz_id", id)
      .not("id", "in", `(${rows.map((r) => r.id).join(",")})`));
    if (error) return setNote(error.message);
    setQuiz(null);
    setNote("Saved.");
    loadList();
  }

  return (
    <main className="wrap">
      <style>{css}</style>
      <h1>{quiz ? "Edit quiz" : "Your quizzes"}</h1>

      {db && !quiz && (
        <>
          <button className="main" onClick={() => { setNote(""); setQuiz({ id: crypto.randomUUID(), title: "", questions: [blank()] }); }}>New quiz</button>
          {quizzes.map((item) => (
            <div className="card" key={item.id}>
              <h2>{item.title}</h2>
              <button onClick={() => edit(item)}>Edit</button>
              <button onClick={() => remove(item)}>Delete</button>
            </div>
          ))}
        </>
      )}

      {quiz && (
        <>
          <input placeholder="Quiz title" value={quiz.title} onChange={(e) => setQuiz({ ...quiz, title: e.target.value })} />
          {quiz.questions.map((q, i) => (
            <div className="card" key={q.id}>
              <textarea placeholder={`Question ${i + 1}`} value={q.body} onChange={(e) => change(i, { body: e.target.value })} />
              {q.choices.map((c, n) => (
                <div className="choice" key={n}>
                  <input type="radio" aria-label={`Choice ${"ABCD"[n]} is correct`} name={q.id} checked={q.correct_index === n} onChange={() => change(i, { correct_index: n })} />
                  <input placeholder={`Choice ${"ABCD"[n]}`} value={c} onChange={(e) => change(i, { choices: q.choices.map((x, m) => (m === n ? e.target.value : x)) })} />
                </div>
              ))}
              <p>Seconds <input type="number" style={{ width: 90 }} value={q.time_limit} onChange={(e) => change(i, { time_limit: Number(e.target.value) })} /></p>
              <button disabled={i === 0} onClick={() => moveUp(i)}>Move up</button>
              <button onClick={() => setQuestions(quiz.questions.toSpliced(i + 1, 0, { ...q, id: crypto.randomUUID() }))}>Duplicate</button>
              <button onClick={() => setQuestions(quiz.questions.filter((_, n) => n !== i))}>Delete</button>
            </div>
          ))}
          <details>
            <summary>Import from a spreadsheet</summary>
            <p>Columns: question, A, B, C, D, correct letter, seconds (optional). Copy the rows without headings and paste them here.</p>
            <textarea rows="6" value={paste} onChange={(e) => setPaste(e.target.value)} />
            <button onClick={importRows}>Add these questions</button>
          </details>
          <button onClick={() => setQuestions([...quiz.questions, blank()])}>Add question</button>
          <button className="main" onClick={save}>Save quiz</button>
          <button onClick={() => { if (confirm("Leave without saving?")) { setQuiz(null); setNote(""); } }}>Back</button>
        </>
      )}

      <p role="status">{note}</p>
    </main>
  );
}
