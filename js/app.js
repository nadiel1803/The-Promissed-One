import { db } from "./firebase.js";
import {
  collection,
  addDoc,
  onSnapshot,
  doc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  query,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.3/firebase-firestore.js";
import { brl, onlyDigits, fmtDateInputToStr, fmtTime, createEl, setVisible, uuid, toItemsPrintDesc } from "./utils.js";

const tabs = document.querySelectorAll(".tab");
const panels = {
  clientes: document.getElementById("tab-clientes"),
  produtos: document.getElementById("tab-produtos"),
  pedidos: document.getElementById("tab-pedidos"),
  novo: document.getElementById("tab-novo")
};

tabs.forEach(t => t.addEventListener("click", () => {
  tabs.forEach(x => x.classList.remove("active"));
  t.classList.add("active");
  Object.values(panels).forEach(p => p.classList.remove("visible"));
  panels[t.dataset.tab].classList.add("visible");
}));

const clientesBody = document.getElementById("clientes-body");
const clientesSearch = document.getElementById("clientes-search");
const clienteAddBtn = document.getElementById("cliente-add");

const produtosBody = document.getElementById("produtos-body");
const produtosSearch = document.getElementById("produtos-search");
const produtoAddBtn = document.getElementById("produto-add");

const pedidosBody = document.getElementById("pedidos-body");
const pedidosSearch = document.getElementById("pedidos-search");
const filtroCliente = document.getElementById("filtro-cliente");
const filtroData = document.getElementById("filtro-data");
const filtroTipo = document.getElementById("filtro-tipo");
const filtroStatus = document.getElementById("filtro-status");

const novoForm = document.getElementById("novo-pedido-form");
const novoClienteSearch = document.getElementById("novo-cliente-search");
const novoClienteResults = document.getElementById("novo-cliente-results");
const novoData = document.getElementById("novo-data");
const novoHorario = document.getElementById("novo-horario");
const novoTipo = document.getElementById("novo-tipo");
const novoEnderecoWrap = document.getElementById("novo-endereco-wrap");
const novoEndereco = document.getElementById("novo-endereco");
const novoPagamento = document.getElementById("novo-pagamento");
const novoObservacoes = document.getElementById("novo-observacoes");
const novoItens = document.getElementById("novo-itens");
const novoItemAdd = document.getElementById("novo-item-add");
const novoTotal = document.getElementById("novo-total");

const modal = document.getElementById("modal");
const modalTitle = document.getElementById("modal-title");
const modalBody = document.getElementById("modal-body");
const modalClose = document.getElementById("modal-close");

modalClose.addEventListener("click", () => setVisible(modal, false));

let clientes = [];
let produtos = [];
let pedidos = [];
let clientesMap = {};
let produtosMap = {};
let saboresSugeridos = new Set();

function renderClientes() {
  const q = (clientesSearch.value || "").toLowerCase();
  const rows = clientes.filter(c => {
    const t = `${c.nome} ${c.numeroCadastro || c.telefone || ""} ${c.whatsapp || ""}`.toLowerCase();
    return t.includes(q);
  }).map(c => {
    const tr = document.createElement("tr");
    const tdNome = createEl("td", { text: c.nome || "-" });
    const tdTel = createEl("td", { text: c.numeroCadastro || c.telefone || "-" });
    const tdWa = createEl("td", { text: c.whatsapp || "-" });
    const tdAct = createEl("td");
    const act = createEl("div", { class: "actions" });
    const bEdit = createEl("button", { class: "btn" , text: "Editar"});
    const bDel = createEl("button", { class: "btn" , text: "Excluir"});
    const bWa = createEl("button", { class: "btn" , text: "WhatsApp"});
    bEdit.addEventListener("click", () => openClienteForm(c));
    bDel.addEventListener("click", () => deleteDoc(doc(db, "clientes", c.id)));
    bWa.addEventListener("click", () => { const n = onlyDigits(c.whatsapp || ""); if (n) window.open(`https://wa.me/${n}`, "_blank"); });
    act.appendChild(bEdit);
    act.appendChild(bDel);
    act.appendChild(bWa);
    tdAct.appendChild(act);
    tr.appendChild(tdNome);
    tr.appendChild(tdTel);
    tr.appendChild(tdWa);
    tr.appendChild(tdAct);
    return tr;
  });
  clientesBody.replaceChildren(...rows);
}

function renderProdutos() {
  const q = (produtosSearch.value || "").toLowerCase();
  const rows = produtos.filter(p => (p.nome || "").toLowerCase().includes(q)).map(p => {
    const tr = document.createElement("tr");
    const tdNome = createEl("td", { text: p.nome || "-" });
    const tdPreco = createEl("td", { text: p.preco != null ? brl(p.preco) : "-" });
    const tdAct = createEl("td");
    const act = createEl("div", { class: "actions" });
    const bEdit = createEl("button", { class: "btn" , text: "Editar"});
    const bDel = createEl("button", { class: "btn" , text: "Excluir"});
    bEdit.addEventListener("click", () => openProdutoForm(p));
    bDel.addEventListener("click", () => deleteDoc(doc(db, "produtos", p.id)));
    act.appendChild(bEdit);
    act.appendChild(bDel);
    tdAct.appendChild(act);
    tr.appendChild(tdNome);
    tr.appendChild(tdPreco);
    tr.appendChild(tdAct);
    return tr;
  });
  produtosBody.replaceChildren(...rows);
}

function renderPedidos() {
  const q = (pedidosSearch.value || "").toLowerCase();
  const filtroCli = filtroCliente.value || "";
  const filtroDt = filtroData.value || "";
  const filtroTp = filtroTipo.value || "";
  const filtroSt = filtroStatus.value || "";
  const rows = pedidos.filter(p => {
    if (filtroCli && p.clienteId !== filtroCli) return false;
    if (filtroDt) {
      const ds = fmtDateInputToStr(filtroDt);
      if ((p.data || "") !== ds) return false;
    }
    if (filtroTp && p.tipo !== filtroTp) return false;
    if (filtroSt) {
      const ok = filtroSt === "pronto" ? true : false;
      if ((p.statusPronto || false) !== ok) return false;
    }
    const cli = clientesMap[p.clienteId]?.nome || "";
    const tel = clientesMap[p.clienteId]?.numeroCadastro || clientesMap[p.clienteId]?.telefone || "";
    const itensTxt = (p.itens || []).map(it => produtosMap[it.produtoId]?.nome || "").join(" ");
    const t = `${cli} ${tel} ${itensTxt} ${p.data}`.toLowerCase();
    return t.includes(q);
  }).map(p => {
    const tr = document.createElement("tr");
    const tdCli = createEl("td", { text: clientesMap[p.clienteId]?.nome || "Cliente" });
    const tdHr = createEl("td", { text: fmtTime(p.horario) });
    const tdTp = createEl("td", { text: p.tipo });
    const tdTot = createEl("td", { text: brl(p.valorTotal || 0) });
    const tdSt = createEl("td");
    const badge = createEl("span", { class: "badge", text: p.statusPronto ? "Pronto" : "Pendente" });
    tdSt.appendChild(badge);
    const tdAct = createEl("td");
    const act = createEl("div", { class: "actions" });
    const bDet = createEl("button", { class: "btn" , text: "Detalhes"});
    const bEdit = createEl("button", { class: "btn" , text: "Editar"});
    const bDup = createEl("button", { class: "btn" , text: "Duplicar"});
    const bDel = createEl("button", { class: "btn" , text: "Excluir"});
    const bPronto = createEl("button", { class: "btn" , text: "Marcar pronto"});
    const bPrint = createEl("button", { class: "btn" , text: "Imprimir"});
    bDet.addEventListener("click", () => openPedidoDetalhes(p.id));
    bEdit.addEventListener("click", () => openPedidoEditar(p.id));
    bDup.addEventListener("click", () => duplicarPedido(p.id));
    bDel.addEventListener("click", () => deleteDoc(doc(db, "pedidos", p.id)));
    bPronto.addEventListener("click", () => updateDoc(doc(db, "pedidos", p.id), { statusPronto: !p.statusPronto }));
    bPrint.addEventListener("click", () => imprimirPedido(p.id));
    act.appendChild(bDet);
    act.appendChild(bEdit);
    act.appendChild(bDup);
    act.appendChild(bDel);
    act.appendChild(bPronto);
    act.appendChild(bPrint);
    tdAct.appendChild(act);
    tr.appendChild(tdCli);
    tr.appendChild(tdHr);
    tr.appendChild(tdTp);
    tr.appendChild(tdTot);
    tr.appendChild(tdSt);
    tr.appendChild(tdAct);
    return tr;
  });
  pedidosBody.replaceChildren(...rows);
}

function openClienteForm(c) {
  modalTitle.textContent = c ? "Editar Cliente" : "Novo Cliente";
  const nome = createEl("input", { class: "input", value: c?.nome || "" });
  const num = createEl("input", { class: "input", value: c?.numeroCadastro || "", placeholder: "Ex: 0001" });
  const wa = createEl("input", { class: "input", value: c?.whatsapp || "" });
  const save = createEl("button", { class: "btn primary", text: "Salvar" });
  const body = createEl("div", { class: "col" }, [
    createEl("label", { text: "Nome" }), nome,
    createEl("label", { text: "Número de cadastro" }), num,
    createEl("label", { text: "WhatsApp" }), wa,
    createEl("div", { class: "form-actions" }, [save])
  ]);
  modalBody.replaceChildren(body);
  setVisible(modal, true);
  save.addEventListener("click", async () => {
    const payload = { nome: nome.value.trim(), numeroCadastro: num.value.trim(), whatsapp: wa.value.trim() };
    if (c) await updateDoc(doc(db, "clientes", c.id), payload); else await addDoc(collection(db, "clientes"), payload);
    setVisible(modal, false);
  });
}

function openProdutoForm(p) {
  modalTitle.textContent = p ? "Editar Produto" : "Novo Produto";
  const nome = createEl("input", { class: "input", value: p?.nome || "" });
  const preco = createEl("input", { class: "input", value: p?.preco ?? "", type: "number", step: "0.01" });
  const save = createEl("button", { class: "btn primary", text: "Salvar" });
  const body = createEl("div", { class: "col" }, [
    createEl("label", { text: "Nome" }), nome,
    createEl("label", { text: "Preço (opcional)" }), preco,
    createEl("div", { class: "form-actions" }, [save])
  ]);
  modalBody.replaceChildren(body);
  setVisible(modal, true);
  save.addEventListener("click", async () => {
    const pv = preco.value === "" ? null : Number(preco.value);
    const payload = { nome: nome.value.trim(), preco: pv };
    if (p) await updateDoc(doc(db, "produtos", p.id), payload); else await addDoc(collection(db, "produtos"), payload);
    setVisible(modal, false);
  });
}

function optionClientes() {
  const def = createEl("option", { value: "", text: "Cliente" });
  const opts = clientes.map(c => createEl("option", { value: c.id, text: c.nome }));
  filtroCliente.replaceChildren(def, ...opts);
}

function attachRealtime() {
  onSnapshot(collection(db, "clientes"), snap => {
    clientes = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    clientesMap = Object.fromEntries(clientes.map(c => [c.id, c]));
    renderClientes();
    optionClientes();
  });
  onSnapshot(collection(db, "produtos"), snap => {
    produtos = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    produtosMap = Object.fromEntries(produtos.map(p => [p.id, p]));
    renderProdutos();
  });
  onSnapshot(query(collection(db, "pedidos"), orderBy("criadoEm", "desc")), snap => {
    pedidos = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    const allSabores = new Set();
    pedidos.forEach(p => (p.itens || []).forEach(it => (it.sabores || []).forEach(s => allSabores.add(s))));
    saboresSugeridos = allSabores;
    renderPedidos();
  });
}

clientesSearch.addEventListener("input", renderClientes);
clienteAddBtn.addEventListener("click", () => openClienteForm(null));
produtosSearch.addEventListener("input", renderProdutos);
produtoAddBtn.addEventListener("click", () => openProdutoForm(null));
pedidosSearch.addEventListener("input", renderPedidos);
[filtroCliente, filtroData, filtroTipo, filtroStatus].forEach(el => el.addEventListener("change", renderPedidos));

novoTipo.addEventListener("change", () => {
  setVisible(novoEnderecoWrap, novoTipo.value === "entregar");
});

function createItemRow() {
  const wrap = createEl("div", { class: "item-card" });
  const row = createEl("div", { class: "item-row" });
  const prodSearch = createEl("input", { class: "input", placeholder: "Produto" });
  const qty = createEl("input", { class: "input", type: "number", min: "1", value: "1" });
  const price = createEl("input", { class: "input", type: "number", step: "0.01", placeholder: "Preço" });
  const results = createEl("div", { class: "results" });
  const saboresRow = createEl("div", { class: "sabores-row" });
  const saborInput = createEl("input", { class: "input", placeholder: "Adicionar sabor e Enter" });
  const saborChips = createEl("div", { class: "chips" });
  const remove = createEl("button", { class: "btn", text: "Remover" });
  row.appendChild(prodSearch);
  row.appendChild(qty);
  row.appendChild(price);
  wrap.appendChild(row);
  wrap.appendChild(results);
  wrap.appendChild(createEl("div", { class: "row" }, [createEl("div", { class: "chip", text: "Sugestões:" })]));
  const sug = createEl("div", { class: "chips" });
  wrap.appendChild(sug);
  wrap.appendChild(saboresRow);
  saboresRow.appendChild(saborInput);
  saboresRow.appendChild(saborChips);
  wrap.appendChild(remove);

  function renderSugestoes() {
    const arr = Array.from(saboresSugeridos).slice(0, 50);
    const chips = arr.map(s => {
      const c = createEl("button", { class: "chip", text: s });
      c.addEventListener("click", () => addSabor(s));
      return c;
    });
    sug.replaceChildren(...chips);
  }

  function searchProdutos() {
    const q = (prodSearch.value || "").toLowerCase();
    const items = produtos.filter(p => (p.nome || "").toLowerCase().includes(q)).slice(0, 8).map(p => {
      const it = createEl("div", { class: "result-item", text: `${p.nome} ${p.preco != null ? `(${brl(p.preco)})` : ""}` });
      it.addEventListener("click", () => {
        prodSearch.value = p.nome;
        price.value = p.preco ?? "";
        results.replaceChildren();
        wrap.dataset.produtoId = p.id;
      });
      return it;
    });
    results.replaceChildren(...items);
  }

  function addSabor(s) {
    const chip = createEl("span", { class: "chip", text: s });
    const rm = createEl("button", { class: "btn", text: "x" });
    const box = createEl("div", { class: "row" }, [chip, rm]);
    rm.addEventListener("click", () => box.remove());
    box.dataset.sabor = s;
    saborChips.appendChild(box);
  }

  prodSearch.addEventListener("input", searchProdutos);
  saborInput.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      e.preventDefault();
      const v = saborInput.value.trim();
      if (v) addSabor(v);
      saborInput.value = "";
    }
  });
  remove.addEventListener("click", () => wrap.remove());
  renderSugestoes();
  return wrap;
}

