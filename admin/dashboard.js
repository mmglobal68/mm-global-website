
import { loginAdmin, logoutAdmin } from "./auth.js";
import {
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
} from "../supabase-config.js";

let session = null;
let generation = 0;

const $ = id => document.getElementById(id);
const main = document.querySelector("main");
const sidebar = document.querySelector("aside");

main.style.display = "none";
sidebar.style.display = "none";

const login = document.createElement("div");

login.style.cssText = `
  position:fixed;
  inset:0;
  background:#f5f6f9;
  display:grid;
  place-items:center;
  padding:20px;
  z-index:999;
`;

login.innerHTML = `
  <form id="adminLogin" style="
    background:white;
    padding:35px;
    border-radius:18px;
    width:100%;
    max-width:400px;
    box-shadow:0 15px 50px #0a1f4420;
  ">
    <img src="../logo.png" width="65" alt="MM Global">
    <h2 style="color:#0a1f44">MM GLOBAL</h2>
    <p>Administration Portal</p>

    <label for="adminEmail">Email address</label>
    <input id="adminEmail" type="email"
      autocomplete="username" required
      style="width:100%;margin:10px 0 20px">

    <label for="adminPassword">Password</label>
    <input id="adminPassword" type="password"
      autocomplete="current-password" required
      style="width:100%;margin:10px 0 20px">

    <button type="submit" style="
      width:100%;
      padding:14px;
      background:#0a1f44;
      color:white;
      border:0;
      border-radius:8px;
    ">Sign In</button>

    <p id="loginMessage" role="alert"></p>
  </form>
`;

document.body.appendChild(login);

const modules = {
  "Enrollments": "mm_enrollments",
  "Contact inbox": "mm_contacts",
  "Service inquiries": "mm_service_inquiries"
};

async function request(path, options = {}) {
  if (!session) throw new Error("Please sign in.");

  const response = await fetch(
    `${SUPABASE_URL}/rest/v1/${path}`,
    {
      ...options,
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${session.access_token}`,
        ...options.headers
      }
    }
  );

  if (!response.ok) {
    throw new Error("Database request failed.");
  }

  return response;
}

async function loadRecords(title) {
  const version = ++generation;
  const table = modules[title];

  if (!table || !session) return;

  $("rows").replaceChildren();
  $("columns").replaceChildren();
  $("empty").textContent = "Loading records...";

  try {
    const response = await request(
      `${table}?select=*&order=created_at.desc&limit=100`
    );

    const records = await response.json();

    if (version !== generation || !session) return;

    const columns = [
      "full_name",
      "email",
      "phone",
      title === "Enrollments" ? "course" :
      title === "Service inquiries" ? "service" : "subject",
      ...(title === "Enrollments" ? [] : ["message"]),
      "status",
      "created_at"
    ];

    for (const column of columns) {
      const th = document.createElement("th");
      th.textContent = column.replaceAll("_", " ");
      $("columns").appendChild(th);
    }

    for (const record of records) {
      const row = document.createElement("tr");

      for (const column of columns) {
        const td = document.createElement("td");
        td.textContent = record[column] ?? "—";
        row.appendChild(td);
      }

      $("rows").appendChild(row);
    }

    $("empty").textContent = records.length
      ? `Showing ${records.length} latest records`
      : "No submissions received yet.";

  } catch (error) {
    if (version === generation) {
      $("empty").textContent =
        "Unable to load records. Please sign in again.";
    }
  }
}

async function loadOverview() {
  const version = generation;
  const cards = $("cards").children;

  try {
    const tables = Object.values(modules);

    for (let i = 0; i < tables.length; i++) {
      const response = await request(
        `${tables[i]}?select=id&limit=1`,
        { headers: { Prefer: "count=exact" } }
      );

      if (!session || version !== generation) return;

      const range = response.headers.get("content-range");
      const count = range?.split("/").pop();

      cards[i].querySelector("strong").textContent =
        count && count !== "*" ? count : "—";
    }
  } catch {
    if (session && version === generation) {
      $("empty").textContent = "Unable to load totals.";
    }
  }
}

$("adminLogin").addEventListener("submit", async event => {
  event.preventDefault();

  const button = event.currentTarget.querySelector("button");
  button.disabled = true;
  $("loginMessage").textContent = "Signing in...";

  try {
    session = await loginAdmin(
      $("adminEmail").value.trim(),
      $("adminPassword").value
    );

    $("adminPassword").value = "";
    $("loginMessage").textContent = "";

    login.style.display = "none";
    main.style.display = "";
    sidebar.style.display = "";

    document.querySelector(".notice").textContent =
      "MM Global Management Portal — Authorized Admin";

    document.querySelector(".tag").textContent =
      "Admin session";

    document.querySelector("#nav button").click();

  } catch {
    session = null;
    $("adminPassword").value = "";
    $("loginMessage").textContent =
      "Login failed or admin access denied.";
  } finally {
    button.disabled = false;
  }
});

for (const button of document.querySelectorAll("#nav button")) {
  button.addEventListener("click", () => {
    generation++;

    if (!session) return;

    if (button.textContent === "Overview") {
      loadOverview();
    } else {
      loadRecords(button.textContent);
    }
  });
}

const logout = document.createElement("button");
logout.textContent = "Logout";

logout.style.cssText = `
  padding:10px 20px;
  background:#0a1f44;
  color:white;
  border:0;
  border-radius:8px;
`;

logout.onclick = async () => {
  const previousSession = session;
  session = null;
  generation++;

  $("rows").replaceChildren();
  $("columns").replaceChildren();

  for (const card of $("cards").children) {
    card.querySelector("strong").textContent = "—";
  }

  main.style.display = "none";
  sidebar.style.display = "none";
  login.style.display = "grid";

  if (previousSession) {
    try {
      await logoutAdmin(previousSession);
    } catch {
      $("loginMessage").textContent =
        "Local session cleared. Server logout could not be verified.";
    }
  }
};

document.querySelector("main header").appendChild(logout);
