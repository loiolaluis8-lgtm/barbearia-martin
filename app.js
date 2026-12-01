import { supabase } from './supabase.js';

import {
    carregarServicos as buscarServicos
} from './servicos.js';

import {
    carregarHorarios as buscarHorarios
} from './horarios.js';

import {
    criarAgendamento
} from './agendamentos.js';

import {
    carregarConfiguracoes
} from './configuracoes.js';

let WHATSAPP_BARBEARIA = "5518998033623";
let NOME_BARBEARIA = "Barbearia Martin";

let servicos = [];
let enviando = false;
let consultando = false;
let consultaAtual = 0;

const dias = [
    "Domingo",
    "Segunda-feira",
    "Terça-feira",
    "Quarta-feira",
    "Quinta-feira",
    "Sexta-feira",
    "Sábado"
];

const lista = document.getElementById("lista-servicos");
const campoServico = document.getElementById("servico");
const campoData = document.getElementById("data");
const campoHorario = document.getElementById("horario");
const formulario = document.getElementById("form-agendamento");
const mensagem = document.getElementById("mensagem");
const botao = document.getElementById("btn-confirmar");
const resumo = document.getElementById("resumo-agendamento");

function moeda(valor) {
    return Number(valor).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

function dataLocal() {
    return new Intl.DateTimeFormat("sv-SE", {
        timeZone: "America/Sao_Paulo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date());
}

function horaLocal() {
    return new Intl.DateTimeFormat("pt-BR", {
        timeZone: "America/Sao_Paulo",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
    }).format(new Date());
}

function formatarData(data) {
    return data.split("-").reverse().join("/");
}

function duracao(servico) {
    return servico.duracao_minutos ??
           servico.duracao;
}

function servicoSelecionado() {
    return servicos.find(
        s => String(s.id) === campoServico.value
    );
}

function mostrarMensagem(texto, tipo) {
    mensagem.textContent = texto;
    mensagem.className = tipo;
}

function limparHorarios(texto) {
    campoHorario.replaceChildren(
        new Option(texto, "")
    );

    campoHorario.disabled = true;
    botao.disabled = true;
    resumo.hidden = true;
}

// INTEGRACAO COM WHATSAPP

function criarLinkWhatsApp(
    nome,
    telefone,
    servico,
    data,
    horario
) {

    const texto = [
        "*NOVO AGENDAMENTO*",
        "*" + NOME_BARBEARIA + "*",
        "",
        "Olá! Acabei de realizar meu agendamento.",
        "",
        "Cliente: " + nome,
        "WhatsApp: " + telefone,
        "Serviço: " + servico.nome,
        "Data: " + formatarData(data),
        "Horário: " + horario,
        "Duração: " + duracao(servico) + " minutos",
        "Valor: " + moeda(servico.preco),
        "",
        "Agendamento registrado pelo site.",
        "",
        "Obrigado!"
    ].join("\n");

    return "https://wa.me/" +
        WHATSAPP_BARBEARIA +
        "?text=" +
        encodeURIComponent(texto);
}

function mostrarConfirmacaoWhatsApp(link) {

    mostrarMensagem(
        "Agendamento confirmado com sucesso! Envie a mensagem pelo WhatsApp.",
        "sucesso"
    );

    const abrir = document.createElement("a");

    abrir.href = link;
    abrir.textContent = "Enviar confirmação pelo WhatsApp";
    abrir.target = "_blank";
    abrir.rel = "noopener noreferrer";

    abrir.style.cssText = `
        display: block;
        background: #25D366;
        color: #111111;
        padding: 15px;
        margin-top: 15px;
        border-radius: 8px;
        font-weight: bold;
        text-align: center;
        text-decoration: none;
    `;

    mensagem.appendChild(abrir);
}

// CARREGAR SERVICOS

async function carregarServicos() {

    try {

        servicos = await buscarServicos();

        lista.replaceChildren();

        campoServico.replaceChildren(
            new Option("Selecione um serviço", "")
        );

        servicos.forEach(s => {

            const card = document.createElement("div");
            card.className = "servico";

            const detalhes = document.createElement("div");

            const titulo = document.createElement("h3");
            titulo.textContent = s.nome;

            const tempo = document.createElement("p");
            tempo.textContent =
                duracao(s) + " minutos";

            const preco = document.createElement("span");
            preco.className = "preco";
            preco.textContent = moeda(s.preco);

            detalhes.append(titulo, tempo);
            card.append(detalhes, preco);
            lista.appendChild(card);

            campoServico.add(
                new Option(
                    s.nome + " - " + moeda(s.preco),
                    s.id
                )
            );

        });

        if (servicos.length === 0) {
            lista.textContent =
                "Nenhum serviço disponível.";
        }

    } catch (erro) {

        console.error(erro);

        lista.textContent =
            "Não foi possível carregar os serviços.";

        mostrarMensagem(
            "Erro de conexão. Atualize a página.",
            "erro"
        );
    }
}

// CARREGAR HORARIOS

async function carregarHorarios() {

    const numeroConsulta = ++consultaAtual;

    limparHorarios("Carregando horários...");

    const servico = servicoSelecionado();
    const data = campoData.value;

    consultando = false;

    if (!servico || !data) {

        limparHorarios(
            "Selecione o serviço e a data"
        );

        return;
    }

    if (data < dataLocal()) {

        limparHorarios("Data inválida");
        return;
    }

    consultando = true;

    try {

        const horarios = await buscarHorarios(
            data,
            servico.id
        );

        if (numeroConsulta !== consultaAtual) {
            return;
        }

        const disponiveis = horarios.filter(hora =>
            data > dataLocal() ||
            hora > horaLocal()
        );

        if (disponiveis.length === 0) {

            limparHorarios(
                "Sem horários disponíveis"
            );

            return;
        }

        campoHorario.replaceChildren(
            new Option("Selecione um horário", "")
        );

        disponiveis.forEach(hora => {

            campoHorario.add(
                new Option(hora, hora)
            );

        });

        campoHorario.disabled = false;

    } catch (erro) {

        if (numeroConsulta !== consultaAtual) {
            return;
        }

        console.error(erro);

        limparHorarios("Erro ao consultar horários");

        mostrarMensagem(
            "Não foi possível consultar os horários.",
            "erro"
        );

    } finally {

        if (numeroConsulta === consultaAtual) {
            consultando = false;
            atualizarResumo();
        }

    }
}

// RESUMO DO AGENDAMENTO

function atualizarResumo() {

    const servico = servicoSelecionado();
    const data = campoData.value;
    const horario = campoHorario.value;

    if (!servico || !data || !horario ||
        consultando || campoHorario.disabled) {

        resumo.hidden = true;
        botao.disabled = true;
        return;
    }

    document.getElementById(
        "resumo-servico"
    ).textContent = "Serviço: " + servico.nome;

    document.getElementById(
        "resumo-data"
    ).textContent = "Data: " + formatarData(data);

    document.getElementById(
        "resumo-horario"
    ).textContent = "Horário: " + horario;

    document.getElementById(
        "resumo-duracao"
    ).textContent =
        "Duração: " + duracao(servico) + " minutos";

    document.getElementById(
        "resumo-valor"
    ).textContent = "Valor: " + moeda(servico.preco);

    resumo.hidden = false;
    botao.disabled = enviando;
}

// HORARIOS DE FUNCIONAMENTO

async function carregarFuncionamento() {

    const elemento = document.getElementById(
        "horarios-funcionamento"
    );

    try {

        const { data, error } = await supabase
            .from("horarios")
            .select("*");

        if (error) throw error;

        elemento.replaceChildren();

        const registros = data || [];

        const normalizados = registros.map(h => ({
            dia: Number(h.dia_semana),
            inicio: h.hora_inicio ?? h.abertura,
            fim: h.hora_fim ?? h.fechamento,
            ativo: h.ativo ?? h.aberto
        }));

        const estruturaValida =
            normalizados.length > 0 &&
            normalizados.every(h =>
                Number.isInteger(h.dia) &&
                h.dia >= 0 &&
                h.dia <= 6 &&
                typeof h.ativo === "boolean" &&
                (!h.ativo || (h.inicio && h.fim))
            );

        if (!estruturaValida) {
            throw new Error(
                "Verificar colunas da tabela horarios."
            );
        }

        dias.forEach((dia, i) => {

            const periodos = normalizados.filter(
                h => h.dia === i && h.ativo
            );

            const card = document.createElement("div");
            card.className = "servico";

            const nomeDia = document.createElement("span");
            nomeDia.textContent = dia;

            const horarioDia = document.createElement("span");

            horarioDia.textContent = periodos.length
                ? periodos.map(h =>
                    String(h.inicio).slice(0, 5) +
                    " às " +
                    String(h.fim).slice(0, 5)
                ).join(" / ")
                : "Fechado";

            card.append(nomeDia, horarioDia);
            elemento.appendChild(card);

        });

    } catch (erro) {

        console.error(erro);

        elemento.textContent =
            "Consulte a disponibilidade no agendamento.";

    }
}

// CONFIRMAR AGENDAMENTO

formulario.addEventListener("submit", async e => {

    e.preventDefault();

    if (enviando || consultando) return;

    const nome = document.getElementById("nome")
        .value.trim();

    const telefone = document.getElementById("telefone")
        .value.replace(/\D/g, "");

    const servico = servicoSelecionado();
    const data = campoData.value;
    const horario = campoHorario.value;

    if (nome.length < 3 ||
        ![10, 11].includes(telefone.length) ||
        !servico || !data || !horario) {

        mostrarMensagem(
            "Confira todos os dados.",
            "erro"
        );

        return;
    }

    if (data < dataLocal() ||
        (data === dataLocal() &&
         horario <= horaLocal())) {

        mostrarMensagem(
            "Escolha um horário futuro.",
            "erro"
        );

        await carregarHorarios();
        return;
    }

    const linkWhatsApp = criarLinkWhatsApp(
        nome,
        telefone,
        servico,
        data,
        horario
    );

    enviando = true;
    botao.disabled = true;
    botao.textContent = "Confirmando...";

    Array.from(formulario.elements).forEach(
        elemento => elemento.disabled = true
    );

    let confirmado = false;

    try {

        await criarAgendamento({
            nome: nome,
            telefone: telefone,
            servicoId: servico.id,
            data: data,
            horario: horario
        });

        confirmado = true;

        formulario.reset();

        resumo.hidden = true;

        mostrarConfirmacaoWhatsApp(linkWhatsApp);

    } catch (erro) {

        console.error(erro);

        if (confirmado) {

            mostrarMensagem(
                "Agendamento salvo com sucesso.",
                "sucesso"
            );

        } else {

            mostrarMensagem(
                erro.message ||
                "Não foi possível confirmar o agendamento.",
                "erro"
            );

        }

    } finally {

        Array.from(formulario.elements).forEach(
            elemento => elemento.disabled = false
        );

        enviando = false;

        botao.textContent =
            "Confirmar agendamento";

        campoData.min = dataLocal();

        await carregarHorarios();

    }

    if (confirmado) {

        mostrarConfirmacaoWhatsApp(linkWhatsApp);

        window.location.assign(linkWhatsApp);

    }

});

// EVENTOS DO FORMULARIO

campoData.min = dataLocal();

campoData.addEventListener(
    "change",
    carregarHorarios
);

campoServico.addEventListener(
    "change",
    carregarHorarios
);

campoHorario.addEventListener(
    "change",
    atualizarResumo
);

// CONTATO DA BARBEARIA

const contato = document.getElementById(
    "informacoes-contato"
);

if (contato) {

    contato.replaceChildren();

    const linkContato = document.createElement("a");

    linkContato.href =
        "https://wa.me/" + WHATSAPP_BARBEARIA;

    linkContato.textContent =
        "WhatsApp: (18) 99803-3623";

    linkContato.target = "_blank";
    linkContato.rel = "noopener noreferrer";

    linkContato.style.color = "#D4B36C";
    linkContato.style.fontWeight = "bold";

    contato.appendChild(linkContato);

}

// INICIAR APLICATIVO

async function iniciarAplicativo() {

    botao.disabled = true;

    await Promise.all([
        carregarServicos(),
        carregarFuncionamento()
    ]);

    await carregarHorarios();
}

iniciarAplicativo();

// FIM DO ARQUIVO APP.JS V1.2


// CONFIGURACOES DINAMICAS V1.3

async function aplicarConfiguracoes() {

    try {

        const dados = await carregarConfiguracoes();

        NOME_BARBEARIA =
            dados.nome || "Barbearia Martin";

        WHATSAPP_BARBEARIA =
            dados.whatsapp || "5518998033623";

        document.title = NOME_BARBEARIA;

        const titulo = document.querySelector(
            "header h1"
        );

        if (titulo) {

            titulo.textContent = NOME_BARBEARIA;

        }

        const contato = document.getElementById(
            "informacoes-contato"
        );

        if (!contato) return;

        contato.replaceChildren();

        const whatsapp = document.createElement("a");

        whatsapp.href =
            "https://wa.me/" + WHATSAPP_BARBEARIA;

        whatsapp.textContent =
            "WhatsApp: +" + WHATSAPP_BARBEARIA;

        whatsapp.target = "_blank";
        whatsapp.rel = "noopener noreferrer";
        whatsapp.style.color = "#D4B36C";

        contato.appendChild(whatsapp);

        if (dados.endereco) {

            const endereco = document.createElement("p");

            endereco.textContent =
                "📍 " + dados.endereco;

            endereco.style.marginTop = "12px";

            contato.appendChild(endereco);

        }

        if (dados.instagram) {

            const usuario = dados.instagram
                .trim()
                .replace(/^@/, "");

            if (/^[a-zA-Z0-9._]{1,30}$/.test(usuario)) {

                const instagram =
                    document.createElement("a");

                instagram.href =
                    "https://www.instagram.com/" +
                    usuario + "/";

                instagram.textContent =
                    "Instagram: @" + usuario;

                instagram.target = "_blank";
                instagram.rel = "noopener noreferrer";
                instagram.style.color = "#D4B36C";
                instagram.style.display = "block";
                instagram.style.marginTop = "12px";

                contato.appendChild(instagram);

            }

        }

    } catch (erro) {

        console.error(
            "Erro ao carregar configurações:",
            erro
        );

    }

}

aplicarConfiguracoes();

// FIM DA ATUALIZACAO V1.3
            