function calcularTotalAtual() {
  let total = 0;
  [...novoItens.children].forEach(card => {
    const pid = card.dataset.produtoId;
    const qty = Number(card.querySelector("input[type=number]").value || 0);
    const priceInput = card.querySelectorAll("input[type=number]")[1];
    const preco = priceInput.value === "" ? (produtosMap[pid]?.preco ?? 0) : Number(priceInput.value || 0);
    total += qty * (preco || 0);
  });
  novoTotal.textContent = brl(total);
  return total;
}

novoItemAdd.addEventListener("click", () => {
  const row = createItemRow();
  novoItens.appendChild(row);
});

novoItens.addEventListener("input", () => calcularTotalAtual());

novoClienteSearch.addEventListener("input", async () => {
  const q = (novoClienteSearch.value || "").toLowerCase();
  const items = clientes.filter(c => `${c.nome} ${c.numeroCadastro || c.telefone || ""} ${c.whatsapp || ""}`.toLowerCase().includes(q)).slice(0, 8).map(c => {
    const it = createEl("div", { class: "result-item", text: `${c.nome} • ${c.numeroCadastro || c.telefone || ""}` });
    it.addEventListener("click", () => {
      novoClienteSearch.value = c.nome;
      novoClienteResults.replaceChildren();
      novoClienteSearch.dataset.clienteId = c.id;
    });
    return it;
  });
  novoClienteResults.replaceChildren(...items);
});

