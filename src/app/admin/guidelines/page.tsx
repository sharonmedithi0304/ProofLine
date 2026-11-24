"use client";

import { FormEvent, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Guideline, loadStore, saveStore } from "@/lib/proofline";

export default function GuidelinesPage() {
  const [items, setItems] = useState<Guideline[]>(() => loadStore().guidelines);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Brand voice");
  const [description, setDescription] = useState("");

  function add(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || !description.trim()) return;
    const store = loadStore();
    const item: Guideline = { id: `G-${Date.now().toString().slice(-4)}`, title: title.trim(), category, description: description.trim(), status: "Active", version: "v1.0", updated: new Date().toISOString().slice(0, 10) };
    store.guidelines.unshift(item);
    saveStore(store);
    setItems(store.guidelines);
    setTitle(""); setDescription("");
  }
  function archive(id: string) {
    const store = loadStore();
    const item = store.guidelines.find((entry) => entry.id === id);
    if (item) item.status = item.status === "Active" ? "Archived" : "Active";
    saveStore(store); setItems(store.guidelines);
  }
  return (
    <AppShell role="admin" title="Brand guidelines">
      <div className="admin-manage-layout">
        <form className="data-panel form-panel" onSubmit={add}><p className="panel-kicker">New guideline</p><h2>Add governance rule</h2><label>Title<input value={title} onChange={(event) => setTitle(event.target.value)} /></label><label>Category<select value={category} onChange={(event) => setCategory(event.target.value)}><option>Brand voice</option><option>Terminology</option><option>Promotional claims</option><option>Accessibility</option><option>Visual identity</option></select></label><label>Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} /></label><button className="primary-action" type="submit">Add guideline</button></form>
        <section className="data-panel"><p className="panel-kicker">Configured rules</p><h2>{items.length} guidelines</h2>{items.map((item) => <article className="manage-row" key={item.id}><div><strong>{item.title}</strong><span>{item.category} · {item.version} · {item.status}</span><p>{item.description}</p></div><button type="button" onClick={() => archive(item.id)}>{item.status === "Active" ? "Archive" : "Activate"}</button></article>)}</section>
      </div>
    </AppShell>
  );
}
