const STORAGE = { projects: "devmateProjects", snippets: "devmateSnippets", chat: "devmateChat", theme: "devmateTheme" };
const readStorage = (key) => { try { return JSON.parse(localStorage.getItem(key)) ?? []; } catch { return []; } };
const saveStorage = (key, value) => localStorage.setItem(key, JSON.stringify(value));
let projects = readStorage(STORAGE.projects), snippets = readStorage(STORAGE.snippets), chatHistory = readStorage(STORAGE.chat);
const $ = (id) => document.getElementById(id);
const makeId = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;
const safeText = (value) => String(value ?? "");
const AI_SETUP_PENDING_MESSAGE = "AI Assistant setup is pending. Hosted AI configuration is required.";
let aiConfiguration = "unknown";

function updateStats() {
  const userMessages = chatHistory.filter(m => m.role === "user").length;
  [ ["projectCount", projects.length], ["snippetCount", snippets.length], ["messageCount", userMessages], ["analyticsProjects", projects.length], ["analyticsSnippets", snippets.length], ["analyticsMessages", userMessages] ].forEach(([id, value]) => { if ($(id)) $(id).textContent = value; });
}
function statusBadge(status) { const el = document.createElement("span"); el.className = `status-badge status-${String(status || "Planned").toLowerCase().replaceAll(" ", "-")}`; el.textContent = status || "Planned"; return el; }
function projectCard(project) {
  const card = document.createElement("article"); card.className = "project-card";
  const title = document.createElement("h3"); title.textContent = project.name;
  const description = document.createElement("p"); description.textContent = project.description;
  const tech = document.createElement("span"); tech.className = "tech-label"; tech.textContent = project.technology;
  const status = statusBadge(project.status);
  const actions = document.createElement("div"); actions.className = "card-actions";
  const edit = document.createElement("button"); edit.className = "secondary"; edit.textContent = "Edit"; edit.addEventListener("click", () => showModal(project.id));
  const remove = document.createElement("button"); remove.className = "delete-btn"; remove.textContent = "Delete";
  remove.addEventListener("click", () => { if (!confirm(`Delete “${project.name}”?`)) return; projects = projects.filter(p => p.id !== project.id); saveStorage(STORAGE.projects, projects); renderProjects(); });
  actions.append(edit, remove); card.append(title, description, tech, status, actions); return card;
}
function renderProjects() {
  const recent = $("projectGrid"), all = $("allProjectGrid"); recent.replaceChildren(); all.replaceChildren();
  [...projects].slice(-3).reverse().forEach(p => recent.append(projectCard(p)));
  const term = ($("projectSearch")?.value || "").toLowerCase(); const filter = $("projectStatusFilter")?.value || "all";
  const filtered = [...projects].reverse().filter(p => `${p.name} ${p.description} ${p.technology}`.toLowerCase().includes(term) && (filter === "all" || (p.status || "Planned") === filter));
  filtered.forEach(p => all.append(projectCard(p)));
  $("emptyProjects").hidden = projects.length > 0; $("emptyAllProjects").hidden = filtered.length > 0;
  updateStats();
}
const modal = $("projectModal"); let editingProjectId = null;
function showModal(id = null) {
  editingProjectId = id; const project = projects.find(p => p.id === id);
  $("projectModalTitle").textContent = project ? "Edit Project" : "Create New Project";
  $("projectName").value = project?.name || ""; $("projectDescription").value = project?.description || ""; $("projectTech").value = project?.technology || ""; $("projectStatus").value = project?.status || "In Progress";
  modal.classList.add("visible"); modal.setAttribute("aria-hidden", "false"); $("projectName").focus();
}
function hideModal() { modal.classList.remove("visible"); modal.setAttribute("aria-hidden", "true"); $("projectForm").reset(); editingProjectId = null; }
$("newProjectBtn").addEventListener("click", () => showModal()); $("newProjectBtn2").addEventListener("click", () => showModal()); $("closeModal").addEventListener("click", hideModal); $("cancelModal").addEventListener("click", hideModal);
modal.addEventListener("click", e => { if (e.target === modal) hideModal(); });
$("projectForm").addEventListener("submit", e => {
  e.preventDefault(); const values = { name: $("projectName").value.trim(), description: $("projectDescription").value.trim(), technology: $("projectTech").value.trim(), status: $("projectStatus").value };
  if (editingProjectId) projects = projects.map(p => p.id === editingProjectId ? { ...p, ...values } : p); else projects.push({ id: makeId(), ...values, createdAt: new Date().toISOString() });
  saveStorage(STORAGE.projects, projects); renderProjects(); hideModal();
});
$("projectSearch").addEventListener("input", renderProjects); $("projectStatusFilter").addEventListener("change", renderProjects);