novoForm.addEventListener("submit", async e => {
  e.preventDefault();
  const clienteId = novoClienteSearch.dataset.clienteId || "";
  const dataStr = fmtDateInputToStr(novoData.value);
  const horario = novoHorario.value;
  const tipo = novoTipo.value;
  const endereco = tipo === "entregar" ? novoEndereco.value.trim() : undefined;
  const formaPagamento = novoPagamento.value;
  const observacoes = novoObservacoes.value.trim();
  const itens = [...novoItens.children].map(card => {
    const produtoId = card.dataset.produtoId || "";
    const qty = Number(card.querySelector("input[type=number]").value || 0);
    const priceInput = card.querySelectorAll("input[type=number]")[1];
    const preco = priceInput.value === "" ? (produtosMap[produtoId]?.preco ?? 0) : Number(priceInput.value || 0);
    const sabores = [...card.querySelectorAll(".row")].filter(x => x.dataset.sabor).map(x => x.dataset.sabor);
    return { produtoId, quantidade: qty, sabores };
  }).filter(it => it.produtoId && it.quantidade > 0);
  const valorTotal = itens.reduce((acc, it) => acc + (it.quantidade * ((produtosMap[it.produtoId]?.preco ?? 0))), 0);
  const payload = {
    clienteId,
    data: dataStr,
    horario,
    tipo,
    endereco,
    formaPagamento,
    observacoes,
    statusPronto: false,
    valorTotal,
    itens,
    criadoEm: serverTimestamp()
  };
  await addDoc(collection(db, "pedidos"), payload);
  panels.pedidos.classList.add("visible");
  panels.novo.classList.remove("visible");
  tabs.forEach(x => x.classList.remove("active"));
  document.querySelector('[data-tab="pedidos"]').classList.add("active");
  novoForm.reset();
  novoItens.replaceChildren();
  novoClienteSearch.dataset.clienteId = "";
  novoEndereco.value = "";
  novoTotal.textContent = brl(0);
});

