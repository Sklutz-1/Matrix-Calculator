"use strict";

/* =========================================================
   Matrix math
   Every function throws an Error("Undefined: ...") when the
   operation is not possible.
   ========================================================= */

const EPS = 1e-10;

function dims(M) {
  return `${M.length} × ${M[0].length}`;
}

function requireSquare(M, what) {
  if (M.length !== M[0].length) {
    throw new Error(
      `Undefined: A is ${dims(M)}. The ${what} only exists for a square matrix.`
    );
  }
}

function addMatrices(A, B) {
  if (A.length !== B.length || A[0].length !== B[0].length) {
    throw new Error(
      `Undefined: A is ${dims(A)} and B is ${dims(B)}. Both matrices must be the same size.`
    );
  }
  return A.map((row, i) => row.map((v, j) => v + B[i][j]));
}

function multiplyMatrices(A, B) {
  if (A[0].length !== B.length) {
    throw new Error(
      `Undefined: A has ${A[0].length} column(s) but B has ${B.length} row(s). They must be equal.`
    );
  }
  return A.map((row) =>
    B[0].map((_, j) => row.reduce((sum, v, k) => sum + v * B[k][j], 0))
  );
}

function transposeMatrix(A) {
  return A[0].map((_, j) => A.map((row) => row[j]));
}

function determinant(A) {
  requireSquare(A, "determinant");
  const n = A.length;
  const M = A.map((row) => row.slice());
  let det = 1;

  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) {
      if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    }
    if (Math.abs(M[p][c]) < EPS) return 0;
    if (p !== c) {
      [M[p], M[c]] = [M[c], M[p]];
      det = -det;
    }
    det *= M[c][c];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      for (let k = c; k < n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return det;
}

function inverse(A) {
  requireSquare(A, "inverse");
  const n = A.length;
  const M = A.map((row, i) => [
    ...row,
    ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  ]);

  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) {
      if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    }
    if (Math.abs(M[p][c]) < EPS) {
      throw new Error("Undefined: the determinant is 0, so this matrix has no inverse.");
    }
    [M[p], M[c]] = [M[c], M[p]];

    const pivot = M[c][c];
    for (let k = 0; k < 2 * n; k++) M[c][k] /= pivot;

    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c];
      for (let k = 0; k < 2 * n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row) => row.slice(n));
}

/* =========================================================
   Number parsing / formatting
   ========================================================= */

// Accepts 5, -2.5, .5, 1e3 and fractions like 3/4. Blank counts as 0.
function parseNumber(text) {
  const t = text.trim();
  if (t === "") return 0;

  const plain = /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i;
  if (plain.test(t)) return Number(t);

  const frac = /^([-+]?(?:\d+\.?\d*|\.\d+))\s*\/\s*(\d+\.?\d*|\.\d+)$/;
  const m = t.match(frac);
  if (m && Number(m[2]) !== 0) return Number(m[1]) / Number(m[2]);

  return null;
}

function fmt(x) {
  if (Math.abs(x) < EPS) return "0";
  const r = Math.round(x * 1e4) / 1e4;
  return String(r === 0 ? 0 : r);
}

/* =========================================================
   Operations shown in each section
   ========================================================= */

const OPS = {
  add:         { names: ["A", "B"], symbol: "+", label: "A + B",  run: addMatrices },
  multiply:    { names: ["A", "B"], symbol: "×", label: "A × B",  run: multiplyMatrices },
  transpose:   { names: ["A"],      label: "Aᵀ",     run: transposeMatrix },
  determinant: { names: ["A"],      label: "det(A)", run: determinant },
  inverse:     { names: ["A"],      label: "A⁻¹",    run: inverse },
};

/* =========================================================
   Browser UI (skipped when tested in Node)
   ========================================================= */

const MAX_SIZE = 8;

