import assert from "node:assert/strict";
import test from "node:test";

import {
  getAvailableProfileLevels,
  getProfileLevels,
  resolvePreferredOrganization,
} from "../../panel/js/ui.js";

test("R6 reconoce sólo los cuatro niveles educativos admitidos", () => {
  assert.deepEqual(
    getProfileLevels({
      levels: ["preschool", "primary", "secondary", "high_school", "university", "posgrado"],
    }),
    ["preschool", "primary", "secondary", "high_school"],
  );
  assert.deepEqual(getProfileLevels({ level: "high_school" }), ["high_school"]);
});

test("R6 deriva una organización docente coherente cuando no hay preferencia explícita", () => {
  assert.equal(
    resolvePreferredOrganization({ levels: ["preschool", "primary"] }),
    "groups_first",
  );
  assert.equal(
    resolvePreferredOrganization({ levels: ["high_school"] }),
    "subjects_first",
  );
  assert.equal(
    resolvePreferredOrganization({ levels: ["secondary"] }),
    "balanced",
  );
  assert.equal(
    resolvePreferredOrganization({ levels: ["primary", "high_school"] }),
    "balanced",
  );
});

test("R6 respeta la organización explícita del perfil multisnivel", () => {
  assert.equal(
    resolvePreferredOrganization({
      levels: ["primary", "high_school"],
      organization: "subjects_first",
    }),
    "subjects_first",
  );
  assert.equal(resolvePreferredOrganization({}), "");
});

test("R7 los selectores sólo admiten los niveles configurados en el perfil", () => {
  assert.deepEqual(
    getAvailableProfileLevels({ levels: ["primary"] }).map(
      (level) => level.value,
    ),
    ["primary"],
  );
  assert.deepEqual(
    getAvailableProfileLevels({
      levels: ["secondary", "high_school"],
    }).map((level) => level.value),
    ["secondary", "high_school"],
  );
  assert.deepEqual(getAvailableProfileLevels({}), []);
});