async function openPedidoDetalhes(id) {
  const d = await getDoc(doc(db, "pedidos", id));
  if (!d.exists()) return;
  const p = { id: d.id, ...d.data() };
  modalTitle.textContent = "Detalhes do Pedido";
  const cli = clientesMap[p.clienteId] || {};
  const meta = createEl("div", { class: "col" }, [
    createEl("div", { text: `Cliente: ${cli.nome || ""}` }),
    createEl("div", { text: `Número: ${cli.numeroCadastro || ""}` }),
    createEl("div", { text: `Whatsapp: ${cli.whatsapp || ""}` }),
    createEl("div", { text: `Tipo: ${p.tipo}` }),
    p.endereco ? createEl("div", { text: `Endereço: ${p.endereco}` }) : createEl("div", { text: "" }),
    createEl("div", { text: `Data: ${p.data}` }),
    createEl("div", { text: `Horário: ${fmtTime(p.horario)}` }),
    createEl("div", { text: `Forma de pagamento: ${p.formaPagamento}` }),
    createEl("div", { text: `Observações: ${p.observacoes || "-"}` })
  ]);
  const itens = createEl("div", { class: "col" });
  (p.itens || []).forEach(it => {
    const nome = produtosMap[it.produtoId]?.nome || "Produto";
    const qtd = it.quantidade;
    const sabores = (it.sabores || []).join(", ");
    itens.appendChild(createEl("div", { text: `${nome} x${qtd} ${sabores ? `• ${sabores}` : ""}` }));
  });
  const total = createEl("div", { class: "total-line" }, [createEl("div", { text: "Total" }), createEl("div", { text: brl(p.valorTotal || 0) })]);
  const actions = createEl("div", { class: "form-actions" });
  const bEdit = createEl("button", { class: "btn", text: "Editar" });
  const bDup = createEl("button", { class: "btn", text: "Duplicar" });
  const bDel = createEl("button", { class: "btn", text: "Excluir" });
  const bPronto = createEl("button", { class: "btn", text: p.statusPronto ? "Desmarcar pronto" : "Marcar pronto" });
  const bPrint = createEl("button", { class: "btn", text: "Imprimir" });
  bEdit.addEventListener("click", () => openPedidoEditar(id));
  bDup.addEventListener("click", () => duplicarPedido(id));
  bDel.addEventListener("click", async () => { await deleteDoc(doc(db, "pedidos", id)); setVisible(modal, false); });
  bPronto.addEventListener("click", async () => { await updateDoc(doc(db, "pedidos", id), { statusPronto: !p.statusPronto }); setVisible(modal, false); });
  bPrint.addEventListener("click", () => imprimirPedido(id));
  actions.appendChild(bEdit);
  actions.appendChild(bDup);
  actions.appendChild(bDel);
  actions.appendChild(bPronto);
  actions.appendChild(bPrint);
  const body = createEl("div", { class: "col" }, [meta, createEl("div", { class: "row" }, [createEl("strong", { text: "Itens:" })]), itens, total, actions]);
  modalBody.replaceChildren(body);
  setVisible(modal, true);
}