function renderSnippets() {
  const grid = $("snippetGrid"); grid.replaceChildren(); const term = $("snippetSearch").value.toLowerCase(), language = $("snippetLanguageFilter").value;
  const filtered = [...snippets].reverse().filter(s => `${s.title} ${s.language} ${s.code}`.toLowerCase().includes(term) && (language === "all" || s.language === language));
  filtered.forEach(snippet => {
    const card = document.createElement("article"); card.className = "project-card snippet-card";
    const title = document.createElement("h3"); title.textContent = snippet.title; const lang = statusBadge(snippet.language); lang.className = "status-badge";
    const pre = document.createElement("pre"), code = document.createElement("code"); code.textContent = snippet.code; pre.append(code);
    const actions = document.createElement("div"); actions.className = "card-actions";
    const copy = document.createElement("button"); copy.className = "secondary"; copy.textContent = "Copy Code";
    copy.addEventListener("click", async () => { try { await navigator.clipboard.writeText(snippet.code); copy.textContent = "Copied!"; } catch { alert("Clipboard access is unavailable. Select and copy the code manually."); } setTimeout(() => copy.textContent = "Copy Code", 1400); });
    const remove = document.createElement("button"); remove.className = "delete-btn"; remove.textContent = "Delete"; remove.addEventListener("click", () => { if (!confirm(`Delete snippet “${snippet.title}”?`)) return; snippets = snippets.filter(s => s.id !== snippet.id); saveStorage(STORAGE.snippets, snippets); renderSnippets(); });
    actions.append(copy, remove); card.append(title, lang, pre, actions); grid.append(card);
  });
  $("emptySnippets").hidden = filtered.length > 0; updateStats();
}
$("addSnippetBtn").addEventListener("click", () => { $("snippetForm").hidden = false; $("snippetTitle").focus(); });
$("cancelSnippetBtn").addEventListener("click", () => { $("snippetForm").reset(); $("snippetForm").hidden = true; });
$("snippetForm").addEventListener("submit", e => { e.preventDefault(); snippets.push({ id: makeId(), title: $("snippetTitle").value.trim(), language: $("snippetLanguage").value, code: $("snippetCode").value, createdAt: new Date().toISOString() }); saveStorage(STORAGE.snippets, snippets); renderSnippets(); $("snippetForm").reset(); $("snippetForm").hidden = true; });
$("snippetSearch").addEventListener("input", renderSnippets); $("snippetLanguageFilter").addEventListener("change", renderSnippets);

