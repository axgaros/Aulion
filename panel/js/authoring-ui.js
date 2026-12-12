import {buildMathFromParameters} from './activity-templates.js';
import {transformActivity,extractQuestionBank,buildAssessmentFromBank} from './activity-transformers.js';
import {practice,artwork} from './atelier.js';
const e=(d,t,c='',text)=>{const n=d.createElement(t);if(c)n.className=c;if(text!==undefined)n.textContent=text;return n;};
function button(d,label,fn,primary=false){const b=e(d,'button','',label);b.type='button';b.dataset.variant=primary?'primary':'quiet';b.addEventListener('click',fn);return b;}
function field(d,container,label,name,value,type='text',options=[]){const w=e(d,'label','form-field');w.append(e(d,'span','field-label',label));const input=e(d,type==='select'?'select':'input');input.name=name;if(type==='select'){for(const [id,title] of options){const o=e(d,'option','',title);o.value=id;input.append(o);}}else input.type=type;input.value=value;w.append(input);container.append(w);return input;}
function activeAuthoringGroups(w, subjectId) {
  const active = (w.academicLinks || []).filter((link) => link.state === 'active');
  if (!subjectId || active.length === 0) return w.groups;
  return w.groups.filter((group) => active.some(
    (link) => link.subjectId === subjectId && link.groupId === group.id,
  ));
}

function context(d, box, w, options = {}) {
  const academic = options.academicContext || {};
  const row = e(d, 'div', 'form-grid');
  const levels = (w.profile.levels || []).map((value) => [
    value,
    ({primary:'Primaria',preschool:'Preescolar',secondary:'Secundaria',high_school:'Media superior'})[value] || value,
  ]);
  const initialSubjectId = academic.subjectId || '';
  const initialGroupId = academic.groupId || '';
  const initialGroup = w.groups.find((group) => group.id === initialGroupId);
  const initialSubject = w.subjects.find((subject) => subject.id === initialSubjectId);
  const level = field(
    d, row, 'Nivel', 'level',
    initialGroup?.level || initialSubject?.level || (levels.length === 1 ? levels[0][0] : ''),
    'select', [['', 'Sin especificar'], ...levels],
  );
  const subject = field(
    d, row, 'Materia', 'subjectId', initialSubjectId, 'select',
    [['', 'Independiente'], ...w.subjects.map((item) => [item.id, item.name])],
  );
  const group = field(
    d, row, 'Grupo', 'groupId', initialGroupId, 'select',
    [['', 'Sin grupo'], ...activeAuthoringGroups(w, initialSubjectId).map((item) => [item.id, item.name])],
  );
  const rebuildGroups = () => {
    const current = group.value;
    group.replaceChildren();
    for (const [id, title] of [['', 'Sin grupo'], ...activeAuthoringGroups(w, subject.value).map((item) => [item.id, item.name])]) {
      const option = e(d, 'option', '', title);
      option.value = id;
      group.append(option);
    }
    group.value = [...group.options].some((option) => option.value === current) ? current : '';
    const selectedGroup = w.groups.find((item) => item.id === group.value);
    const selectedSubject = w.subjects.find((item) => item.id === subject.value);
    const inferred = selectedGroup?.level || selectedSubject?.level;
    if (inferred && [...level.options].some((option) => option.value === inferred)) level.value = inferred;
  };
  subject.addEventListener('change', rebuildGroups);
  group.addEventListener('change', rebuildGroups);
  rebuildGroups();
  const duration = field(d, row, 'Duración (min)', 'durationMinutes', 15, 'number');
  duration.min = 5;
  duration.max = 60;
  box.append(row);
  return () => Object.fromEntries(
    [...row.querySelectorAll('input,select')].map((node) => [
      node.name,
      node.type === 'number' ? Number(node.value) : node.value,
    ]),
  );
}

function preview(d, section, w, ports, generate, origin = {}, options = {}) {
  const output = e(d, 'div', 'r10-preview');
  const status = e(d, 'p', 'helper-copy');
  status.setAttribute('role', 'status');
  let result = null;
  const actions = e(d, 'div', 'form-actions');
  const settings = context(d, section, w, options);
  const create = button(d, 'Guardar propuesta para revisar', async () => {
    if (!result?.ok) return;
    create.disabled = true;
    try {
      const activity = result.activity;
      const response = await ports.onCreateLocalActivity({
        type: activity.type,
        title: activity.title,
        goal: activity.goal,
        instructions: activity.instructions,
        parameters: JSON.parse(result.wire.componentParametersJson),
      }, { ...settings(), ...origin });
      status.textContent = response.message || 'Operación finalizada.';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      create.disabled = false;
    }
  }, true);
  create.disabled = true;
  const refresh = () => {
    result = null;
    create.disabled = true;
    output.replaceChildren();
    try {
      result = generate();
      if (!result.ok) {
        status.textContent = result.errors?.map((item) => item.message).join(' · ') || 'Revisa los datos.';
        return;
      }
      const activity = result.activity;
      status.textContent = 'Vista previa local · no es una calificación ni un material aprobado.';
      output.append(e(d, 'h3', '', activity.title), e(d, 'p', 'helper-copy', activity.goal), artwork(d, activity));
      if (activity.type === 'assessment') {
        const list = e(d, 'ol', 'r10-question-preview');
        for (const question of activity.parameters.questions) {
          const item = e(d, 'li');
          item.append(
            e(d, 'strong', '', question.prompt),
            e(d, 'p', '', `${question.points} pt · Clave docente: ${question.options[question.answer]}`),
          );
          list.append(item);
        }
        output.append(list);
      }
      output.append(button(d, 'Probar recurso', () => practice(d, activity)));
      create.disabled = false;
    } catch (error) {
      status.textContent = error.message;
    }
  };
  actions.append(button(d, 'Generar vista previa', refresh, true), create);
  section.append(actions, status, output);
  section.addEventListener('input', (event) => {
    if (!output.contains(event.target)) {
      result = null;
      create.disabled = true;
      status.textContent = 'Datos modificados. Genera otra vista previa antes de guardar.';
    }
  });
  return refresh;
}