async function openPedidoEditar(id) {
  const d = await getDoc(doc(db, "pedidos", id));
  if (!d.exists()) return;
  const p = { id: d.id, ...d.data() };
  modalTitle.textContent = "Editar Pedido";
  const clienteSel = createEl("select", { class: "input" });
  clientes.forEach(c => clienteSel.appendChild(createEl("option", { value: c.id, text: c.nome })));
  clienteSel.value = p.clienteId;
  const dataInp = createEl("input", { class: "input", type: "text", value: p.data || "" });
  const horaInp = createEl("input", { class: "input", type: "time", value: fmtTime(p.horario) });
  const tipoSel = createEl("select", { class: "input" });
  ["retirar","entregar"].forEach(x => tipoSel.appendChild(createEl("option", { value: x, text: x })));
  tipoSel.value = p.tipo;
  const endInp = createEl("input", { class: "input", value: p.endereco || "" });
  const pagSel = createEl("select", { class: "input" });
  ["Dinheiro","Pix","Cartão Crédito","Cartão Débito"].forEach(x => pagSel.appendChild(createEl("option", { value: x, text: x })));
  pagSel.value = p.formaPagamento;
  const obs = createEl("textarea", { class: "input" });
  obs.value = p.observacoes || "";
  const itensWrap = createEl("div", { class: "items-list" });
  (p.itens || []).forEach(it => {
    const card = createItemRow();
    const prod = produtosMap[it.produtoId];
    if (prod) {
      card.querySelector("input.input").value = prod.nome;
      card.dataset.produtoId = prod.id;
      const nums = card.querySelectorAll("input[type=number]");
      nums[0].value = it.quantidade;
      nums[1].value = prod.preco ?? "";
    }
    (it.sabores || []).forEach(s => {
      const si = card.querySelector(".sabores-row input.input");
      si.value = s;
      si.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    });
    itensWrap.appendChild(card);
  });
  const totalLine = createEl("div", { class: "total-line" }, [createEl("div", { text: "Total" }), createEl("div", { text: brl(p.valorTotal || 0) })]);
  const save = createEl("button", { class: "btn primary", text: "Salvar" });
  save.addEventListener("click", async () => {
    const itens = [...itensWrap.children].map(card => {
      const produtoId = card.dataset.produtoId || "";
      const qty = Number(card.querySelector("input[type=number]").value || 0);
      const sabores = [...card.querySelectorAll(".row")].filter(x => x.dataset.sabor).map(x => x.dataset.sabor);
      return { produtoId, quantidade: qty, sabores };
    }).filter(it => it.produtoId && it.quantidade > 0);
    const valorTotal = itens.reduce((acc, it) => acc + (it.quantidade * ((produtosMap[it.produtoId]?.preco ?? 0))), 0);
    const payload = {
      clienteId: clienteSel.value,
      data: dataInp.value,
      horario: horaInp.value,
      tipo: tipoSel.value,
      endereco: tipoSel.value === "entregar" ? endInp.value.trim() : undefined,
      formaPagamento: pagSel.value,
      observacoes: obs.value.trim(),
      valorTotal
    };
    await updateDoc(doc(db, "pedidos", id), payload);
    setVisible(modal, false);
  });
  const body = createEl("div", { class: "col" }, [
    createEl("label", { text: "Cliente" }), clienteSel,
    createEl("label", { text: "Data (dd/mm/aaaa)" }), dataInp,
    createEl("label", { text: "Horário" }), horaInp,
    createEl("label", { text: "Tipo" }), tipoSel,
    tipoSel.value === "entregar" ? createEl("label", { text: "Endereço" }) : createEl("div", { class: "hidden" }),
    tipoSel.value === "entregar" ? endInp : createEl("div", { class: "hidden" }),
    createEl("label", { text: "Forma de pagamento" }), pagSel,
    createEl("label", { text: "Observações" }), obs,
    createEl("div", { class: "row" }, [createEl("strong", { text: "Itens" }), createEl("button", { class: "btn", text: "Adicionar" })]),
    itensWrap,
    totalLine,
    createEl("div", { class: "form-actions" }, [save])
  ]);
  modalBody.replaceChildren(body);
  setVisible(modal, true);
}