function addChatBubble(role, content) { const bubble = document.createElement("div"); bubble.className = role === "user" ? "user-message" : "ai-message"; bubble.textContent = content; $("chatContainer").append(bubble); $("chatContainer").scrollTop = $("chatContainer").scrollHeight; return bubble; }
function renderChat() { $("chatContainer").replaceChildren(); if (!chatHistory.length) addChatBubble("assistant", "Hello! I'm DevMate AI. Ask me about programming, code or debugging. Choose an example prompt above to get started."); else chatHistory.forEach(m => addChatBubble(m.role, m.content)); updateStats(); }
async function checkBackend() { const status = $("serverStatus"); try { const response = await fetch(`${API_BASE}/health`); if (!response.ok) throw new Error("status unavailable"); const data = await response.json(); aiConfiguration = data.ai_configured === true ? "configured" : "missing"; status.textContent = aiConfiguration === "configured" ? "Hosted AI settings are present. Provider availability has not been tested." : AI_SETUP_PENDING_MESSAGE; status.className = aiConfiguration === "configured" ? "server-status" : "server-status offline"; } catch { aiConfiguration = "unknown"; status.textContent = "AI Assistant status is unavailable. Please try again later."; status.className = "server-status offline"; } }
async function sendMessage(event) {
  event.preventDefault(); const input = $("chatInput"), message = input.value.trim(); if (!message) return;
  if (aiConfiguration === "unknown") await checkBackend();
  if (aiConfiguration === "missing") { addChatBubble("assistant", AI_SETUP_PENDING_MESSAGE); return; }
  input.value = ""; chatHistory.push({ role: "user", content: message }); saveStorage(STORAGE.chat, chatHistory); renderChat(); const loading = addChatBubble("assistant", "DevMate is thinking..."); $("sendChatBtn").disabled = true;
  try { const history = chatHistory.slice(0, -1).slice(-12); const response = await fetch(`${API_BASE}/chat`, { credentials: "include", method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message, history }) }); const data = await response.json(); if (!response.ok) { const error = new Error(data.error || "AI Assistant is temporarily unavailable. Please try again later."); error.status = response.status; throw error; } loading.textContent = data.reply || "The AI returned an empty response."; chatHistory.push({ role: "assistant", content: loading.textContent }); saveStorage(STORAGE.chat, chatHistory); }
  catch (error) { loading.textContent = error.message === AI_SETUP_PENDING_MESSAGE ? AI_SETUP_PENDING_MESSAGE : error.status === 401 ? "Please log in to use AI Assistant." : "AI Assistant is temporarily unavailable. Please try again later."; }
  finally { $("sendChatBtn").disabled = false; $("chatContainer").scrollTop = $("chatContainer").scrollHeight; updateStats(); }
}
$("chatForm").addEventListener("submit", sendMessage);
$("clearChatBtn").addEventListener("click", () => { if (!confirm("Clear your saved conversation?")) return; chatHistory = []; saveStorage(STORAGE.chat, chatHistory); renderChat(); });
$("exportChatBtn").addEventListener("click", () => { const transcript = chatHistory.map(m => `${m.role === "user" ? "You" : "DevMate"}:\n${m.content}`).join("\n\n"); if (!transcript) { alert("There is no conversation to export yet."); return; } const blob = new Blob([transcript], { type: "text/plain" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "DevMate-chat.txt"; a.click(); URL.revokeObjectURL(url); });
document.querySelectorAll(".prompt-chip").forEach(button => button.addEventListener("click", () => { $("chatInput").value = button.textContent; $("chatInput").focus(); }));

const sectionLinks = [...document.querySelectorAll("[data-section]")];
function showSection(target) {
  const selected = document.getElementById(target);
  const section = selected?.classList.contains("page-section") ? selected : document.getElementById("dashboard");
  document.querySelectorAll(".page-section").forEach(item => { item.hidden = item !== section; });
  sectionLinks.forEach(link => link.classList.toggle("active", link.dataset.section === section.id));
  if (window.location.hash !== `#${section.id}`) history.replaceState(null, "", `#${section.id}`);
  window.scrollTo({ top: 0, behavior: "smooth" });
}
sectionLinks.forEach(link => link.addEventListener("click", event => { event.preventDefault(); const target = link.dataset.section; if (window.location.hash !== `#${target}`) history.pushState(null, "", `#${target}`); showSection(target); }));
window.addEventListener("hashchange", () => showSection(window.location.hash.slice(1) || "dashboard"));
window.addEventListener("popstate", () => showSection(window.location.hash.slice(1) || "dashboard"));
showSection(window.location.hash.slice(1) || "dashboard");
$("workspaceSearch").addEventListener("input", event => { const term = event.target.value.toLowerCase(); document.querySelectorAll(".project-card").forEach(card => card.hidden = !card.textContent.toLowerCase().includes(term)); });
function setTheme(theme) { document.body.dataset.theme = theme; document.documentElement.style.colorScheme = theme; $("themeToggle").textContent = theme === "light" ? "☾ Dark" : "☀ Light"; localStorage.setItem(STORAGE.theme, theme); }
$("themeToggle").addEventListener("click", () => setTheme(document.body.dataset.theme === "light" ? "dark" : "light")); setTheme(localStorage.getItem(STORAGE.theme) || "dark");
renderProjects(); renderSnippets(); renderChat(); checkBackend();