export function buildMathEditor(d, w, ports, options = {}) {
  const panel = e(d, 'section', 'panel-card r10-authoring');
  panel.id = 'r10-math';
  panel.append(
    e(d, 'p', 'eyebrow', 'PRÁCTICA LISTA EN SEGUNDOS'),
    e(d, 'h2', '', 'Generador de práctica matemática'),
    e(d, 'p', 'helper-copy', 'Crea ejercicios con respuestas calculadas y distractores verificables. Elige el rango, revisa el resultado y guarda una propuesta.'),
  );
  const row = e(d, 'div', 'form-grid');
  const op = field(d, row, 'Operación', 'operation', 'multiplication', 'select', [
    ['addition', 'Sumas'],
    ['subtraction', 'Restas no negativas'],
    ['multiplication', 'Multiplicaciones'],
    ['division', 'Divisiones exactas'],
  ]);
  const count = field(d, row, 'Ejercicios', 'questionCount', 5, 'number');
  count.min = 1;
  count.max = 20;
  const min = field(d, row, 'Operando mínimo', 'minOperand', 12, 'number');
  const max = field(d, row, 'Operando máximo', 'maxOperand', 35, 'number');
  const pts = field(d, row, 'Puntos por ejercicio', 'pointsPerQuestion', 2, 'number');
  pts.min = 1;
  pts.max = 10;
  const seed = field(d, row, 'Código para repetir ejercicios', 'seed', 'clase-01');
  panel.append(row);
  preview(d, panel, w, ports, () => buildMathFromParameters({
    operation: op.value,
    questionCount: Number(count.value),
    minOperand: Number(min.value),
    maxOperand: Number(max.value),
    pointsPerQuestion: Number(pts.value),
    seed: seed.value,
    title: `${op.selectedOptions[0].textContent} · práctica`,
    goal: 'Practicar operaciones aritméticas con precisión.',
    instructions: 'Resuelve cada operación y comprueba tu razonamiento.',
  }), {}, options);
  return panel;
}

export function buildReuseEditor(d, a, selected, w, ports, options = {}) {
  if (!['matching', 'flashcards', 'assessment'].includes(a.type)) return null;
  const panel = e(d, 'details', 'panel-card r10-authoring');
  panel.append(e(d, 'summary', '', 'Reutilizar contenido sin modificar el original'));
  const src = { type:a.type, title:a.title, goal:a.goal, instructions:a.instructions, parameters:a.parameters };
  const target = a.type === 'matching' ? 'flashcards' : 'matching';
  const row = e(d, 'div', 'form-grid');
  const title = field(d, row, 'Título del nuevo recurso', 'title', a.title.slice(0, 95) + (a.type === 'assessment' ? ' · selección' : ' · repaso'));
  const goal = field(d, row, 'Objetivo', 'goal', a.type === 'assessment' ? a.goal : target === 'flashcards' ? 'Recordar el significado antes de mirar la respuesta.' : 'Reconocer las correspondencias entre conceptos.');
  const instruction = field(d, row, 'Consigna', 'instructions', a.type === 'assessment' ? a.instructions : target === 'flashcards' ? 'Intenta recordar antes de voltear.' : 'Relaciona cada elemento con su significado.');
  panel.append(row);
  let bank;
  const choices = [];
  if (a.type === 'assessment') {
    bank = extractQuestionBank({ source: src });
    if (!bank.ok) {
      panel.append(e(d, 'p', 'helper-copy', 'No es posible reutilizar este cuestionario: ' + bank.errors?.[0]?.message));
      return panel;
    }
    const list = e(d, 'div', 'r10-question-picker');
    for (const question of bank.bank.questions) {
      const questionRow = e(d, 'div', 'r10-question-row');
      const label = e(d, 'label');
      const checkbox = e(d, 'input');
      checkbox.type = 'checkbox';
      checkbox.checked = true;
      label.append(checkbox, e(d, 'span', '', `${question.prompt} · ${question.points} pt`));
      const entry = { id:question.id, cb:checkbox, row:questionRow };
      choices.push(entry);
      questionRow.append(label, button(d, '↑', () => {
        const index = choices.indexOf(entry);
        if (index > 0) {
          [choices[index - 1], choices[index]] = [choices[index], choices[index - 1]];
          list.insertBefore(questionRow, choices[index + 1].row);
          panel.dispatchEvent(new Event('input', { bubbles:true }));
        }
      }));
      questionRow.lastChild.setAttribute('aria-label', 'Subir pregunta ' + question.prompt);
      list.append(questionRow);
    }
    panel.append(list);
  } else {
    panel.append(e(d, 'p', 'helper-copy', target === 'flashcards' ? 'Convertir a tarjetas cambia reconocimiento por recuperación activa.' : 'Convertir a correspondencias exige parejas inequívocas.'));
  }
  preview(d, panel, w, ports, () => {
    const metadata = { title:title.value, goal:goal.value, instructions:instruction.value };
    return a.type === 'assessment'
      ? buildAssessmentFromBank({ bank:bank.bank, questionIds:choices.filter((item) => item.cb.checked).map((item) => item.id), metadata })
      : transformActivity({ source: src, targetType: target, metadata });
  }, { sourceActivityId:selected.id, sourceRevisionId:selected.revisionIds?.at(-1) || null }, options);
  return panel;
}
