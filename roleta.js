// Lista base (espelha os itens do cardápio sem adicionais).
// Quando conectar no Firestore, basta preencher este array com os documentos
// da sua coleção de produtos (hambúrgueres e porções) + as 2 fatias neutras.
const itensCardapioSemAdicionais = [
    { id: "poema-kids", nome: "Poema Kids", categoria: "Hambúrguer", estoque: 2, peso: 2 },
    { id: "classico-301", nome: "Clássico 301", categoria: "Hambúrguer", estoque: 2, peso: 2 },
    { id: "smash-301", nome: "Smash 301", categoria: "Hambúrguer", estoque: 2, peso: 2 },
    { id: "onion-rings", nome: "Porção de Onion Rings", categoria: "Porção", estoque: 3, peso: 3 },
    { id: "fritas", nome: "Porção de Fritas", categoria: "Porção", estoque: 3, peso: 3 }
];

// Monta as fatias intercalando as 2 de "Não foi dessa vez" para simetria visual
function montarFatias(itens) {
    const base = itens.map((item, idx) => ({
        ...item,
        label: item.nome,
        sublabel: "Sem adicionais",
        cor: idx % 2 === 0 ? "#f28c28" : "#262626",
        texto: idx % 2 === 0 ? "#121212" : "#ffffff",
        estoqueInicial: item.estoque,
        neutro: false
    }));

    const meio = Math.ceil(base.length / 2);
    const naoFoi1 = {
        id: "nao-foi-1",
        nome: "Não foi dessa vez",
        label: "Não foi dessa vez",
        categoria: "Neutro",
        cor: "#3b3b3b",
        texto: "#f5f5f5",
        estoque: null,
        estoqueInicial: null,
        peso: 4,
        neutro: true
    };
    const naoFoi2 = {
        ...naoFoi1,
        id: "nao-foi-2"
    };

    const resultado = [...base];
    resultado.splice(meio, 0, naoFoi1);
    resultado.push(naoFoi2);
    return resultado;
}

const fatias = montarFatias(itensCardapioSemAdicionais);

const canvas = document.getElementById("canvas-roleta");
const ctx = canvas.getContext("2d");
const btnGirar = document.getElementById("btn-girar");
const resultadoBox = document.getElementById("resultado-box");
const listaHistorico = document.getElementById("lista-historico");
const painelRegras = document.getElementById("painel-regras");
const btnAbrirRegras = document.getElementById("btn-abrir-regras");
const btnFecharRegras = document.getElementById("btn-fechar-regras");
const listaRegras = document.getElementById("lista-regras");
const btnReporEstoque = document.getElementById("btn-repor-estoque");
const btnZerarHistorico = document.getElementById("btn-zerar-historico");

let anguloAtual = 0;
let girando = false;
const historico = [];

function desenharRoleta() {
    const n = fatias.length;
    const arco = (Math.PI * 2) / n;
    const r = canvas.width / 2;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    fatias.forEach((f, i) => {
        const inicio = anguloAtual + i * arco;
        const fim = inicio + arco;
        const esgotado = !f.neutro && f.estoque <= 0;

        ctx.beginPath();
        ctx.moveTo(r, r);
        ctx.arc(r, r, r - 6, inicio, fim);
        ctx.closePath();
        ctx.fillStyle = esgotado ? "#171717" : f.cor;
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = "#121212";
        ctx.stroke();

        ctx.save();
        ctx.translate(r, r);
        ctx.rotate(inicio + arco / 2);
        ctx.textAlign = "right";
        ctx.fillStyle = esgotado ? "#666666" : f.texto;
        ctx.font = "800 18px 'DM Sans', sans-serif";

        const textoExibido = esgotado ? "ESGOTADO" : f.label;
        ctx.fillText(textoExibido.length > 22 ? textoExibido.slice(0, 20) + "…" : textoExibido, r - 28, 6);
        ctx.restore();
    });
}

