const CHAVE = "martin_agendamentos";

const login = document.getElementById("login");
const painel = document.getElementById("painel");
const filtroData = document.getElementById("filtro-data");
const filtroStatus = document.getElementById("filtro-status");
const lista = document.getElementById("lista-agendamentos");

function dataLocal() {
    const d = new Date();

    return d.getFullYear() + "-" +
        String(d.getMonth() + 1).padStart(2, "0") + "-" +
        String(d.getDate()).padStart(2, "0");
}

function moeda(valor) {
    return Number(valor).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

function carregarReservas() {
    try {
        return JSON.parse(
            localStorage.getItem(CHAVE) || "[]"
        );
    } catch {
        return [];
    }
}

function salvarReservas(reservas) {
    localStorage.setItem(
        CHAVE,
        JSON.stringify(reservas)
    );
}

function atualizarIndicadores() {
    const reservas = carregarReservas();
    const hoje = dataLocal();
    const mes = hoje.substring(0, 7);

    const reservasHoje = reservas.filter(r =>
        r.data === hoje &&
        r.status !== "cancelado"
    );

    const pendentes = reservasHoje.filter(r =>
        r.status === "confirmado"
    );

    const faturamentoHoje = reservasHoje
        .filter(r => r.status === "concluido")
        .reduce((total, r) => total + Number(r.preco), 0);

    const faturamentoMes = reservas
        .filter(r =>
            r.data.startsWith(mes) &&
            r.status === "concluido"
        )
        .reduce((total, r) => total + Number(r.preco), 0);

    document.getElementById("total-hoje")
        .textContent = reservasHoje.length;

    document.getElementById("total-pendentes")
        .textContent = pendentes.length;

    document.getElementById("faturamento-hoje")
        .textContent = moeda(faturamentoHoje);

    document.getElementById("faturamento-mes")
        .textContent = moeda(faturamentoMes);
}

function criarTexto(tag, texto) {
    const elemento = document.createElement(tag);
    elemento.textContent = texto;
    return elemento;
}

function criarBotao(texto, classe, acao) {
    const botao = document.createElement("button");

    botao.className = "acao " + classe;
    botao.textContent = texto;
    botao.addEventListener("click", acao);

    return botao;
}

function atualizarStatus(id, status) {
    const reservas = carregarReservas();

    const reserva = reservas.find(r => r.id === id);

    if (!reserva || reserva.status !== "confirmado") {
        return;
    }

    if (status === "cancelado") {
        if (!confirm("Deseja cancelar este agendamento?")) {
            return;
        }
    }

    if (status === "concluido") {
        if (!confirm("Confirmar atendimento concluído?")) {
            return;
        }
    }

    reserva.status = status;

    salvarReservas(reservas);
    atualizarPainel();
}

function abrirWhatsApp(reserva) {
    const telefone = String(reserva.telefone)
        .replace(/\D/g, "");

    if (telefone.length !== 10 && telefone.length !== 11) {
        alert("Telefone inválido.");
        return;
    }

    const data = reserva.data
        .split("-").reverse().join("/");

    const mensagem =
        "Olá, " + reserva.nome + "! " +
        "Aqui é da Barbearia Martin. " +
        "Sobre seu agendamento de " +
        reserva.servico + ", no dia " +
        data + ", às " + reserva.horario + ".";

    const link = "https://wa.me/55" +
        telefone + "?text=" +
        encodeURIComponent(mensagem);

    window.open(link, "_blank", "noopener,noreferrer");
}

function listarAgendamentos() {
    const data = filtroData.value;
    const status = filtroStatus.value;

    const reservas = carregarReservas()
        .filter(r =>
            (!data || r.data === data) &&
            (status === "todos" || r.status === status)
        )
        .sort((a, b) =>
            (a.data + a.horario)
                .localeCompare(b.data + b.horario)
        );

    lista.replaceChildren();

    if (reservas.length === 0) {
        lista.appendChild(
            criarTexto("p", "Nenhum agendamento encontrado.")
        );
        return;
    }

    const situacoes = {
        confirmado: "Confirmado",
        concluido: "Concluído",
        cancelado: "Cancelado"
    };

    reservas.forEach(r => {
        const card = document.createElement("div");
        card.className = "reserva";

        const dataFormatada = r.data
            .split("-").reverse().join("/");

        card.appendChild(
            criarTexto("h3", r.horario + " - " + r.nome)
        );

        card.appendChild(
            criarTexto("p", "Data: " + dataFormatada)
        );

        card.appendChild(
            criarTexto("p", "Serviço: " + r.servico)
        );

        card.appendChild(
            criarTexto("p", "Telefone: " + r.telefone)
        );

        card.appendChild(
            criarTexto("p", "Duração: " + r.duracao + " min")
        );

        card.appendChild(
            criarTexto("p", "Valor: " + moeda(r.preco))
        );

        const situacao = criarTexto(
            "p",
            "Status: " + (situacoes[r.status] || r.status)
        );

        situacao.style.fontWeight = "bold";

        situacao.style.color =
            r.status === "concluido" ? "#4ADE80" :
            r.status === "cancelado" ? "#F87171" :
            "#D4B36C";

        card.appendChild(situacao);

        const acoes = document.createElement("div");
        acoes.className = "acoes";

        if (r.status === "confirmado") {
            acoes.appendChild(
                criarBotao("Concluir", "concluir", () =>
                    atualizarStatus(r.id, "concluido")
                )
            );

            acoes.appendChild(
                criarBotao("Cancelar", "cancelar", () =>
                    atualizarStatus(r.id, "cancelado")
                )
            );
        }

        acoes.appendChild(
            criarBotao("WhatsApp", "whatsapp", () =>
                abrirWhatsApp(r)
            )
        );

        card.appendChild(acoes);
        lista.appendChild(card);
    });
}

function atualizarPainel() {
    atualizarIndicadores();
    listarAgendamentos();
}

document.getElementById("abrir-demonstracao")
    .addEventListener("click", () => {
        login.hidden = true;
        painel.hidden = false;
        filtroData.value = dataLocal();
        atualizarPainel();
    });

document.getElementById("form-login")
    .addEventListener("submit", e => {
        e.preventDefault();
    });

document.getElementById("sair")
    .addEventListener("click", () => {
        painel.hidden = true;
        login.hidden = false;
    });

filtroData.addEventListener("change", atualizarPainel);
filtroStatus.addEventListener("change", atualizarPainel);

window.addEventListener("storage", e => {
    if (e.key === CHAVE && !painel.hidden) {
        atualizarPainel();
    }
});