function createEditor(name, mount) {
  let data = [["", ""], ["", ""]]; // starts as 2 × 2
  const rows = () => data.length;
  const cols = () => data[0].length;

  const root = document.createElement("div");
  root.className = "editor";
  root.innerHTML = `
    <div class="editor-head">
      <span class="editor-name">Matrix ${name}</span>
      <span class="editor-size"></span>
      <button type="button" class="link-btn" data-act="clear">Clear</button>
    </div>
    <div class="editor-body">
      <div class="matrix-wrap"><div class="matrix"></div></div>
      <div class="ctrl ctrl-col">
        <button type="button" class="icon-btn" data-act="add-col" title="Add a column" aria-label="Add a column to matrix ${name}">+</button>
        <button type="button" class="icon-btn minus" data-act="del-col" title="Remove last column" aria-label="Remove last column of matrix ${name}">−</button>
      </div>
      <div class="ctrl ctrl-row">
        <button type="button" class="icon-btn" data-act="add-row" title="Add a row" aria-label="Add a row to matrix ${name}">+</button>
        <button type="button" class="icon-btn minus" data-act="del-row" title="Remove last row" aria-label="Remove last row of matrix ${name}">−</button>
      </div>
    </div>`;
  mount.appendChild(root);

  const grid = root.querySelector(".matrix");
  const sizeLabel = root.querySelector(".editor-size");
  const btn = (act) => root.querySelector(`[data-act="${act}"]`);

  function cell(r, c) {
    return grid.children[r * cols() + c];
  }

  function render() {
    grid.style.gridTemplateColumns = `repeat(${cols()}, var(--cell))`;
    grid.innerHTML = "";
    data.forEach((row, r) =>
      row.forEach((val, c) => {
        const input = document.createElement("input");
        input.type = "text";
        input.inputMode = "decimal";
        input.autocomplete = "off";
        input.spellcheck = false;
        input.placeholder = "0";
        input.value = val;
        input.dataset.r = r;
        input.dataset.c = c;
        input.setAttribute("aria-label", `Matrix ${name}, row ${r + 1}, column ${c + 1}`);
        grid.appendChild(input);
      })
    );
    sizeLabel.textContent = `${rows()} × ${cols()}`;
    btn("add-row").disabled = rows() >= MAX_SIZE;
    btn("add-col").disabled = cols() >= MAX_SIZE;
    btn("del-row").disabled = rows() <= 1;
    btn("del-col").disabled = cols() <= 1;
  }

  function focusCell(r, c) {
    const el = cell(r, c);
    if (el) el.focus();
  }

  // Typing, selecting and moving between squares
  grid.addEventListener("input", (e) => {
    const { r, c } = e.target.dataset;
    data[r][c] = e.target.value;
    e.target.classList.remove("invalid");
  });

  grid.addEventListener("focusin", (e) => e.target.select());

  grid.addEventListener("keydown", (e) => {
    const r = Number(e.target.dataset.r);
    const c = Number(e.target.dataset.c);
    const atStart = e.target.selectionStart === 0 && e.target.selectionEnd === 0;
    const atEnd =
      e.target.selectionStart === e.target.value.length &&
      e.target.selectionEnd === e.target.value.length;
    const allSelected =
      e.target.selectionStart === 0 && e.target.selectionEnd === e.target.value.length;

    if (e.key === "ArrowDown" || e.key === "Enter") {
      e.preventDefault();
      focusCell(Math.min(r + 1, rows() - 1), c);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      focusCell(Math.max(r - 1, 0), c);
    } else if (e.key === "ArrowRight" && (atEnd || allSelected)) {
      e.preventDefault();
      focusCell(r, Math.min(c + 1, cols() - 1));
    } else if (e.key === "ArrowLeft" && (atStart || allSelected)) {
      e.preventDefault();
      focusCell(r, Math.max(c - 1, 0));
    }
  });

  // + / − / Clear buttons
  root.addEventListener("click", (e) => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (!act) return;

    if (act === "add-row" && rows() < MAX_SIZE) {
      data.push(Array(cols()).fill(""));
      render();
      focusCell(rows() - 1, 0);
    } else if (act === "add-col" && cols() < MAX_SIZE) {
      data.forEach((row) => row.push(""));
      render();
      focusCell(0, cols() - 1);
    } else if (act === "del-row" && rows() > 1) {
      data.pop();
      render();
    } else if (act === "del-col" && cols() > 1) {
      data.forEach((row) => row.pop());
      render();
    } else if (act === "clear") {
      data = data.map((row) => row.map(() => ""));
      render();
    }
  });

  // Read the numbers; highlight any square that is not a valid number
  function getMatrix() {
    let firstBad = null;
    const M = data.map((row, r) =>
      row.map((text, c) => {
        const v = parseNumber(text);
        if (v === null) {
          cell(r, c).classList.add("invalid");
          if (!firstBad) firstBad = { r, c, text };
        }
        return v;
      })
    );
    if (firstBad) {
      focusCell(firstBad.r, firstBad.c);
      throw new Error(
        `Matrix ${name}: "${firstBad.text}" (row ${firstBad.r + 1}, column ${firstBad.c + 1}) is not a number.`
      );
    }
    return M;
  }

  render();
  return { getMatrix };
}