function renderizarRegras() {
    listaRegras.innerHTML = "";

    fatias.forEach((f, idx) => {
        const row = document.createElement("div");
        row.className = "regra-item";

        row.innerHTML = `
            <div>
                <span class="regra-nome">${f.nome}</span>
                <span class="regra-sub">${f.neutro ? "Fixo (ilimitado)" : `${f.categoria} • Sem adicionais`}</span>
            </div>
            <div class="regra-campo">
                <label for="peso-${idx}">Peso</label>
                <input id="peso-${idx}" type="number" min="1" value="${f.peso}" data-campo="peso" data-idx="${idx}">
            </div>
            <div class="regra-campo">
                <label for="estoque-${idx}">Qtd.</label>
                ${
                    f.neutro
                        ? `<span style="font-weight:800; padding:6px 0;">∞</span>`
                        : `<input id="estoque-${idx}" type="number" min="0" value="${f.estoque}" data-campo="estoque" data-idx="${idx}">`
                }
            </div>
        `;

        listaRegras.appendChild(row);
    });

    listaRegras.querySelectorAll("input").forEach((input) => {
        input.addEventListener("change", () => {
            const idx = Number(input.dataset.idx);
            const campo = input.dataset.campo;
            const valor = Number(input.value) || 0;

            if (campo === "peso") {
                fatias[idx].peso = Math.max(1, valor);
            } else if (campo === "estoque") {
                fatias[idx].estoque = Math.max(0, valor);
                desenharRoleta();
            }
        });
    });
}

function renderizarHistorico() {
    if (!historico.length) {
        listaHistorico.innerHTML = `<li class="historico-vazio">Nenhum giro realizado ainda.</li>`;
        return;
    }

    listaHistorico.innerHTML = historico
        .map(
            (h) => `
            <li>
                <span>${h.resultado}</span>
                <span style="color:#b3b3b3;">${h.hora}</span>
            </li>`
        )
        .join("");
}

function sortearIndice() {
    const disponiveis = fatias
        .map((f, idx) => ({ f, idx }))
        .filter(({ f }) => f.neutro || f.estoque > 0);

    if (!disponiveis.length) return -1;

    const somaPesos = disponiveis.reduce((acc, { f }) => acc + f.peso, 0);
    let r = Math.random() * somaPesos;

    for (const item of disponiveis) {
        r -= item.f.peso;
        if (r <= 0) return item.idx;
    }
    return disponiveis[disponiveis.length - 1].idx;
}

btnGirar.addEventListener("click", () => {
    if (girando) return;

    const vencedorIdx = sortearIndice();
    if (vencedorIdx === -1) {
        resultadoBox.innerHTML = "Todos os prêmios estão esgotados.";
        return;
    }

    girando = true;
    btnGirar.disabled = true;

    const n = fatias.length;
    const arcoGraus = 360 / n;
    const centroFatia = vencedorIdx * arcoGraus + arcoGraus / 2;
    const alvoFinal = (360 - (centroFatia % 360) + 270) % 360;
    const atualMod = ((anguloAtual * 180) / Math.PI) % 360;
    const deltaGraus = 360 * 6 + ((alvoFinal - atualMod + 360) % 360);

    const inicioAng = anguloAtual;
    const fimAng = inicioAng + (deltaGraus * Math.PI) / 180;
    const duracao = 4400;
    const t0 = performance.now();

    function animar(agora) {
        const t = Math.min(1, (agora - t0) / duracao);
        const ease = 1 - Math.pow(1 - t, 3);
        anguloAtual = inicioAng + (fimAng - inicioAng) * ease;
        desenharRoleta();

        if (t < 1) {
            requestAnimationFrame(animar);
        } else {
            const premio = fatias[vencedorIdx];
            if (!premio.neutro && premio.estoque > 0) {
                premio.estoque -= 1;
            }

            const hora = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
            historico.unshift({
                resultado: premio.neutro ? "Não foi dessa vez" : `${premio.nome} (sem adicionais)`,
                hora
            });

            renderizarRegras();
            renderizarHistorico();
            desenharRoleta();

            resultadoBox.innerHTML = premio.neutro
                ? `<strong>Não foi dessa vez!</strong> Tente novamente no próximo pedido.`
                : `Parabéns! Você ganhou: <strong>${premio.nome}</strong> (sem adicionais).`;

            girando = false;
            btnGirar.disabled = false;
        }
    }

    requestAnimationFrame(animar);
});

btnAbrirRegras.addEventListener("click", () => {
    painelRegras.classList.add("aberto");
    painelRegras.setAttribute("aria-hidden", "false");
});

btnFecharRegras.addEventListener("click", () => {
    painelRegras.classList.remove("aberto");
    painelRegras.setAttribute("aria-hidden", "true");
});

btnReporEstoque.addEventListener("click", () => {
    fatias.forEach((f) => {
        if (!f.neutro) f.estoque = f.estoqueInicial;
    });
    renderizarRegras();
    desenharRoleta();
    resultadoBox.innerHTML = "Estoque reposto com os valores iniciais.";
});

btnZerarHistorico.addEventListener("click", () => {
    historico.length = 0;
    renderizarHistorico();
});

renderizarRegras();
renderizarHistorico();
desenharRoleta();
