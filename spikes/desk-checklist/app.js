const listEl = document.getElementById("items");
const emptyEl = document.getElementById("empty");

function render(items) {
  listEl.replaceChildren();

  for (const [index, item] of items.entries()) {
    const row = document.createElement("li");
    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    const text = document.createElement("span");

    checkbox.type = "checkbox";
    checkbox.checked = item.done;
    checkbox.dataset.index = String(index);
    checkbox.setAttribute("aria-label", item.text);
    text.textContent = item.text;

    label.append(checkbox, text);
    row.append(label);
    listEl.append(row);
  }

  emptyEl.hidden = items.length > 0;
}

deska.on("agent.action", async ({ callId, action, input }) => {
  const items = (await deska.storage.get("items")) ?? [];

  if (action === "read_items") {
    await deska.agent.respond(callId, { items });
    return;
  }

  const next = [...items, { text: input.text, done: false }];
  await deska.storage.set("items", next);
  render(next);
  await deska.agent.respond(callId, {
    ok: true,
    revision: String(next.length),
  });
});

listEl.addEventListener("change", async (event) => {
  const checkbox = event.target;

  if (!(checkbox instanceof HTMLInputElement) || checkbox.type !== "checkbox") {
    return;
  }

  try {
    const items = (await deska.storage.get("items")) ?? [];
    const index = Number(checkbox.dataset.index);

    if (!Number.isInteger(index) || index < 0 || index >= items.length) {
      render(items);
      return;
    }

    const next = items.map((item, itemIndex) =>
      itemIndex === index ? { ...item, done: checkbox.checked } : item,
    );

    await deska.storage.set("items", next);
    render(next);
  } catch (error) {
    console.warn("No se pudo actualizar el checklist:", error.code);
    render((await deska.storage.get("items")) ?? []);
  }
});

await deska.ready();
render((await deska.storage.get("items")) ?? []);