function showResult(box, label, value) {
  box.className = "result";
  if (Array.isArray(value)) {
    const wrap = document.createElement("div");
    wrap.className = "result-matrix";
    wrap.innerHTML = `<div class="result-label"></div>
      <div class="matrix-wrap"><div class="matrix"></div></div>`;
    wrap.querySelector(".result-label").textContent = `${label} =`;
    const grid = wrap.querySelector(".matrix");
    grid.style.gridTemplateColumns = `repeat(${value[0].length}, auto)`;
    value.forEach((row) =>
      row.forEach((v) => {
        const d = document.createElement("div");
        d.className = "cell";
        d.textContent = fmt(v);
        grid.appendChild(d);
      })
    );
    box.replaceChildren(wrap);
  } else {
    box.innerHTML = `<div class="result-label"></div><div class="result-scalar"></div>`;
    box.querySelector(".result-label").textContent = `${label} =`;
    box.querySelector(".result-scalar").textContent = fmt(value);
  }
}

function showError(box, message) {
  box.className = "result error";
  box.innerHTML = `<div class="result-label">Undefined</div><p></p>`;
  box.querySelector("p").textContent = message.replace(/^Undefined:\s*/, "");
}

function initUI() {
  // Sections: one set of matrix editors per operation
  document.querySelectorAll(".panel").forEach((panel) => {
    const op = OPS[panel.dataset.op];
    const mount = panel.querySelector(".editors");
    const resultBox = panel.querySelector(".result");

    const editors = op.names.map((name, i) => {
      if (i > 0) {
        const sym = document.createElement("div");
        sym.className = "operator";
        sym.textContent = op.symbol;
        mount.appendChild(sym);
      }
      return createEditor(name, mount);
    });

    panel.querySelector(".calc").addEventListener("click", () => {
      try {
        const result = op.run(...editors.map((ed) => ed.getMatrix()));
        showResult(resultBox, op.label, result);
      } catch (err) {
        showError(resultBox, err.message);
      }
    });
  });

  // Tabs
  const tabs = document.querySelectorAll(".tab");
  tabs.forEach((tab) =>
    tab.addEventListener("click", () => {
      tabs.forEach((t) => t.setAttribute("aria-selected", String(t === tab)));
      document.querySelectorAll(".panel").forEach((p) => {
        p.hidden = p.dataset.op !== tab.dataset.target;
      });
    })
  );
}

if (typeof document !== "undefined") {
  initUI();
} else {
  module.exports = {
    addMatrices, multiplyMatrices, transposeMatrix, determinant, inverse, parseNumber, fmt,
  };
}