async function duplicarPedido(id) {
  const d = await getDoc(doc(db, "pedidos", id));
  if (!d.exists()) return;
  const p = d.data();
  const copy = { ...p, statusPronto: false, criadoEm: serverTimestamp() };
  await addDoc(collection(db, "pedidos"), copy);
}

async function imprimirPedido(id) {
  const d = await getDoc(doc(db, "pedidos", id));
  if (!d.exists()) return;
  const p = { id: d.id, ...d.data() };
  const cli = clientesMap[p.clienteId] || {};
  const itensFormatados = toItemsPrintDesc(p.itens || [], produtosMap).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>");
  const valorTotal = brl(p.valorTotal || 0);
  const html = `<!doctype html><html><head><meta charset="utf-8"/><title>Pedido</title>
<style>
@page { size: 80mm auto; margin: 3mm; }
body { margin:0; font-family:"Arial",sans-serif; font-size:13px; font-weight:bold; color:#000; background:white; }
.ticket { width:100%; max-width:80mm; margin:0 auto; padding:10px; box-sizing:border-box; }
header { text-align:center; margin-bottom:12px; }
.brand-title { font-size:1.3em; }
.meta { font-size:1em; margin-bottom:12px; }
.items { font-size:1.05em; margin-bottom:14px; }
.items .desc { margin-bottom:4px; word-break:break-word; }
.total { font-size:1.2em; border-top:1px dashed #000; padding-top:8px; margin-top:8px; display:flex; justify-content:space-between; }
.quote { margin-top:16px; font-style:italic; font-size:0.85em; text-align:center; font-weight:normal; }
</style>
</head><body>
<div class="ticket">
<header><div class="brand-title">PEDIDO - DuCheffton</div></header>

<div class="meta">
<div><strong>Cliente:</strong> ${cli.nome || ""}</div>
<div><strong>Telefone:</strong> ${cli.telefone || ""}</div>
<div><strong>Whatsapp:</strong> ${cli.whatsapp || ""}</div>
<div><strong>Tipo:</strong> ${p.tipo}</div>
${p.endereco ? `<div><strong>Endereço:</strong> ${p.endereco}</div>` : ''}
<div><strong>Data:</strong> ${p.data}</div>
<div><strong>Horário:</strong> ${fmtTime(p.horario)}</div>
<div><strong>Forma de pagamento:</strong> ${p.formaPagamento}</div>
<div><strong>Observações:</strong> ${p.observacoes || "-"}</div>
</div>

<div class="items">
<div><strong>Itens:</strong></div>
<div class="desc">${itensFormatados}</div>
</div>

<div class="total"><div>Total:</div><div>${valorTotal}</div></div>

<div class="quote">"Se Deus é por nós, quem será contra nós?" Rm. 8:31</div>
</div>

<script>
window.onload = () => setTimeout(() => window.print(), 300);
</script>
</body></html>`;
  const w = window.open("", "_blank");
  w.document.open();
  w.document.write(html);
  w.document.close();
}

attachRealtime();
