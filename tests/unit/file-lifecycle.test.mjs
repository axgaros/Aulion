import assert from "node:assert/strict";
import test from "node:test";

import { createFileLifecycle } from "../../panel/js/file-lifecycle.js";

function image(name = "synthetic.png", size = 4, type = "image/png") {
  const blob = new Blob([new Uint8Array(size)], { type });
  Object.defineProperty(blob, "name", { value: name });
  return blob;
}

test("acepta varias imágenes, conserva sólo metadatos y exige consentimiento", async () => {
  const uploaded = [];
  const lifecycle = createFileLifecycle({
    putFile: async (file) => {
      uploaded.push(file.name);
      return `host-${uploaded.length}`;
    },
    now: () => "2026-12-11T20:00:00.000Z",
  });

  const added = await lifecycle.addFiles(
    [image("one.png"), image("two.jpg", 5, "image/jpeg")],
    { evaluationId: "eval-1", requestId: "request-1" },
  );
  assert.equal(added.ok, true);
  assert.equal(added.entries.length, 2);
  assert.equal(JSON.stringify(lifecycle.snapshotRecords()).includes("blob"), false);

  const storeWithoutConsent = await lifecycle.storeConsented();
  assert.equal(storeWithoutConsent.ok, false);
  assert.equal(storeWithoutConsent.code, "consent_required");
  assert.equal(uploaded.length, 0);

  lifecycle.setConsent(added.added, "evaluación sintética");
  const stored = await lifecycle.storeConsented();
  assert.equal(stored.ok, true);
  assert.deepEqual(uploaded, ["one.png", "two.jpg"]);
  assert.deepEqual(
    lifecycle.list().map((entry) => entry.state),
    ["stored", "stored"],
  );
});

test("rechaza formato, tamaño y exceso de archivos sin modificar la cola", async () => {
  const lifecycle = createFileLifecycle({
    maxFiles: 1,
    maxBytes: 8,
  });
  const rejected = await lifecycle.addFiles(image("doc.pdf", 4, "application/pdf"));
  assert.equal(rejected.ok, false);
  assert.equal(rejected.code, "invalid_file");
  assert.equal(lifecycle.list().length, 0);

  assert.equal((await lifecycle.addFiles(image("ok.png", 4))).ok, true);
  const overLimit = await lifecycle.addFiles(image("second.png", 4));
  assert.equal(overLimit.code, "limit_exceeded");

  const oversized = createFileLifecycle({ maxBytes: 2 });
  assert.equal((await oversized.addFiles(image("big.png", 3))).code, "invalid_file");
});

test("retirar una selección local no llama al host; eliminar almacenada exige confirmación", async () => {
  const removals = [];
  const lifecycle = createFileLifecycle({
    putFile: async () => "host-file-1",
    removeFile: async (fileId) => {
      removals.push(fileId);
      return true;
    },
  });

  const added = await lifecycle.addFiles(image("local.png"));
  const localRemoved = await lifecycle.remove(added.added[0]);
  assert.equal(localRemoved.ok, true);
  assert.equal(removals.length, 0);

  const storedAdded = await lifecycle.addFiles(image("stored.png"));
  lifecycle.setConsent(storedAdded.added);
  await lifecycle.storeConsented();
  const storedRemoved = await lifecycle.remove(storedAdded.added[0]);
  assert.equal(storedRemoved.ok, true);
  assert.deepEqual(removals, ["host-file-1"]);
  assert.equal(storedRemoved.entry.state, "removed");
  assert.ok(storedRemoved.entry.removedAt);
});

test("un fallo de files.remove conserva la referencia y no finge borrado", async () => {
  const lifecycle = createFileLifecycle({
    putFile: async () => "host-file-2",
    removeFile: async () => false,
  });
  const added = await lifecycle.addFiles(image("keep.png"));
  lifecycle.setConsent(added.added);
  await lifecycle.storeConsented();
  const result = await lifecycle.remove(added.added[0]);

  assert.equal(result.ok, false);
  assert.equal(result.code, "host_remove_failed");
  assert.equal(lifecycle.get(added.added[0]).state, "stored");
  assert.equal(lifecycle.get(added.added[0]).fileId, "host-file-2");
});

test("restaura metadatos después de recargar sin recuperar blobs", () => {
  const source = createFileLifecycle();
  const restored = createFileLifecycle();
  const result = restored.restore([
    {
      id: "evidence-1",
      evaluationId: "eval-1",
      fileId: "host-1",
      name: "hoja.png",
      mimeType: "image/png",
      sizeBytes: 12,
      state: "offered",
      consent: { granted: true, scope: "local", grantedAt: "2026-12-11" },
    },
  ]);
  assert.equal(result.ok, true);
  assert.equal(restored.get("evidence-1").state, "offered");
  assert.equal(JSON.stringify(restored.snapshotRecords()).includes("blob"), false);
  assert.equal(source.list().length, 0);
});
